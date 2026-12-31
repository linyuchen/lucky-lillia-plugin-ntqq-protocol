import type { Context } from 'cordis'
import type { InferProtoModel } from '@saltify/typeproto'
import { getLogger } from '../support/logger'
import { Msg } from './proto'
import { ChatType, OfflineMessageCreatedEvent, RawMessage } from './types'
import { convertToRawMessage, recordChatMessageMeta } from './dispatcher'
import { saveSyncCursor } from '../qqProtocol/direct-lib/syncCursor'

const logger = getLogger('offline-sync')

const CHAT_MSG_TYPES = new Set([82, 166, 167, 141, 208, 529])
const GROUP_BACKFILL_PAGE_SIZE = 30
const SEEN_KEYS_LIMIT = 10000
const CURSOR_PERSIST_THROTTLE_MS = 5000

export interface OfflineSyncOptions {
  debounceMs?: number
  maxWaitMs?: number
  maxGroupBackfillPerGroup?: number
  maxPendingReplay?: number
  pendingReplayTtlMs?: number
  persistDiskCursor?: (uin: string, cursor: {
    groupLastMsgTime: number
    c2cLastMsgTime: number
    c2cCookieHex?: string
    lastC2cCookieHex?: string
  }) => void
}

interface CandidateEntry {
  raw: RawMessage
  proto: InferProtoModel<typeof Msg.Message>
  msgType: number
}

interface PendingReplayItem {
  event: OfflineMessageCreatedEvent
  queuedAt: number
}

export class OfflineSync {
  private readonly debounceMs: number
  private readonly maxWaitMs: number
  private readonly maxGroupBackfillPerGroup: number
  private readonly maxPendingReplay: number
  private readonly pendingReplayTtlMs: number
  private readonly persistDiskCursor: NonNullable<OfflineSyncOptions['persistDiskCursor']>

  private readonly seenKeys = new Set<string>()
  private readonly pendingFrames: Buffer[] = []
  private readonly pendingReplay: PendingReplayItem[] = []

  private batchStartedAt = 0
  private debounceTimer: NodeJS.Timeout | null = null
  private flushChain: Promise<void> = Promise.resolve()
  private disposed = false

  private liveCursorGroupTime = 0
  private liveCursorC2cTime = 0
  private cursorPersistTimer: NodeJS.Timeout | null = null

  constructor(private readonly ctx: Context, options: OfflineSyncOptions = {}) {
    this.debounceMs = options.debounceMs ?? 500
    this.maxWaitMs = options.maxWaitMs ?? 2500
    this.maxGroupBackfillPerGroup = options.maxGroupBackfillPerGroup ?? 100
    this.maxPendingReplay = options.maxPendingReplay ?? 500
    this.pendingReplayTtlMs = options.pendingReplayTtlMs ?? 60_000
    this.persistDiskCursor = options.persistDiskCursor ?? saveSyncCursor
  }

  public dispose(): void {
    this.disposed = true
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer)
      this.debounceTimer = null
    }
    if (this.cursorPersistTimer) {
      clearTimeout(this.cursorPersistTimer)
      this.cursorPersistTimer = null
    }
    this.pendingFrames.length = 0
    this.pendingReplay.length = 0
  }

  /**
   * Records a live MsgPush message for dedup and watermark tracking.
   * Returns false if this message was already emitted by offline sync.
   */
  public recordLiveMessage(msg: RawMessage): boolean {
    if (!this.markSeen(msg)) {
      return false
    }
    this.ctx.store.updatePeerSyncState(msg.chatType, msg.peerUid, msg.msgSeq, msg.msgTime)
      .catch(e => logger.warn('updatePeerSyncState failed:', (e as Error).message))

    if (msg.chatType === ChatType.Group) {
      if (msg.msgTime > this.liveCursorGroupTime) {
        this.liveCursorGroupTime = msg.msgTime
        this.scheduleLiveCursorPersist()
      }
    } else if (msg.msgTime > this.liveCursorC2cTime) {
      this.liveCursorC2cTime = msg.msgTime
      this.scheduleLiveCursorPersist()
    }
    return true
  }

  /** Persists current online timestamp as watermark on disconnect or shutdown. */
  public async touchOnlineWatermark(): Promise<void> {
    const nowSec = Math.floor(Date.now() / 1000)
    const groupTime = Math.max(this.liveCursorGroupTime, nowSec)
    const c2cTime = Math.max(this.liveCursorC2cTime, nowSec)
    try {
      await this.ctx.store.waitReady()
      const saved = await this.ctx.store.saveSyncCursor({
        groupLastMsgTime: groupTime,
        c2cLastMsgTime: c2cTime,
        lastOnlineAt: nowSec,
      })
      this.writeDiskCursor(saved.groupLastMsgTime, saved.c2cLastMsgTime, saved.c2cCookieHex, saved.lastC2cCookieHex)
    } catch (e) {
      logger.warn('touchOnlineWatermark failed:', (e as Error).message)
    }
  }

  public handleInfoSyncPush(payload: Buffer): void {
    if (this.disposed || payload.length === 0) return
    this.pendingFrames.push(Buffer.from(payload))
    const now = Date.now()
    if (!this.batchStartedAt) {
      this.batchStartedAt = now
    }
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer)
      this.debounceTimer = null
    }
    const elapsed = now - this.batchStartedAt
    const delay = elapsed >= this.maxWaitMs ? 0 : Math.min(this.debounceMs, this.maxWaitMs - elapsed)
    this.debounceTimer = setTimeout(() => {
      this.debounceTimer = null
      void this.flushNow()
    }, delay)
  }

  public flushNow(): Promise<void> {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer)
      this.debounceTimer = null
    }
    const frames = this.pendingFrames.splice(0)
    this.batchStartedAt = 0
    if (frames.length === 0 || this.disposed) {
      return this.flushChain
    }
    this.flushChain = this.flushChain
      .then(() => this.processBatch(frames))
      .catch(e => logger.warn('InfoSyncPush batch processing failed:', (e as Error).message))
    return this.flushChain
  }

  public getPendingOfflineMessages(): OfflineMessageCreatedEvent[] {
    const now = Date.now()
    this.prunePendingReplay(now)
    return this.pendingReplay.map(item => item.event)
  }

  private prunePendingReplay(now: number): void {
    while (this.pendingReplay.length > 0 && now - this.pendingReplay[0].queuedAt > this.pendingReplayTtlMs) {
      this.pendingReplay.shift()
    }
  }

  private enqueueReplay(event: OfflineMessageCreatedEvent): void {
    const now = Date.now()
    this.prunePendingReplay(now)
    this.pendingReplay.push({ event, queuedAt: now })
    if (this.pendingReplay.length > this.maxPendingReplay) {
      this.pendingReplay.shift()
    }
  }

  private markSeen(msg: RawMessage): boolean {
    const key = this.ctx.store.buildMsgDedupKey(msg)
    if (this.seenKeys.has(key)) return false
    this.seenKeys.add(key)
    if (this.seenKeys.size > SEEN_KEYS_LIMIT) {
      const oldest = this.seenKeys.values().next().value
      if (oldest !== undefined) this.seenKeys.delete(oldest)
    }
    return true
  }

  private scheduleLiveCursorPersist(): void {
    if (this.disposed || this.cursorPersistTimer) return
    this.cursorPersistTimer = setTimeout(() => {
      this.cursorPersistTimer = null
      if (this.disposed) return
      const nowSec = Math.floor(Date.now() / 1000)
      void this.ctx.store.saveSyncCursor({
        groupLastMsgTime: this.liveCursorGroupTime,
        c2cLastMsgTime: this.liveCursorC2cTime,
        lastOnlineAt: nowSec,
      }).then((saved) => {
        this.writeDiskCursor(saved.groupLastMsgTime, saved.c2cLastMsgTime, saved.c2cCookieHex, saved.lastC2cCookieHex)
      }).catch(e => logger.warn('saveSyncCursor failed:', (e as Error).message))
    }, CURSOR_PERSIST_THROTTLE_MS)
    this.cursorPersistTimer.unref?.()
  }

  private writeDiskCursor(
    groupLastMsgTime: number,
    c2cLastMsgTime: number,
    c2cCookieHex?: string,
    lastC2cCookieHex?: string,
  ): void {
    const uin = this.ctx.qqProtocol.selfInfo.uin
    if (!uin) return
    this.persistDiskCursor(uin, {
      groupLastMsgTime,
      c2cLastMsgTime,
      c2cCookieHex,
      lastC2cCookieHex,
    })
  }

  private decodeChatMessage(bytes: Buffer, selfUid: string): CandidateEntry | null {
    try {
      const msg = Msg.Message.decode(bytes)
      const msgType = msg?.contentHead?.msgType
      if (!msgType || !CHAT_MSG_TYPES.has(msgType)) return null
      const raw = convertToRawMessage(msg, bytes.toString('hex'), selfUid)
      if (!raw) return null
      return { raw, proto: msg, msgType }
    } catch (e) {
      logger.debug('InfoSyncPush message decode skipped:', (e as Error).message)
      return null
    }
  }

  private async processBatch(frames: Buffer[]): Promise<void> {
    if (this.disposed) return
    await this.ctx.store.waitReady()
    if (this.disposed) return

    const selfUid = this.ctx.qqProtocol.selfInfo.uid
    const selfUin = +this.ctx.qqProtocol.selfInfo.uin
    if (!selfUid) return

    const groupNodes = new Map<number, { groupSeq: number; latestMsgTime: number }>()
    const groupMinCoveredSeq = new Map<number, number>()
    const candidates: CandidateEntry[] = []
    let c2cCookieHex = ''
    let lastC2cCookieHex = ''

    for (const payload of frames) {
      let decoded: InferProtoModel<typeof Msg.InfoSyncPush>
      try {
        decoded = Msg.InfoSyncPush.decode(payload)
      } catch (e) {
        logger.warn('InfoSyncPush decode error:', (e as Error).message)
        continue
      }

      for (const node of decoded.groupNodes || []) {
        const groupCode = Number(node.groupCode)
        const groupSeq = Number(node.groupSeq)
        const latestMsgTime = Number(node.latestMsgTime ?? 0)
        if (!groupCode) continue
        const prev = groupNodes.get(groupCode)
        if (!prev || groupSeq > prev.groupSeq || latestMsgTime > prev.latestMsgTime) {
          groupNodes.set(groupCode, {
            groupSeq: Math.max(prev?.groupSeq ?? 0, groupSeq),
            latestMsgTime: Math.max(prev?.latestMsgTime ?? 0, latestMsgTime),
          })
        }
      }

      for (const info of decoded.notifications?.infos || []) {
        const groupCode = Number(info.groupCode)
        let minSeq = info.startSeq > 0 ? info.startSeq : Number.POSITIVE_INFINITY
        for (const msgBytes of info.messages || []) {
          const entry = this.decodeChatMessage(msgBytes, selfUid)
          if (!entry) continue
          if (entry.raw.msgSeq > 0 && entry.raw.msgSeq < minSeq) {
            minSeq = entry.raw.msgSeq
          }
          candidates.push(entry)
        }
        if (groupCode && Number.isFinite(minSeq)) {
          const existing = groupMinCoveredSeq.get(groupCode)
          if (existing === undefined || minSeq < existing) {
            groupMinCoveredSeq.set(groupCode, minSeq)
          }
        }
      }

      const sys = decoded.sysNotifications
      if (sys) {
        if (sys.c2cCookie && sys.c2cCookie.length > 0) {
          c2cCookieHex = sys.c2cCookie.toString('hex')
        }
        if (sys.lastC2cCookie && sys.lastC2cCookie.length > 0) {
          lastC2cCookieHex = sys.lastC2cCookie.toString('hex')
        }
        for (const session of sys.infos || []) {
          for (const msgBytes of session.messages || []) {
            const entry = this.decodeChatMessage(msgBytes, selfUid)
            if (entry) candidates.push(entry)
          }
        }
      }
    }

    const storedCursor = await this.ctx.store.getSyncCursor()
    const peerStates = await this.ctx.store.getAllPeerSyncStates()
    const nowSec = Math.floor(Date.now() / 1000)
    const isColdStart = !storedCursor && peerStates.size === 0

    let maxGroupTime = storedCursor?.groupLastMsgTime ?? 0
    let maxC2cTime = storedCursor?.c2cLastMsgTime ?? 0

    for (const [, node] of groupNodes) {
      if (node.latestMsgTime > maxGroupTime) maxGroupTime = node.latestMsgTime
    }
    for (const entry of candidates) {
      if (entry.raw.chatType === ChatType.Group) {
        if (entry.raw.msgTime > maxGroupTime) maxGroupTime = entry.raw.msgTime
      } else if (entry.raw.msgTime > maxC2cTime) {
        maxC2cTime = entry.raw.msgTime
      }
    }

    if (isColdStart) {
      // First boot establishes watermarks without replaying old history as offline messages
      for (const [groupCode, node] of groupNodes) {
        await this.ctx.store.updatePeerSyncState(ChatType.Group, String(groupCode), node.groupSeq, node.latestMsgTime)
      }
      for (const entry of candidates) {
        await this.ctx.store.updatePeerSyncState(
          entry.raw.chatType,
          entry.raw.peerUid,
          entry.raw.msgSeq,
          entry.raw.msgTime,
        )
      }
      const saved = await this.ctx.store.saveSyncCursor({
        groupLastMsgTime: Math.max(maxGroupTime, nowSec),
        c2cLastMsgTime: Math.max(maxC2cTime, nowSec),
        lastOnlineAt: nowSec,
        c2cCookieHex,
        lastC2cCookieHex,
      })
      this.writeDiskCursor(saved.groupLastMsgTime, saved.c2cLastMsgTime, saved.c2cCookieHex, saved.lastC2cCookieHex)
      logger.info(`Offline sync cold-start baseline established (groups=${groupNodes.size}, previewMsgs=${candidates.length})`)
      return
    }

    // Backfill group message gaps when InfoSyncPush preview did not cover all missed sequences
    if (this.maxGroupBackfillPerGroup > 0 && typeof this.ctx.qqProtocol.getGroupMessages === 'function') {
      for (const [groupCode, node] of groupNodes) {
        if (this.disposed) return
        const prev = peerStates.get(`${ChatType.Group}:${groupCode}`)
        if (!prev || prev.lastSeq <= 0 || node.groupSeq <= prev.lastSeq) continue
        const coveredStart = groupMinCoveredSeq.get(groupCode) ?? (node.groupSeq + 1)
        const gapEnd = Math.min(node.groupSeq, coveredStart - 1)
        if (gapEnd <= prev.lastSeq) continue
        const gapStart = Math.max(prev.lastSeq + 1, gapEnd - this.maxGroupBackfillPerGroup + 1)
        for (let pageStart = gapStart; pageStart <= gapEnd; pageStart += GROUP_BACKFILL_PAGE_SIZE) {
          if (this.disposed) return
          const pageEnd = Math.min(gapEnd, pageStart + GROUP_BACKFILL_PAGE_SIZE - 1)
          try {
            const resp = await this.ctx.qqProtocol.getGroupMessages(groupCode, pageStart, pageEnd)
            for (const msgBytes of resp.body?.messages || []) {
              const entry = this.decodeChatMessage(msgBytes, selfUid)
              if (entry) {
                candidates.push(entry)
                if (entry.raw.msgTime > maxGroupTime) maxGroupTime = entry.raw.msgTime
              }
            }
          } catch (e) {
            logger.warn(`Group offline backfill failed (group=${groupCode} seq=${pageStart}..${pageEnd}): ${(e as Error).message}`)
            break
          }
        }
      }
    }

    const groupBaselineTime = storedCursor?.groupLastMsgTime || storedCursor?.lastOnlineAt || 0
    const c2cBaselineTime = storedCursor?.c2cLastMsgTime || storedCursor?.lastOnlineAt || 0

    // Sort before dedup/emission so chronological order is preserved across shards and backfill
    candidates.sort((a, b) => (a.raw.msgTime - b.raw.msgTime) || (a.raw.msgSeq - b.raw.msgSeq))

    let emittedCount = 0
    for (const entry of candidates) {
      if (this.disposed) return
      const { raw, proto, msgType } = entry
      const peerKey = `${raw.chatType}:${raw.peerUid}`
      const prev = peerStates.get(peerKey)

      if (prev && prev.lastSeq > 0 && raw.msgSeq > 0) {
        if (raw.msgSeq <= prev.lastSeq) continue
      } else {
        const baselineTime = raw.chatType === ChatType.Group ? groupBaselineTime : c2cBaselineTime
        if (baselineTime > 0 && raw.msgTime < baselineTime) continue
      }

      if (!this.markSeen(raw)) continue
      if (await this.ctx.store.hasMsgShortId(raw)) continue
      if (this.disposed) return

      recordChatMessageMeta(this.ctx, proto, msgType)
      await this.ctx.store.addMsgCache(raw)
      this.ctx.store.createMsgShortId(raw)
      await this.ctx.store.updatePeerSyncState(raw.chatType, raw.peerUid, raw.msgSeq, raw.msgTime)

      const event: OfflineMessageCreatedEvent = {
        message: raw,
        self: raw.senderUin === selfUin,
      }
      this.enqueueReplay(event)
      void this.ctx.parallel('nt/offline-message-created', event)
      emittedCount++
    }

    for (const [groupCode, node] of groupNodes) {
      await this.ctx.store.updatePeerSyncState(ChatType.Group, String(groupCode), node.groupSeq, node.latestMsgTime)
    }

    const saved = await this.ctx.store.saveSyncCursor({
      groupLastMsgTime: Math.max(maxGroupTime, nowSec),
      c2cLastMsgTime: Math.max(maxC2cTime, nowSec),
      lastOnlineAt: nowSec,
      c2cCookieHex,
      lastC2cCookieHex,
    })
    this.writeDiskCursor(saved.groupLastMsgTime, saved.c2cLastMsgTime, saved.c2cCookieHex, saved.lastC2cCookieHex)

    if (emittedCount > 0) {
      logger.info(`Offline sync emitted ${emittedCount} message(s) from ${frames.length} InfoSyncPush frame(s)`)
    }
  }
}

import { ChatType, Peer, RawMessage } from './ntqqapi/types'
import { createHash } from 'node:crypto'
import { FileCache } from './support/types'
import { Context, Service } from 'cordis'
import { noop } from 'cosmokit'
import type {} from '@cordisjs/plugin-database'

declare module 'cordis' {
  interface Context {
    store: Store
  }
}

declare module '@cordisjs/plugin-database' {
  interface Tables {
    message: {
      shortId: number
      msgId: string
      chatType: number
      peerUid: string
      msgSeq: number
    }
    file: FileCache
    group_member: {
      groupCode: number
      uin: number
      cardName: string
    }
    uix: {
      uid: string
      uin: number
    }
    temp_chat_info: {
      peerUid: string
      groupCode: number
    }
    sync_cursor: {
      key: string
      groupLastMsgTime: number
      c2cLastMsgTime: number
      lastOnlineAt: number
      c2cCookieHex: string
      lastC2cCookieHex: string
    }
    peer_sync_state: {
      chatType: number
      peerUid: string
      lastSeq: number
      lastMsgTime: number
    }
  }
}

export interface StoredSyncCursor {
  groupLastMsgTime: number
  c2cLastMsgTime: number
  lastOnlineAt: number
  c2cCookieHex: string
  lastC2cCookieHex: string
}

export interface PeerSyncState {
  chatType: ChatType
  peerUid: string
  lastSeq: number
  lastMsgTime: number
}

export interface MsgInfo {
  msgId: string
  msgSeq: number
  peer: Peer
}

class Store extends Service {
  static inject = ['database', 'model', 'std:timer', 'qqProtocol']
  private readonly selfUid: string
  private ids: Map<string, number>
  private messages: Map<string, RawMessage>
  private msgTimestamps: Map<string, number>
  private peerSyncCache: Map<string, PeerSyncState>
  private dbReady: Promise<void> = Promise.resolve()
  private sweepTimer?: () => void

  constructor(protected ctx: Context, public config: Store.Config) {
    super(ctx, 'store')
    this.selfUid = ctx.qqProtocol.selfInfo.uid
    this.ids = new Map()
    this.messages = new Map()
    this.msgTimestamps = new Map()
    this.peerSyncCache = new Map()
  }

  async [Service.init]() {
    this.start()
    await this.dbReady
    return noop
  }

  start() {
    this.dbReady = this.initDatabase().catch(e => this.ctx.logger.error(e))
    this.ctx.on('llob/config-updated', async input => {
      this.config = { msgCacheExpire: input.msgCacheExpire! }
    })
  }

  public waitReady(): Promise<void> {
    return this.dbReady
  }

  private async initDatabase() {
    this.ctx.model.extend('message', {
      shortId: 'integer(10)',
      chatType: 'unsigned',
      msgId: 'string(24)',
      peerUid: 'string(24)',
      msgSeq: 'unsigned(10)'
    }, {
      primary: 'shortId'
    })
    this.ctx.model.extend('file', {
      fileName: 'string',
      fileSize: 'string',
      fileUuid: 'string(128)',
      msgTime: 'unsigned(10)',
      peerUid: 'string(24)',
      chatType: 'unsigned',
      elementType: 'unsigned',
      md5HexStr: 'string(32)',
      originImageUrl: 'string'
    }, {
      primary: 'fileUuid',
      indexes: ['fileName']
    })
    this.ctx.model.extend('group_member', {
      groupCode: 'unsigned(10)',
      uin: 'unsigned(10)',
      cardName: 'string(60)'
    }, {
      primary: ['groupCode', 'uin']
    })
    this.ctx.model.extend('uix', {
      uid: 'string(24)',
      uin: 'unsigned(10)'
    }, {
      primary: 'uid',
      indexes: ['uin']
    })
    this.ctx.model.extend('temp_chat_info', {
      peerUid: 'string(24)',
      groupCode: 'unsigned(10)'
    }, {
      primary: 'peerUid'
    })
    this.ctx.model.extend('sync_cursor', {
      key: 'string(32)',
      groupLastMsgTime: 'unsigned(10)',
      c2cLastMsgTime: 'unsigned(10)',
      lastOnlineAt: 'unsigned(10)',
      c2cCookieHex: 'string(256)',
      lastC2cCookieHex: 'string(256)'
    }, {
      primary: 'key'
    })
    this.ctx.model.extend('peer_sync_state', {
      chatType: 'unsigned',
      peerUid: 'string(24)',
      lastSeq: 'unsigned(10)',
      lastMsgTime: 'unsigned(10)'
    }, {
      primary: ['chatType', 'peerUid']
    })
  }

  /**
   * 同一条消息在不同时机 / 视角必须算出同一个 key。群: groupCode + msgSeq + msgRandom 所有人一致, msgId 在推送和
   * 拉历史时不一样, 不能用。C2C: 双端的 peerUid 不同, 本端发送时也未必有 c2cMsgSeq, 所以只用排好序的
   * (selfUid, otherUid) + msgRandom
   */
  private buildShortIdKey(meta: {
    msgId: string
    msgSeq: number
    msgRandom: number
    peerUid: string
    senderUid: string
    chatType: ChatType
  }): string {
    if (meta.chatType === ChatType.C2C || meta.chatType === ChatType.TempC2CFromGroup) {
      const me = this.selfUid
      const other = meta.senderUid === me ? meta.peerUid : meta.senderUid
      const pair = me < other ? `${me}|${other}` : `${other}|${me}`
      return `${meta.chatType}-${pair}-${meta.msgRandom}`
    }
    return `${meta.chatType}-${meta.peerUid}-${meta.msgSeq}-${meta.msgRandom}`
  }

  public buildMsgDedupKey(meta: {
    msgId: string
    msgSeq: number
    msgRandom: number
    peerUid: string
    senderUid: string
    chatType: ChatType
  }): string {
    return this.buildShortIdKey(meta)
  }

  public computeMsgShortId(meta: {
    msgId: string
    msgSeq: number
    msgRandom: number
    peerUid: string
    senderUid: string
    chatType: ChatType
  }): number {
    const cacheKey = this.buildShortIdKey(meta)
    const existing = this.ids.get(cacheKey)
    if (existing !== undefined) return existing
    return createHash('md5').update(cacheKey).digest().readInt32BE()
  }

  public async hasMsgShortId(meta: {
    msgId: string
    msgSeq: number
    msgRandom: number
    peerUid: string
    senderUid: string
    chatType: ChatType
  }): Promise<boolean> {
    const cacheKey = this.buildShortIdKey(meta)
    if (this.ids.has(cacheKey)) return true
    const shortId = createHash('md5').update(cacheKey).digest().readInt32BE()
    const items = await this.ctx.database.get('message', { shortId })
    if (items.length > 0) {
      this.ids.set(cacheKey, shortId)
      return true
    }
    return false
  }

  createMsgShortId(meta: {
    msgId: string
    msgSeq: number
    msgRandom: number
    peerUid: string
    senderUid: string
    chatType: ChatType
  }): number {
    const cacheKey = this.buildShortIdKey(meta)
    const existingShortId = this.ids.get(cacheKey)
    if (existingShortId) {
      return existingShortId
    }
    const hash = createHash('md5').update(cacheKey).digest()
    const shortId = hash.readInt32BE() // OneBot 11 要求 message_id 为 int32
    this.ids.set(cacheKey, shortId)
    if (this.ids.size > 1000) {
      const firstKey = this.ids.keys().next().value
      this.ids.delete(firstKey!)
    }
    this.ctx.database.upsert('message', [{
      msgId: meta.msgId,
      shortId,
      chatType: meta.chatType,
      peerUid: meta.peerUid,
      msgSeq: meta.msgSeq
    }], ['shortId']).catch(e => this.ctx.logger.warn(e))
    return shortId
  }

  async getMsgInfoByShortId(shortId: number): Promise<MsgInfo | undefined> {
    // 只能查 DB: cache 的 key 不可逆
    const items = await this.ctx.database.get('message', { shortId })
    if (items.length) {
      const { msgId, chatType, peerUid, msgSeq } = items[0]
      return {
        msgId,
        msgSeq,
        peer: {
          chatType,
          peerUid
        }
      }
    }
  }

  getMsgBySeq(peerUid: string, msgSeq: number) {
    return this.messages.values()
      .find(e => e.peerUid === peerUid && e.msgSeq === msgSeq)
  }

  /** C2C 撤回推送里的 seq 不可靠, random 是双端唯一对得上的字段 */
  getMsgByRandom(peerUid: string, msgRandom: number) {
    return this.messages.values()
      .find(e => e.peerUid === peerUid && e.msgRandom === msgRandom)
  }

  getMsgByMsgId(msgId: string) {
    return this.messages.get(msgId)
  }

  async addFileCache(data: FileCache) {
    const existingFile = await this.ctx.database.get('file', { fileUuid: data.fileUuid })
    if (existingFile.length) {
      return
    }
    this.ctx.database.upsert('file', [data], 'fileUuid')
      .catch(e => this.ctx.logger.warn(e))
  }

  getFileCacheByName(fileName: string) {
    return this.ctx.database.get('file', { fileName }, {
      sort: { msgTime: 'desc' }
    })
  }

  getFileCacheById(fileUuid: string) {
    return this.ctx.database.get('file', { fileUuid })
  }

  async addMsgCache(msg: RawMessage) {
    const expire = this.config.msgCacheExpire
    if (expire === 0) {
      return
    }
    const id = msg.msgId
    this.messages.set(id, msg)
    // 用本地时间, 消息时间可能有偏差
    this.msgTimestamps.set(id, Date.now())
    if (this.messages.size > 10000) {
      const firstKey = this.messages.keys().next().value
      this.messages.delete(firstKey!)
      this.msgTimestamps.delete(firstKey!)
    }
    if (!this.sweepTimer) {
      const sweepMs = Math.max(5000, expire * 200)
      this.sweepTimer = this.ctx.interval(() => this.sweepExpired(), sweepMs)
    }
  }

  private sweepExpired() {
    const now = Date.now()
    const expireMs = this.config.msgCacheExpire * 1000
    for (const [id, ts] of this.msgTimestamps) {
      if (now - ts >= expireMs) {
        this.messages.delete(id)
        this.msgTimestamps.delete(id)
      } else {
        break
      }
    }
    if (this.messages.size === 0 && this.sweepTimer) {
      this.sweepTimer()
      this.sweepTimer = undefined
    }
  }

  async getGroupMemberCardName(groupCode: number, uin: number): Promise<string | undefined> {
    const items = await this.ctx.database.get('group_member', { groupCode, uin })
    return items[0]?.cardName
  }

  async setGroupMemberCardName(groupCode: number, uin: number, cardName: string) {
    return await this.ctx.database.upsert('group_member', [{
      groupCode,
      uin,
      cardName
    }])
  }

  async addUix(uix: { uid: string, uin: number }[]) {
    return await this.ctx.database.upsert('uix', uix)
  }

  async getUinByUid(uid: string): Promise<number | undefined> {
    const items = await this.ctx.database.get('uix', { uid })
    return items[0]?.uin
  }

  async getUidByUin(uin: number): Promise<string | undefined> {
    const items = await this.ctx.database.get('uix', { uin })
    return items[0]?.uid
  }

  async addTempChatInfo(info: { peerUid: string, groupCode: number }) {
    return await this.ctx.database.upsert('temp_chat_info', [info])
  }

  async getTempChatInfo(peerUid: string): Promise<{
    peerUid: string
    groupCode: number
  } | undefined> {
    const items = await this.ctx.database.get('temp_chat_info', { peerUid })
    return items[0]
  }

  async getSyncCursor(): Promise<StoredSyncCursor | null> {
    const items = await this.ctx.database.get('sync_cursor', { key: 'global' })
    const row = items[0]
    if (!row) return null
    return {
      groupLastMsgTime: row.groupLastMsgTime,
      c2cLastMsgTime: row.c2cLastMsgTime,
      lastOnlineAt: row.lastOnlineAt,
      c2cCookieHex: row.c2cCookieHex,
      lastC2cCookieHex: row.lastC2cCookieHex,
    }
  }

  async saveSyncCursor(patch: Partial<StoredSyncCursor>): Promise<StoredSyncCursor> {
    const existing = await this.getSyncCursor()
    const next: StoredSyncCursor = {
      groupLastMsgTime: Math.max(existing?.groupLastMsgTime ?? 0, Math.floor(patch.groupLastMsgTime ?? 0)),
      c2cLastMsgTime: Math.max(existing?.c2cLastMsgTime ?? 0, Math.floor(patch.c2cLastMsgTime ?? 0)),
      lastOnlineAt: Math.max(existing?.lastOnlineAt ?? 0, Math.floor(patch.lastOnlineAt ?? 0)),
      c2cCookieHex: patch.c2cCookieHex || existing?.c2cCookieHex || '',
      lastC2cCookieHex: patch.lastC2cCookieHex || existing?.lastC2cCookieHex || '',
    }
    await this.ctx.database.upsert('sync_cursor', [{ key: 'global', ...next }], ['key'])
    return next
  }

  async getAllPeerSyncStates(): Promise<Map<string, PeerSyncState>> {
    const rows = await this.ctx.database.get('peer_sync_state', {})
    const map = new Map<string, PeerSyncState>()
    for (const row of rows) {
      const state: PeerSyncState = {
        chatType: row.chatType as ChatType,
        peerUid: row.peerUid,
        lastSeq: row.lastSeq,
        lastMsgTime: row.lastMsgTime,
      }
      const key = `${state.chatType}:${state.peerUid}`
      map.set(key, state)
      this.peerSyncCache.set(key, state)
    }
    return map
  }

  async updatePeerSyncState(chatType: ChatType, peerUid: string, seq: number, msgTime: number): Promise<void> {
    if (!peerUid) return
    const key = `${chatType}:${peerUid}`
    let cached = this.peerSyncCache.get(key)
    if (!cached) {
      const rows = await this.ctx.database.get('peer_sync_state', { chatType, peerUid })
      if (rows[0]) {
        cached = {
          chatType: rows[0].chatType as ChatType,
          peerUid: rows[0].peerUid,
          lastSeq: rows[0].lastSeq,
          lastMsgTime: rows[0].lastMsgTime,
        }
        this.peerSyncCache.set(key, cached)
      }
    }
    const nextSeq = Math.max(cached?.lastSeq ?? 0, Math.floor(seq || 0))
    const nextTime = Math.max(cached?.lastMsgTime ?? 0, Math.floor(msgTime || 0))
    if (cached && nextSeq === cached.lastSeq && nextTime === cached.lastMsgTime) {
      return
    }
    const next: PeerSyncState = { chatType, peerUid, lastSeq: nextSeq, lastMsgTime: nextTime }
    this.peerSyncCache.set(key, next)
    await this.ctx.database.upsert('peer_sync_state', [next], ['chatType', 'peerUid'])
  }
}

namespace Store {
  export interface Config {
    /** 单位为秒 */
    msgCacheExpire: number
  }
}

export default Store

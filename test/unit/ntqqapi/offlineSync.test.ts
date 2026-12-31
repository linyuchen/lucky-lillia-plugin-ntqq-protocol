import Database from '@cordisjs/plugin-database'
import SQLiteDriver from '@cordisjs/plugin-database-sqlite'
import Timer from '@cordisjs/timer'
import { Context, type Fiber, Service } from 'cordis'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Store from '../../../src/store'
import { Msg } from '../../../src/ntqqapi/proto'
import { registerDispatcher } from '../../../src/ntqqapi/dispatcher'
import { OfflineSync } from '../../../src/ntqqapi/offlineSync'
import { QQProtocolBase } from '../../../src/qqProtocol/base'
import { ChatType, OfflineMessageCreatedEvent, RawMessage } from '../../../src/ntqqapi/types'
import { buildSsoInfoSync } from '../../../src/qqProtocol/direct-lib/online'

const INFO_SYNC_PUSH_CMD = 'trpc.msg.register_proxy.RegisterProxy.InfoSyncPush'
const MSG_PUSH_CMD = 'trpc.msg.olpush.OlPushService.MsgPush'

const fibers: Fiber[] = []

afterEach(async () => {
  for (const fiber of fibers.splice(0).reverse()) {
    await fiber.dispose()
  }
})

function encodeC2cMessage(opts: {
  fromUin: number
  fromUid: string
  toUin: number
  toUid: string
  seq: number
  random: number
  time: number
  text: string
}): Buffer {
  return Msg.Message.encode({
    routingHead: {
      fromUin: opts.fromUin,
      fromUid: opts.fromUid,
      toUin: opts.toUin,
      toUid: opts.toUid,
      c2c: { c2cType: 0, serviceType: 0, fromTinyId: 0, toTinyId: 0, name: '' },
    },
    contentHead: {
      msgType: 166,
      subType: 0,
      c2cCmd: 0,
      random: opts.random,
      groupMsgSeqOrC2cClientSeq: opts.seq,
      msgTime: opts.time,
      pkgNum: 1,
      pkgIndex: 0,
      divSeq: 0,
      autoReply: 0,
      c2cMsgSeq: opts.seq,
      msgUid: (0x01000000n << 32n) | BigInt(opts.random),
    },
    body: {
      richText: {
        attr: {
          codePage: -1, time: opts.time, random: opts.random, color: 0, size: 10,
          effect: 7, charSet: 78, pitchAndFamily: 90, fontName: '', reserveData: Buffer.alloc(0),
        },
        elems: [{ text: { str: opts.text } }],
      },
      msgContent: Buffer.alloc(0),
      msgEncryptContent: Buffer.alloc(0),
    },
  })
}

function encodeGroupMessage(opts: {
  groupCode: number
  fromUin: number
  fromUid: string
  seq: number
  random: number
  time: number
  text: string
}): Buffer {
  return Msg.Message.encode({
    routingHead: {
      fromUin: opts.fromUin,
      fromUid: opts.fromUid,
      toUin: 0,
      toUid: '',
      c2c: { c2cType: 0, serviceType: 0, fromTinyId: 0, toTinyId: 0, name: '' },
      group: {
        groupCode: opts.groupCode,
        groupType: 1,
        groupInfoSeq: 0n,
        groupCard: 'Member',
        groupCardType: 1,
        groupLevel: 1,
        groupName: 'TestGroup',
        extGroupKeyInfo: '',
        msgFlag: 0,
      },
    },
    contentHead: {
      msgType: 82,
      subType: 0,
      c2cCmd: 0,
      random: opts.random,
      groupMsgSeqOrC2cClientSeq: opts.seq,
      msgTime: opts.time,
      pkgNum: 1,
      pkgIndex: 0,
      divSeq: 0,
      autoReply: 0,
      c2cMsgSeq: 0,
      msgUid: (0x01000000n << 32n) | BigInt(opts.random),
    },
    body: {
      richText: {
        attr: {
          codePage: -1, time: opts.time, random: opts.random, color: 0, size: 10,
          effect: 7, charSet: 78, pitchAndFamily: 90, fontName: '', reserveData: Buffer.alloc(0),
        },
        elems: [{ text: { str: opts.text } }],
      },
      msgContent: Buffer.alloc(0),
      msgEncryptContent: Buffer.alloc(0),
    },
  })
}

class TestProtocol extends QQProtocolBase {
  public getGroupMessages = vi.fn(async (_groupCode: number, _start: number, _end: number) => ({
    retcode: 0,
    body: { groupCode: _groupCode, startSequence: _start, endSequence: _end, messages: [] as Buffer[] },
  }))

  constructor(ctx: Context) {
    super(ctx)
    this.selfInfo.uin = '10000'
    this.selfInfo.uid = 'u_self'
    this.selfInfo.online = true
  }

  protected async start(): Promise<void> {}
  public async sendPB() { return { cmd: '', pb: '' } }
  public get_is_connected() { return true }
  protected async fetchFreshQrCode() { return null }

  public pushRaw(cmd: string, payload: Buffer): Promise<void> {
    return this.emitRawPacket(cmd, payload)
  }
}

async function createSqliteHarness(opts: { preMountPushes?: Buffer[] } = {}) {
  const ctx = new Context().isolate('database').isolate('model')
  const mount = async (plugin: any, config?: any) => {
    const f = ctx.plugin(plugin, config)
    await f
    fibers.push(f)
  }

  await mount(class ConfigStub extends Service {
    constructor(c: Context) { super(c, 'config') }
    get() { return {} }
  })
  await mount(Database)
  await mount(SQLiteDriver, { path: ':memory:' })
  await mount(Timer)
  await mount(TestProtocol)
  await mount(Store, { msgCacheExpire: 300 })

  const protocol = ctx.qqProtocol as unknown as TestProtocol
  for (const payload of opts.preMountPushes ?? []) {
    await protocol.pushRaw(INFO_SYNC_PUSH_CMD, payload)
  }

  const diskCursors: Array<{ uin: string; cursor: any }> = []
  const offlineSync = new OfflineSync(ctx, {
    debounceMs: 10,
    maxWaitMs: 50,
    persistDiskCursor: (uin, cursor) => diskCursors.push({ uin, cursor }),
  })
  registerDispatcher(ctx, offlineSync)

  const offlineEvents: OfflineMessageCreatedEvent[] = []
  const liveEvents: RawMessage[] = []
  ctx.on('nt/offline-message-created', e => offlineEvents.push(e))
  ctx.on('nt/message-created', e => liveEvents.push(e.message))

  const early = protocol.claimEarlyInfoSyncPushes()
  for (const payload of early) {
    offlineSync.handleInfoSyncPush(payload)
  }

  return { ctx, protocol, offlineSync, offlineEvents, liveEvents, diskCursors }
}

describe('OfflineSync & InfoSyncPush', () => {
  it('decodes InfoSyncPush field 6/7/8 and protects cold-start from spamming old history', async () => {
    const h = await createSqliteHarness()
    const oldC2c = encodeC2cMessage({
      fromUin: 20001, fromUid: 'u_alice', toUin: 10000, toUid: 'u_self',
      seq: 10, random: 1001, time: 1700000010, text: 'old private',
    })
    const oldGroup = encodeGroupMessage({
      groupCode: 90001, fromUin: 20002, fromUid: 'u_bob',
      seq: 50, random: 2001, time: 1700000020, text: 'old group',
    })
    const push = Msg.InfoSyncPush.encode({
      pushFlag: 2,
      pushSeq: 1,
      groupNodes: [{ groupCode: 90001n, groupSeq: 50n, latestMsgTime: 1700000020n }],
      notifications: {
        infos: [{ groupCode: 90001n, startSeq: 50, endSeq: 50, messages: [oldGroup] }],
      },
      sysNotifications: {
        c2cCookie: Buffer.from('08c8b5e8aa06', 'hex'),
        infos: [{ peerUin: 20001n, peerUid: 'u_alice', lastSpeakTimestamp: 1700000010n, messages: [oldC2c] }],
      },
    })

    await h.protocol.pushRaw(INFO_SYNC_PUSH_CMD, push)
    await h.offlineSync.flushNow()

    expect(h.offlineEvents).toHaveLength(0)
    const cursor = await h.ctx.store.getSyncCursor()
    expect(cursor).not.toBeNull()
    expect(cursor!.c2cCookieHex).toBe('08c8b5e8aa06')
    const states = await h.ctx.store.getAllPeerSyncStates()
    expect(states.get(`${ChatType.Group}:90001`)?.lastSeq).toBe(50)
    expect(states.get(`${ChatType.C2C}:u_alice`)?.lastSeq).toBe(10)
    expect(h.diskCursors).toHaveLength(1)
    h.offlineSync.dispose()
  })

  it('emits missed C2C and group offline messages in chronological order on subsequent boot', async () => {
    const h = await createSqliteHarness()
    // Seed prior online baseline
    await h.ctx.store.saveSyncCursor({
      groupLastMsgTime: 1700000100,
      c2cLastMsgTime: 1700000100,
      lastOnlineAt: 1700000100,
    })
    await h.ctx.store.updatePeerSyncState(ChatType.Group, '90001', 50, 1700000100)
    await h.ctx.store.updatePeerSyncState(ChatType.C2C, 'u_alice', 10, 1700000100)

    const oldGroup = encodeGroupMessage({
      groupCode: 90001, fromUin: 20002, fromUid: 'u_bob',
      seq: 50, random: 2001, time: 1700000100, text: 'already seen',
    })
    const missedGroup = encodeGroupMessage({
      groupCode: 90001, fromUin: 20002, fromUid: 'u_bob',
      seq: 51, random: 2002, time: 1700000200, text: 'missed group msg',
    })
    const missedC2c = encodeC2cMessage({
      fromUin: 20001, fromUid: 'u_alice', toUin: 10000, toUid: 'u_self',
      seq: 11, random: 1002, time: 1700000150, text: 'missed private msg',
    })
    const missedSelfC2c = encodeC2cMessage({
      fromUin: 10000, fromUid: 'u_self', toUin: 20001, toUid: 'u_alice',
      seq: 12, random: 1003, time: 1700000250, text: 'sent from phone while offline',
    })

    const push = Msg.InfoSyncPush.encode({
      pushFlag: 2,
      groupNodes: [{ groupCode: 90001n, groupSeq: 51n, latestMsgTime: 1700000200n }],
      notifications: {
        infos: [{ groupCode: 90001n, startSeq: 50, endSeq: 51, messages: [oldGroup, missedGroup] }],
      },
      sysNotifications: {
        infos: [{
          peerUin: 20001n,
          peerUid: 'u_alice',
          lastSpeakTimestamp: 1700000250n,
          messages: [missedC2c, missedSelfC2c],
        }],
      },
    })

    await h.protocol.pushRaw(INFO_SYNC_PUSH_CMD, push)
    await h.offlineSync.flushNow()

    expect(h.offlineEvents).toHaveLength(3)
    expect(h.offlineEvents.map(e => ({
      text: e.message.elements[0]?.textElement?.content,
      chatType: e.message.chatType,
      self: e.self,
    }))).toEqual([
      { text: 'missed private msg', chatType: ChatType.C2C, self: false },
      { text: 'missed group msg', chatType: ChatType.Group, self: false },
      { text: 'sent from phone while offline', chatType: ChatType.C2C, self: true },
    ])
    expect(h.offlineSync.getPendingOfflineMessages()).toHaveLength(3)
    h.offlineSync.dispose()
  })

  it('backfills group message gaps via SsoGetGroupMsg when preview omits missed sequences', async () => {
    const h = await createSqliteHarness()
    await h.ctx.store.saveSyncCursor({
      groupLastMsgTime: 1700000100,
      c2cLastMsgTime: 1700000100,
      lastOnlineAt: 1700000100,
    })
    await h.ctx.store.updatePeerSyncState(ChatType.Group, '90001', 50, 1700000100)

    const gapMsg = encodeGroupMessage({
      groupCode: 90001, fromUin: 20002, fromUid: 'u_bob',
      seq: 51, random: 3001, time: 1700000120, text: 'backfilled seq 51',
    })
    const previewMsg = encodeGroupMessage({
      groupCode: 90001, fromUin: 20002, fromUid: 'u_bob',
      seq: 52, random: 3002, time: 1700000130, text: 'preview seq 52',
    })

    h.protocol.getGroupMessages.mockResolvedValueOnce({
      retcode: 0,
      body: { groupCode: 90001, startSequence: 51, endSequence: 51, messages: [gapMsg] },
    })

    const push = Msg.InfoSyncPush.encode({
      groupNodes: [{ groupCode: 90001n, groupSeq: 52n, latestMsgTime: 1700000130n }],
      notifications: {
        infos: [{ groupCode: 90001n, startSeq: 52, endSeq: 52, messages: [previewMsg] }],
      },
    })

    await h.protocol.pushRaw(INFO_SYNC_PUSH_CMD, push)
    await h.offlineSync.flushNow()

    expect(h.protocol.getGroupMessages).toHaveBeenCalledWith(90001, 51, 51)
    expect(h.offlineEvents.map(e => e.message.elements[0]?.textElement?.content)).toEqual([
      'backfilled seq 51',
      'preview seq 52',
    ])
    h.offlineSync.dispose()
  })

  it('deduplicates messages arriving via both real-time MsgPush and InfoSyncPush in either order', async () => {
    const h = await createSqliteHarness()
    await h.ctx.store.saveSyncCursor({
      groupLastMsgTime: 1700000100,
      c2cLastMsgTime: 1700000100,
      lastOnlineAt: 1700000100,
    })

    // Case 1: live MsgPush arrives first, then InfoSyncPush carries the same message
    const msgA = encodeC2cMessage({
      fromUin: 20001, fromUid: 'u_alice', toUin: 10000, toUid: 'u_self',
      seq: 20, random: 4001, time: 1700000200, text: 'live first',
    })
    await h.protocol.pushRaw(MSG_PUSH_CMD, Msg.PushMsg.encode({ message: msgA }))
    expect(h.liveEvents).toHaveLength(1)

    // Case 2: InfoSyncPush carries msgB first, then late MsgPush duplicates msgB
    const msgB = encodeC2cMessage({
      fromUin: 20001, fromUid: 'u_alice', toUin: 10000, toUid: 'u_self',
      seq: 21, random: 4002, time: 1700000210, text: 'offline first',
    })
    const syncPush = Msg.InfoSyncPush.encode({
      sysNotifications: {
        infos: [{ peerUin: 20001n, peerUid: 'u_alice', messages: [msgA, msgB] }],
      },
    })
    await h.protocol.pushRaw(INFO_SYNC_PUSH_CMD, syncPush)
    await h.offlineSync.flushNow()

    expect(h.offlineEvents).toHaveLength(1)
    expect(h.offlineEvents[0].message.elements[0]?.textElement?.content).toBe('offline first')

    await h.protocol.pushRaw(MSG_PUSH_CMD, Msg.PushMsg.encode({ message: msgB }))
    expect(h.liveEvents).toHaveLength(1)
    h.offlineSync.dispose()
  })

  it('deduplicates across restarts using persisted SQLite message shortId and watermarks', async () => {
    const h = await createSqliteHarness()
    await h.ctx.store.saveSyncCursor({
      groupLastMsgTime: 1700000100,
      c2cLastMsgTime: 1700000100,
      lastOnlineAt: 1700000100,
    })

    const offlineMsg = encodeC2cMessage({
      fromUin: 20001, fromUid: 'u_alice', toUin: 10000, toUid: 'u_self',
      seq: 30, random: 5001, time: 1700000300, text: 'once only',
    })
    const syncPush = Msg.InfoSyncPush.encode({
      sysNotifications: {
        infos: [{ peerUin: 20001n, peerUid: 'u_alice', messages: [offlineMsg] }],
      },
    })

    await h.protocol.pushRaw(INFO_SYNC_PUSH_CMD, syncPush)
    await h.offlineSync.flushNow()
    expect(h.offlineEvents).toHaveLength(1)
    h.offlineSync.dispose()

    // Simulate restart: brand-new OfflineSync instance (empty seenKeys) backed by the same SQLite store
    const restartedSync = new OfflineSync(h.ctx, { debounceMs: 10, maxWaitMs: 50, persistDiskCursor: () => {} })
    restartedSync.handleInfoSyncPush(syncPush)
    await restartedSync.flushNow()
    expect(h.offlineEvents).toHaveLength(1)
    restartedSync.dispose()
  })

  it('buffers early InfoSyncPush frames received before Core/dispatcher mounts and drains them on claim', async () => {
    const earlyMsg = encodeC2cMessage({
      fromUin: 20001, fromUid: 'u_alice', toUin: 10000, toUid: 'u_self',
      seq: 40, random: 6001, time: 1700000400, text: 'arrived during login handshake',
    })
    const earlyPush = Msg.InfoSyncPush.encode({
      sysNotifications: {
        infos: [{ peerUin: 20001n, peerUid: 'u_alice', messages: [earlyMsg] }],
      },
    })

    const h = await createSqliteHarness()
    // Simulate a second login cycle after releasing consumer: baseline already exists in SQLite
    await h.ctx.store.saveSyncCursor({
      groupLastMsgTime: 1700000100,
      c2cLastMsgTime: 1700000100,
      lastOnlineAt: 1700000100,
    })
    h.protocol.releaseInfoSyncConsumer()

    // Push arrives while no consumer is registered
    await h.protocol.pushRaw(INFO_SYNC_PUSH_CMD, earlyPush)
    const claimed = h.protocol.claimEarlyInfoSyncPushes()
    expect(claimed).toHaveLength(1)

    const freshSync = new OfflineSync(h.ctx, { debounceMs: 10, maxWaitMs: 50, persistDiskCursor: () => {} })
    for (const payload of claimed) freshSync.handleInfoSyncPush(payload)
    await freshSync.flushNow()

    expect(h.offlineEvents).toHaveLength(1)
    expect(h.offlineEvents[0].message.elements[0]?.textElement?.content).toBe('arrived during login handshake')
    freshSync.dispose()
    h.offlineSync.dispose()
  })

  it('encodes buildSsoInfoSync with and without SyncCursor', () => {
    const guid = Buffer.alloc(16, 0x11)
    const withoutCursor = buildSsoInfoSync(guid, true)
    expect(withoutCursor.length).toBeGreaterThan(0)

    const withCursor = buildSsoInfoSync(guid, true, {
      groupLastMsgTime: 1700000123,
      c2cLastMsgTime: 1700000456,
      c2cCookieHex: '08c8b5e8aa06',
    })

    // Decode top-level varint f5 and length-delimited f6 to verify cursor fields
    const readFields = (buf: Buffer) => {
      const out = new Map<number, { varint?: bigint; bytes?: Buffer }>()
      let off = 0
      const readVarint = () => {
        let v = 0n
        let shift = 0n
        while (off < buf.length) {
          const b = buf[off++]
          v |= BigInt(b & 0x7f) << shift
          if ((b & 0x80) === 0) break
          shift += 7n
        }
        return v
      }
      while (off < buf.length) {
        const tag = Number(readVarint())
        const field = tag >>> 3
        const wt = tag & 7
        if (wt === 0) out.set(field, { varint: readVarint() })
        else if (wt === 2) {
          const len = Number(readVarint())
          out.set(field, { bytes: buf.subarray(off, off + len) })
          off += len
        } else break
      }
      return out
    }

    const fNo = readFields(withoutCursor)
    expect(fNo.get(5)?.varint).toBe(0n)

    const fYes = readFields(withCursor)
    expect(fYes.get(5)?.varint).toBe(1700000123n)
    const c2c = readFields(fYes.get(6)!.bytes!)
    expect(c2c.get(2)?.varint).toBe(1700000456n)
    expect(c2c.get(1)?.bytes?.toString('hex')).toBe('08c8b5e8aa06')
    expect(c2c.get(3)?.bytes?.toString('hex')).toBe('08c8b5e8aa06')
  })
})

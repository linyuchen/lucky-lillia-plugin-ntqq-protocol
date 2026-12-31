import { describe, expect, it, vi } from 'vitest'
import { NTUserApi } from '../../../src/ntqqapi/api/user'
import { registerDispatcher } from '../../../src/ntqqapi/dispatcher'
import { Msg, Notify } from '../../../src/ntqqapi/proto'

function makeUserApi(overrides: {
  selfInfo?: { uin: string; uid: string; nick: string; online: boolean }
  fetchUserInfoByUin?: (uin: number) => Promise<any>
  fetchUserInfoByUid?: (uid: string) => Promise<any>
} = {}) {
  const selfInfo = overrides.selfInfo ?? { uin: '2694900224', uid: 'u_self_uid_123456', nick: '', online: true }
  const logger = { warn: vi.fn(), info: vi.fn(), error: vi.fn(), debug: vi.fn() }
  const qqProtocol = {
    selfInfo,
    fetchUserInfoByUin: overrides.fetchUserInfoByUin ?? vi.fn(),
    fetchUserInfoByUid: overrides.fetchUserInfoByUid ?? vi.fn(),
  }
  const api = Object.create(NTUserApi.prototype) as NTUserApi
  ;(api as any).ctx = { qqProtocol, logger }
  return { api, selfInfo, logger, qqProtocol }
}

function makeUserResp(uin: number, nick: string) {
  return {
    body: {
      uin,
      properties: {
        numberProperties: new Map<number, number>(),
        bytesProperties: new Map<number, Buffer>(nick ? [[20002, Buffer.from(nick, 'utf8')]] : []),
      },
    },
  }
}

function makeDispatcherHarness(overrides: Record<string, any> = {}) {
  let rawHandler: ((data: { cmd: string; payload: Buffer }) => void) | undefined
  const emitted: Array<{ event: string; payload: any }> = []
  const ctx = {
    on: vi.fn((event: string, listener: any) => {
      if (event === 'qq/raw') rawHandler = listener
    }),
    parallel: vi.fn((event: string, payload: any) => {
      emitted.push({ event, payload })
    }),
    logger: { warn: vi.fn(), info: vi.fn(), error: vi.fn(), debug: vi.fn() },
    qqProtocol: { selfInfo: { uin: '2694900224', uid: 'u_self_2694900224' } },
    ntUserApi: {
      getUinByUid: vi.fn(async (uid: string) => {
        const m = /^u_(\d+)$/.exec(uid)
        return m ? Number(m[1]) : 0
      }),
    },
    ntGroupApi: {
      getGroupMemberByUid: vi.fn(async () => undefined),
    },
    ...overrides,
  } as any

  registerDispatcher(ctx)
  return {
    emitted,
    ctx,
    push(msgType: number, msgContent: Buffer) {
      const message = Msg.Message.encode({
        routingHead: { fromUin: 10001, fromUid: 'u_10001' },
        contentHead: { msgType, subType: 0 },
        body: { msgContent },
      })
      const payload = Msg.PushMsg.encode({ message })
      rawHandler!({ cmd: 'trpc.msg.olpush.OlPushService.MsgPush', payload })
    },
  }
}

async function flushMicrotasks() {
  await new Promise(resolve => setTimeout(resolve, 10))
}

describe('NTUserApi.getSelfNick UIN guards', () => {
  it('rejects someone else nickname when UID fallback returns a mismatched UIN', async () => {
    const { api, selfInfo, logger } = makeUserApi({
      selfInfo: { uin: '2694900224', uid: 'u_wrong_other_user', nick: '', online: true },
      fetchUserInfoByUin: vi.fn(async () => makeUserResp(2694900224, '')),
      fetchUserInfoByUid: vi.fn(async () => makeUserResp(12345678, '别人的昵称')),
    })

    const nick = await api.getSelfNick(true)
    expect(nick).toBe('')
    expect(selfInfo.nick).toBe('')
    expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining('getSelfNick(byUid) uin mismatch'))
  })

  it('accepts UID fallback nickname only when returned UIN matches selfInfo.uin', async () => {
    const { api, selfInfo } = makeUserApi({
      fetchUserInfoByUin: vi.fn(async () => { throw new Error('temporary 0xfe1 error') }),
      fetchUserInfoByUid: vi.fn(async () => makeUserResp(2694900224, '正确昵称')),
    })

    const nick = await api.getSelfNick(true)
    expect(nick).toBe('正确昵称')
    expect(selfInfo.nick).toBe('正确昵称')
  })

  it('rejects mismatched UIN on by-UIN response and keeps existing cached nick when refresh fails to match', async () => {
    const { api, selfInfo } = makeUserApi({
      selfInfo: { uin: '2694900224', uid: 'u_self_uid_123456', nick: '原有正确昵称', online: true },
      fetchUserInfoByUin: vi.fn(async () => makeUserResp(99999999, '别人A')),
      fetchUserInfoByUid: vi.fn(async () => makeUserResp(88888888, '别人B')),
    })

    const nick = await api.getSelfNick(true)
    expect(nick).toBe('原有正确昵称')
    expect(selfInfo.nick).toBe('原有正确昵称')
  })
})

describe('handleGroupMemberDecrease guards and operator decoding', () => {
  it('does not emit nt/group-member-removed when memberUin resolves to 0 or type is unknown', async () => {
    const h = makeDispatcherHarness({
      ntUserApi: { getUinByUid: vi.fn(async () => 0) },
      ntGroupApi: { getGroupMemberByUid: vi.fn(async () => undefined) },
    })

    // Unresolved memberUid on leave (type=130)
    h.push(34, Notify.GroupMemberChange.encode({
      groupCode: 607994897,
      memberUid: 'u_unknown_member_123',
      type: 130,
      adminUid: Buffer.alloc(0),
    }))
    // Unknown decrease type (e.g. 99)
    h.push(34, Notify.GroupMemberChange.encode({
      groupCode: 607994897,
      memberUid: 'u_10002',
      type: 99,
      adminUid: Buffer.alloc(0),
    }))
    await flushMicrotasks()

    expect(h.emitted).toEqual([])
  })

  it('decodes nested protobuf operator UID of any length and falls back to group member cache', async () => {
    const h = makeDispatcherHarness({
      ntUserApi: {
        getUinByUid: vi.fn(async (uid: string) => (uid === 'u_admin_998877' ? 998877 : 0)),
      },
      ntGroupApi: {
        getGroupMemberByUid: vi.fn(async (_groupCode: number, uid: string) =>
          uid === 'u_departed_member' ? { uin: 556677 } : undefined,
        ),
      },
    })

    const opBytes = Notify.GroupMemberDecreaseOperator.encode({
      body: { uid: 'u_admin_998877' },
    })
    h.push(34, Notify.GroupMemberChange.encode({
      groupCode: 607994897,
      memberUid: 'u_departed_member',
      type: 131,
      adminUid: opBytes,
    }))
    await flushMicrotasks()

    expect(h.emitted).toEqual([{
      event: 'nt/group-member-removed',
      payload: {
        groupCode: 607994897,
        memberUin: 556677,
        memberUid: 'u_departed_member',
        operatorUin: 998877,
        operatorUid: 'u_admin_998877',
      },
    }])
  })

  it('resolves self uid/uin on type=3 (self kicked) when memberUid is empty', async () => {
    const h = makeDispatcherHarness({
      ntUserApi: {
        getUinByUid: vi.fn(async (uid: string) => {
          if (uid === 'u_self_2694900224') return 2694900224
          if (uid === 'u_kicker_10008') return 10008
          return 0
        }),
      },
    })

    const opBytes = Notify.GroupMemberDecreaseOperator.encode({
      body: { uid: 'u_kicker_10008' },
    })
    h.push(34, Notify.GroupMemberChange.encode({
      groupCode: 607994897,
      memberUid: '',
      type: 3,
      adminUid: opBytes,
    }))
    await flushMicrotasks()

    expect(h.emitted).toEqual([{
      event: 'nt/group-member-removed',
      payload: {
        groupCode: 607994897,
        memberUin: 2694900224,
        memberUid: 'u_self_2694900224',
        operatorUin: 10008,
        operatorUid: 'u_kicker_10008',
      },
    }])
  })
})

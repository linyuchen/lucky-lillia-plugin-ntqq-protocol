import { describe, expect, it, vi } from 'vitest'
import { Context } from 'cordis'
import { registerDispatcher } from '../../../src/ntqqapi/dispatcher'
import { NTGroupApi } from '../../../src/ntqqapi/api/group'
import { Msg, Notify } from '../../../src/ntqqapi/proto'
import { GroupMemberRole, GroupMsgMask } from '../../../src/ntqqapi/types'

function makeHarness(overrides: Record<string, any> = {}) {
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
    qqProtocol: { selfInfo: { uin: '721011692', uid: 'u_self' } },
    ntUserApi: {
      getUidByUin: vi.fn(async (uin: number) => `u_${uin}`),
      getUinByUid: vi.fn(async (uid: string) => {
        const num = Number(uid.replace(/^u_/, ''))
        return Number.isFinite(num) ? num : 0
      }),
    },
    ntGroupApi: {
      getGroup: vi.fn(async (groupCode: number) => ({
        groupCode,
        ownerUid: 'u_10000',
      })),
    },
    ...overrides,
  } as any

  registerDispatcher(ctx)
  return {
    emitted,
    ctx,
    push(payload: Buffer) {
      rawHandler!({ cmd: 'trpc.msg.olpush.OlPushService.MsgPush', payload })
    },
  }
}

function wrapMsgPush(msgType: number, subType: number, msgContent: Buffer): Buffer {
  const message = Msg.Message.encode({
    routingHead: { fromUin: 10001, fromUid: 'u_10001' },
    contentHead: { msgType, subType },
    body: { msgContent },
  })
  return Msg.PushMsg.encode({ message })
}

function encodeVoiceTlv(entries: Array<{ tag: number; data: Buffer }>): Buffer {
  const header = Buffer.alloc(2)
  header.writeUInt16BE(entries.length, 0)
  const parts: Buffer[] = [header]
  for (const { tag, data } of entries) {
    const tl = Buffer.alloc(4)
    tl.writeUInt16BE(tag, 0)
    tl.writeUInt16BE(data.length, 2)
    parts.push(tl, data)
  }
  return Buffer.concat(parts)
}

function u32be(n: number): Buffer {
  const b = Buffer.alloc(4)
  b.writeUInt32BE(n, 0)
  return b
}

function u64beList(nums: number[]): Buffer {
  const b = Buffer.alloc(nums.length * 8)
  nums.forEach((n, idx) => b.writeBigUInt64BE(BigInt(n), idx * 8))
  return b
}

describe('dispatcher msgType=44 (group admin & owner transfer)', () => {
  it('emits nt/group-admin-changed for opType=0 (unset) and opType=1 (set)', async () => {
    const h = makeHarness()

    const unsetContent = Notify.GroupAdminChange.encode({
      groupCode: 595858270,
      flag: 0,
      opType: 0,
      body: { extraDisable: { adminUid: 'u_20001', isPromote: false } },
    })
    const setContent = Notify.GroupAdminChange.encode({
      groupCode: 595858270,
      flag: 0,
      opType: 1,
      body: { extraEnable: { adminUid: 'u_20002', isPromote: true } },
    })

    h.push(wrapMsgPush(44, 0, unsetContent))
    h.push(wrapMsgPush(44, 0, setContent))

    await vi.waitFor(() => expect(h.emitted).toHaveLength(2))
    expect(h.emitted[0]).toEqual({
      event: 'nt/group-admin-changed',
      payload: {
        groupCode: 595858270,
        targetUin: 20001,
        targetUid: 'u_20001',
        operatorUin: 10000,
        operatorUid: 'u_10000',
        isSet: false,
      },
    })
    expect(h.emitted[1]).toEqual({
      event: 'nt/group-admin-changed',
      payload: {
        groupCode: 595858270,
        targetUin: 20002,
        targetUid: 'u_20002',
        operatorUin: 10000,
        operatorUid: 'u_10000',
        isSet: true,
      },
    })
  })

  it('emits nt/group-owner-changed for opType=255 (group owner transfer)', async () => {
    const h = makeHarness()

    const transferContent = Notify.GroupAdminChange.encode({
      groupCode: 595858270,
      flag: 0,
      opType: 255,
      body: {
        changeOwner: {
          oldOwnerUid: 'u_10001',
          newOwnerUid: 'u_10002',
        },
      },
    })

    h.push(wrapMsgPush(44, 0, transferContent))

    await vi.waitFor(() => expect(h.emitted).toHaveLength(1))
    expect(h.emitted[0]).toEqual({
      event: 'nt/group-owner-changed',
      payload: {
        groupCode: 595858270,
        oldOwnerUin: 10001,
        oldOwnerUid: 'u_10001',
        newOwnerUin: 10002,
        newOwnerUid: 'u_10002',
      },
    })
  })

  it('ignores unknown opType or missing changeOwner fields', async () => {
    const h = makeHarness()
    h.push(wrapMsgPush(44, 0, Notify.GroupAdminChange.encode({
      groupCode: 595858270,
      flag: 0,
      opType: 99,
      body: {},
    })))
    h.push(wrapMsgPush(44, 0, Notify.GroupAdminChange.encode({
      groupCode: 595858270,
      flag: 0,
      opType: 255,
      body: {},
    })))
    await new Promise(r => setTimeout(r, 20))
    expect(h.emitted).toHaveLength(0)
  })
})

describe('NTGroupApi cache update on nt/group-owner-changed', () => {
  it('updates groupsCache, groupCache, and membersCache in place and triggers refresh', async () => {
    const ctx = new Context()
    const fetchGroups = vi.fn(async () => ({
      groups: [
        {
          groupCode: 595858270,
          info: {
            groupName: 'Test Group',
            groupOwner: { uid: 'u_old' },
            createdTime: 1,
            memberMax: 200,
            memberCount: 2,
          },
          personInfo: {
            memberRole: GroupMemberRole.Normal,
            msgMask: GroupMsgMask.AllowNotify,
          },
        },
      ],
    }))
    const fetchGroup = vi.fn(async (groupCode: number) => ({
      info: {
        groupCode,
        results: {
          groupName: 'Other Group',
          ownerUid: 'u_old',
          groupCreateTime: 1,
          maxMemberNum: 200,
          memberNum: 2,
          question: '',
          shutUpMeTimestamp: 0,
        },
      },
    }))
    const fetchGroupMembers = vi.fn(async () => ({
      members: [
        { id: { uin: 10001, uid: 'u_old' }, memberName: 'Old', memberCard: {}, joinTimestamp: 1, lastMsgTimestamp: 1, permission: 1 },
        { id: { uin: 721011692, uid: 'u_self' }, memberName: 'Self', memberCard: {}, joinTimestamp: 1, lastMsgTimestamp: 1, permission: 2 },
      ],
      cookie: undefined,
    }))

    ;(ctx as any).qqProtocol = {
      selfInfo: { uin: '721011692', uid: 'u_self' },
      fetchGroups,
      fetchGroup,
      fetchGroupMembers,
    }
    const api = new NTGroupApi(ctx)

    // Populate caches
    await api.getGroups(false)
    await api.getGroup(999999, false)
    await api.getGroupMembers(595858270, false)

    // Hold background refreshes open so we can verify in-place updates synchronously
    let resolveGroupsRefresh!: (v: any) => void
    let resolveMembersRefresh!: (v: any) => void
    fetchGroups.mockImplementationOnce(() => new Promise(r => { resolveGroupsRefresh = r }))
    fetchGroupMembers.mockImplementationOnce(() => new Promise(r => { resolveMembersRefresh = r }))

    ctx.emit('nt/group-owner-changed', {
      groupCode: 595858270,
      oldOwnerUin: 10001,
      oldOwnerUid: 'u_old',
      newOwnerUin: 721011692,
      newOwnerUid: 'u_self',
    })

    const groupInList = (await api.getGroups(false)).find(g => g.groupCode === 595858270)!
    expect(groupInList.ownerUid).toBe('u_self')
    expect(groupInList.memberRole).toBe(GroupMemberRole.Owner)

    // Verify in-place member role swap before async refresh completes
    const membersMap = (api as any).membersCache as Map<number, any[]>
    const cachedMembers = membersMap.get(595858270)!
    expect(cachedMembers.find(m => m.uid === 'u_old')?.role).toBe(GroupMemberRole.Normal)
    expect(cachedMembers.find(m => m.uid === 'u_self')?.role).toBe(GroupMemberRole.Owner)

    // Also verify single groupCache update when self loses ownership
    ctx.emit('nt/group-owner-changed', {
      groupCode: 999999,
      oldOwnerUin: 721011692,
      oldOwnerUid: 'u_self',
      newOwnerUin: 20002,
      newOwnerUid: 'u_20002',
    })
    const cachedSingle = (api as any).groupCache.get(999999)
    expect(cachedSingle.ownerUid).toBe('u_20002')
    expect(cachedSingle.memberRole).toBe(GroupMemberRole.Normal)

    resolveGroupsRefresh({ groups: [] })
    resolveMembersRefresh({ members: [], cookie: undefined })
    await Promise.resolve()
  })
})

describe('dispatcher 0x210 group voice/video call events (#808)', () => {
  it('tracks voice call lifecycle via 0x210/38 appId=1104651886 (TLV start -> member_change -> end)', async () => {
    const h = makeHarness()

    const pushVoice = (onlineCount: number, members: number[], includeContentCount = false) => {
      const extBuffer = encodeVoiceTlv([
        { tag: 1, data: u32be(595858270) },
        { tag: 2, data: u32be(onlineCount) },
        { tag: 3, data: u32be(1700003600) },
        { tag: 4, data: u64beList(members) },
        { tag: 99, data: Buffer.from([1, 2, 3]) },
      ])
      const content = Notify.GroupAppUnread.encode({
        updates: [{
          appIdWrap: { appId: 1104651886n },
          groupCode: 595858270n,
          appTipNotify: {
            action: 1,
            extBuffer,
            ...(includeContentCount ? { appNotifyContent: { onlineCount, members: [] } } : {}),
          },
        }],
      })
      h.push(wrapMsgPush(528, 38, content))
    }

    pushVoice(1, [10001])
    pushVoice(1, [10001]) // duplicate server heartbeat push: must be ignored
    pushVoice(2, [10001, 10002], true)
    pushVoice(2, [10002, 10001], true) // same member set in different order: must be ignored
    pushVoice(0, [])
    pushVoice(0, []) // duplicate end push: must be ignored

    await vi.waitFor(() => expect(h.emitted).toHaveLength(3))
    await new Promise(r => setTimeout(r, 30))
    expect(h.emitted).toHaveLength(3)

    expect(h.emitted[0]).toEqual({
      event: 'nt/group-call',
      payload: {
        groupCode: 595858270,
        operatorUin: 10001,
        operatorUid: 'u_10001',
        callType: 'voice',
        action: 'start',
        onlineCount: 1,
        memberUins: [10001],
      },
    })
    expect(h.emitted[1]).toEqual({
      event: 'nt/group-call',
      payload: {
        groupCode: 595858270,
        operatorUin: 0,
        operatorUid: '',
        callType: 'voice',
        action: 'member_change',
        onlineCount: 2,
        memberUins: [10001, 10002],
      },
    })
    expect(h.emitted[2]).toEqual({
      event: 'nt/group-call',
      payload: {
        groupCode: 595858270,
        operatorUin: 0,
        operatorUid: '',
        callType: 'voice',
        action: 'end',
        onlineCount: 0,
        memberUins: [],
      },
    })
  })

  it('handles truncated voice TLV safely and falls back to appNotifyContent members', async () => {
    const h = makeHarness()
    const content = Notify.GroupAppUnread.encode({
      updates: [
        {
          appIdWrap: { appId: 999999n }, // unrelated group app: ignored
          groupCode: 595858270n,
        },
        {
          appIdWrap: { appId: 1104651886n },
          groupCode: 595858270n,
          appTipNotify: {
            extBuffer: Buffer.from([0x00, 0x02, 0x00, 0x01, 0x00, 0xff]), // truncated TLV
            appNotifyContent: {
              members: [{ uin: 30001n }],
              onlineCount: 1,
            },
          },
        },
      ],
    })
    h.push(wrapMsgPush(528, 38, content))

    await vi.waitFor(() => expect(h.emitted).toHaveLength(1))
    expect(h.emitted[0].payload).toMatchObject({
      groupCode: 595858270,
      operatorUin: 30001,
      operatorUid: 'u_30001',
      callType: 'voice',
      action: 'start',
      onlineCount: 1,
      memberUins: [30001],
    })
  })

  it('tracks video call lifecycle via 0x210/38 appId=23 (start with roomId -> end)', async () => {
    const h = makeHarness()

    const pushVideo = (onlineCount: number, memberUins: bigint[], roomId?: bigint) => {
      const content = Notify.GroupAppUnread.encode({
        updates: [{
          appIdWrap: { appId: 23n },
          groupCode: 666666n,
          appTipNotify: {
            extBuffer: roomId ? Notify.GroupVideoRoomExt.encode({ roomId }) : Buffer.alloc(0),
            appNotifyContent: {
              members: memberUins.map(uin => ({ uin })),
              onlineCount,
            },
          },
        }],
      })
      h.push(wrapMsgPush(528, 38, content))
    }

    pushVideo(1, [20001n], 9876543210n)
    pushVideo(0, [], 9876543210n)

    await vi.waitFor(() => expect(h.emitted).toHaveLength(2))
    expect(h.emitted[0]).toEqual({
      event: 'nt/group-call',
      payload: {
        groupCode: 666666,
        operatorUin: 20001,
        operatorUid: 'u_20001',
        callType: 'video',
        action: 'start',
        roomId: '9876543210',
        onlineCount: 1,
        memberUins: [20001],
      },
    })
    expect(h.emitted[1]).toEqual({
      event: 'nt/group-call',
      payload: {
        groupCode: 666666,
        operatorUin: 0,
        operatorUid: '',
        callType: 'video',
        action: 'end',
        roomId: '9876543210',
        onlineCount: 0,
        memberUins: [],
      },
    })
  })

  it('decodes 0x210/329 group call invites and skips C2C invites', async () => {
    const h = makeHarness()

    // Group voice invite (videoMsgType=1)
    h.push(wrapMsgPush(528, 329, Notify.GroupCallInvite.encode({
      fromUin: 10001n,
      roomId: 12345,
      relationType: 1,
      relationId: 595858270n,
      videoMsgType: 1,
    })))
    // Group video invite (videoMsgType=2)
    h.push(wrapMsgPush(528, 329, Notify.GroupCallInvite.encode({
      fromUin: 10002n,
      roomId: 54321,
      relationType: 1,
      relationId: 595858270n,
      videoMsgType: 2,
    })))
    // Group invite with videoMsgType=0 -> unknown
    h.push(wrapMsgPush(528, 329, Notify.GroupCallInvite.encode({
      fromUin: 10003n,
      relationId: 595858270n,
      videoMsgType: 0,
    })))
    // C2C invite (relationType=3) -> ignored
    h.push(wrapMsgPush(528, 329, Notify.GroupCallInvite.encode({
      fromUin: 10004n,
      roomId: 999,
      relationType: 3,
      relationId: 10004n,
      videoMsgType: 1,
    })))

    await vi.waitFor(() => expect(h.emitted).toHaveLength(3))
    expect(h.emitted[0]).toEqual({
      event: 'nt/group-call',
      payload: {
        groupCode: 595858270,
        operatorUin: 10001,
        operatorUid: 'u_10001',
        callType: 'voice',
        action: 'invite',
        roomId: '12345',
      },
    })
    expect(h.emitted[1]).toEqual({
      event: 'nt/group-call',
      payload: {
        groupCode: 595858270,
        operatorUin: 10002,
        operatorUid: 'u_10002',
        callType: 'video',
        action: 'invite',
        roomId: '54321',
      },
    })
    expect(h.emitted[2]).toEqual({
      event: 'nt/group-call',
      payload: {
        groupCode: 595858270,
        operatorUin: 10003,
        operatorUid: 'u_10003',
        callType: 'unknown',
        action: 'invite',
      },
    })
  })

  it('decodes 0x210/278 group call invite member updates and skips failed UID lookups', async () => {
    const h = makeHarness({
      ntUserApi: {
        getUidByUin: vi.fn(async (uin: number) => `u_${uin}`),
        getUinByUid: vi.fn(async (uid: string) => {
          if (uid === 'u_bad') throw new Error('lookup failed')
          return Number(uid.replace(/^u_/, ''))
        }),
      },
    })

    h.push(wrapMsgPush(528, 278, Notify.GroupCallMemberUpdate.encode({
      join: [{ uid: 'u_10001' }, { uid: 'u_bad' }],
      quit: [{ uid: 'u_10002' }],
      groupId: 595858270n,
      roomId: 777888n,
      eventType: 1,
    })))
    h.push(wrapMsgPush(528, 278, Notify.GroupCallMemberUpdate.encode({
      join: [],
      quit: [{ uid: 'u_10001' }],
      groupId: 595858270n,
      roomId: 777888n,
      eventType: 3,
    })))
    h.push(wrapMsgPush(528, 278, Notify.GroupCallMemberUpdate.encode({
      join: [{ uid: 'u_10003' }],
      quit: [],
      groupId: 595858270n,
      eventType: 2,
    })))

    await vi.waitFor(() => expect(h.emitted).toHaveLength(3))
    expect(h.emitted[0]).toEqual({
      event: 'nt/group-call',
      payload: {
        groupCode: 595858270,
        operatorUin: 0,
        operatorUid: '',
        callType: 'unknown',
        action: 'invite',
        roomId: '777888',
        memberUins: [10001, 10002],
      },
    })
    expect(h.emitted[1]).toEqual({
      event: 'nt/group-call',
      payload: {
        groupCode: 595858270,
        operatorUin: 0,
        operatorUid: '',
        callType: 'unknown',
        action: 'end',
        roomId: '777888',
        memberUins: [10001],
      },
    })
    expect(h.emitted[2]).toEqual({
      event: 'nt/group-call',
      payload: {
        groupCode: 595858270,
        operatorUin: 0,
        operatorUid: '',
        callType: 'unknown',
        action: 'member_change',
        memberUins: [10003],
      },
    })
  })
})

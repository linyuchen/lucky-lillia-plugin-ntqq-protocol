import { describe, expect, it, vi } from 'vitest'
import { Context } from 'cordis'
import { Oidb } from '../../src/ntqqapi/proto'
import { NTGroupApi } from '../../src/ntqqapi/api/group'

describe('group add request blacklist (#643)', () => {
  it('encodes field 5 (setBlacklist) in Oidb.HandleGroupRequestReq only when enabled', () => {
    const withBlacklist = Oidb.HandleGroupRequestReq.encode({
      operation: 2,
      body: {
        sequence: 123456789n,
        eventType: 1,
        groupCode: 346727313,
        message: 'spam',
        setBlacklist: true,
      },
    })
    const decodedWith = Oidb.HandleGroupRequestReq.decode(withBlacklist)
    expect(decodedWith.operation).toBe(2)
    expect(decodedWith.body.sequence).toBe(123456789n)
    expect(decodedWith.body.groupCode).toBe(346727313)
    expect(decodedWith.body.message).toBe('spam')
    expect(decodedWith.body.setBlacklist).toBe(true)

    const withoutBlacklist = Oidb.HandleGroupRequestReq.encode({
      operation: 2,
      body: {
        sequence: 123456789n,
        eventType: 1,
        groupCode: 346727313,
        message: 'no',
      },
    })
    const decodedWithout = Oidb.HandleGroupRequestReq.decode(withoutBlacklist)
    expect(decodedWithout.body.setBlacklist).toBeUndefined()
  })

  it('passes setBlacklist=true only when rejecting with block=true', async () => {
    const handleGroupRequest = vi.fn(async () => ({ errorCode: 0, errorMsg: '' }))
    const ctx = new Context()
    ctx.provide('qqProtocol' as never, {
      selfInfo: { uin: '10001', uid: 'u_self', nick: 'Bot', online: true },
      handleGroupRequest,
    } as never)
    ctx.provide('ntUserApi' as never, {} as never)
    ctx.provide('store' as never, {} as never)
    await ctx.use(NTGroupApi)
    try {
      await ctx.ntGroupApi.setGroupRequest(false, 346727313, 999, 1, false, 'bad', true)
      expect(handleGroupRequest).toHaveBeenLastCalledWith(999n, 1, 346727313, 2, 'bad', false, true)

      await ctx.ntGroupApi.setGroupRequest(true, 346727313, 1000, 1, false, 'bad', false)
      expect(handleGroupRequest).toHaveBeenLastCalledWith(1000n, 1, 346727313, 2, 'bad', true, false)

      // Approving never sets blacklist even if rejectAddRequest is passed as true
      await ctx.ntGroupApi.setGroupRequest(false, 346727313, 1001, 1, true, '', true)
      expect(handleGroupRequest).toHaveBeenLastCalledWith(1001n, 1, 346727313, 1, '', false, false)
    } finally {
      await ctx.fiber.dispose()
    }
  })
})

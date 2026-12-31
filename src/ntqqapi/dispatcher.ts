import type { Context } from 'cordis'
import { getLogger } from '../support/logger'
import { Msg, Notify } from './proto'
import {
  ChatType,
  ElementType,
  RawMessage,
  GroupNotificationType,
  RequestState,
  GroupMemberRole,
  MessageStyle,
  type GroupCallAction,
  type GroupCallMediaType,
} from './types'
import { parseElements } from './helper/messageParsing'
import { InferProtoModel } from '@saltify/typeproto'
import { unzipSync } from 'node:zlib'
import type { OfflineSync } from './offlineSync'

const logger = getLogger('dispatcher')

const MSG_PUSH_CMD = 'trpc.msg.olpush.OlPushService.MsgPush'
const KICK_CMD = 'trpc.qq_new_tech.status_svc.StatusService.KickNT'
const INFO_SYNC_PUSH_CMD = 'trpc.msg.register_proxy.RegisterProxy.InfoSyncPush'
const PUSH_PARAMS_CMD = 'trpc.msg.register_proxy.RegisterProxy.PushParams'
const CONFIG_PUSH_CMD = 'ConfigPushSvc.PushReq'

const enum MsgType {
  GroupMessage = 82,
  PrivateMessage = 166,
  PrivateBotMessage = 167,
  TempMessage = 141,
  PrivateRecord = 208,
  PrivateFile = 529,
  GroupMemberIncrease = 33,
  GroupMemberDecrease = 34,
  GroupAdminChange = 44,
  GroupJoinRequest = 84,
  GroupJoined = 85,
  GroupInvitation = 87,
  GroupInvitedJoinRequest = 525,
  Event0x210 = 528,
  Event0x2DC = 732,
}

const enum Event0x210Sub {
  FriendRequest = 35,
  GroupAppUnread = 38,
  FriendRelatedOrPinChanged = 39,
  PttTransResult = 61,
  FriendRecall = 138,
  FriendSelfRecall = 139,
  FriendAdded = 179,
  GroupRemoved = 212,
  GroupCallMemberUpdate = 278,
  FriendGrayTip = 290,
  GroupCallInvite = 329,
}

const GROUP_VOICE_APP_ID = 1104651886n
const GROUP_VIDEO_APP_ID = 23n
const MAX_TRACKED_CALL_GROUPS = 4096

const enum Event0x2DCSub {
  GroupMute = 12,
  GeneralEvent = 16,
  GroupRecall = 17,
  GroupGrayTip = 20,
  GroupEssenceChange = 21,
}

interface GroupCallState {
  onlineCount: number
  membersKey: string
}

export function registerDispatcher(ctx: Context, offlineSync?: OfflineSync) {
  const callStates = new Map<string, GroupCallState>()
  const callEmitChains = new Map<string, Promise<void>>()

  ctx.on('qq/raw', ({ cmd, payload }) => {
    logger.debug(`cmd=${cmd} bodyLen=${payload.length} bodyHex=%h`, payload)
    try {
      switch (cmd) {
        case MSG_PUSH_CMD:
          handleMsgPush(ctx, payload, offlineSync, callStates, callEmitChains)
          break
        case KICK_CMD:
          handleKickNT(ctx, payload)
          break
        case INFO_SYNC_PUSH_CMD:
          offlineSync?.handleInfoSyncPush(payload)
          break
        case PUSH_PARAMS_CMD:
          // 多端在线参数推送，业务上不需要处理
          break
        case CONFIG_PUSH_CMD:
          // 服务端配置推送（rkey/highway 配置等），目前不需要主动处理
          break
      }
    } catch (e) {
      ctx.logger.warn('dispatch error:', e)
    }
  })
}

function handleMsgPush(
  ctx: Context,
  payload: Buffer,
  offlineSync?: OfflineSync,
  callStates?: Map<string, GroupCallState>,
  callEmitChains?: Map<string, Promise<void>>,
) {
  const pushMsg = Msg.PushMsg.decode(payload)
  const msg = Msg.Message.decode(pushMsg.message)
  logger.debug(`MsgPush msgType=${msg?.contentHead.msgType} subType=${msg?.contentHead.subType} fromUid=${msg?.routingHead?.fromUid ?? '?'} fromUin=${msg?.routingHead?.fromUin ?? '?'} groupCode=${msg?.routingHead?.group?.groupCode ?? '?'}`)
  if (!msg) return

  const msgType = msg.contentHead.msgType
  const subType = msg.contentHead.subType

  switch (msgType) {
    case MsgType.GroupMessage:
    case MsgType.PrivateMessage:
    case MsgType.PrivateBotMessage:
    case MsgType.TempMessage:
    case MsgType.PrivateRecord:
    case MsgType.PrivateFile:
      handleChatMessage(ctx, msg, msgType, pushMsg.message, offlineSync)
      break

    case MsgType.GroupMemberIncrease:
      handleGroupMemberIncrease(ctx, msg)
      break

    case MsgType.GroupMemberDecrease:
      handleGroupMemberDecrease(ctx, msg)
      break

    case MsgType.GroupAdminChange:
      handleGroupAdminChange(ctx, msg)
      break

    case MsgType.Event0x210:
      handle0x210(ctx, msg, subType, callStates, callEmitChains)
      break

    case MsgType.Event0x2DC:
      handle0x2DC(ctx, msg, subType)
      break

    case MsgType.GroupJoinRequest:
      handleGroupJoinRequest(ctx, msg)
      break

    case MsgType.GroupInvitation:
    case MsgType.GroupInvitedJoinRequest:
      handleGroupInvitation(ctx, msg, msgType)
      break

    case MsgType.GroupJoined:
      handleGroupJoined(ctx, msg)
      break
  }
}

async function handleGroupAdminChange(ctx: Context, msg: InferProtoModel<typeof Msg.Message>) {
  try {
    const content = msg.body?.msgContent
    if (!content) return
    const decoded = Notify.GroupAdminChange.decode(content)
    if (decoded.opType === 255) {
      const change = decoded.body?.changeOwner
      if (!change?.oldOwnerUid || !change?.newOwnerUid) return
      const [oldOwnerUin, newOwnerUin] = await Promise.all([
        ctx.ntUserApi.getUinByUid(change.oldOwnerUid),
        ctx.ntUserApi.getUinByUid(change.newOwnerUid),
      ])
      ctx.parallel('nt/group-owner-changed', {
        groupCode: decoded.groupCode,
        oldOwnerUin,
        oldOwnerUid: change.oldOwnerUid,
        newOwnerUin,
        newOwnerUid: change.newOwnerUid,
      })
      return
    }
    if (decoded.opType !== 0 && decoded.opType !== 1) return
    const isSet = decoded.opType === 1
    const adminUid = isSet ? decoded.body?.extraEnable?.adminUid : decoded.body?.extraDisable?.adminUid
    if (!adminUid) return
    const group = await ctx.ntGroupApi.getGroup(decoded.groupCode, false)
    ctx.parallel('nt/group-admin-changed', {
      groupCode: decoded.groupCode,
      targetUin: await ctx.ntUserApi.getUinByUid(adminUid),
      targetUid: adminUid,
      operatorUin: await ctx.ntUserApi.getUinByUid(group.ownerUid),
      operatorUid: group.ownerUid,
      isSet,
    })
  } catch (e) {
    ctx.logger.warn('GroupAdminChange parse error:', (e as Error).message)
  }
}

function extractDecreaseOperatorUid(raw?: Buffer): string | undefined {
  if (!raw || raw.length === 0) return undefined
  const asText = raw.toString('utf8')
  if (/^u_[A-Za-z0-9_-]{8,}$/.test(asText)) return asText
  try {
    const nested = Notify.GroupMemberDecreaseOperator.decode(raw)
    const uid = nested.body?.uid
    if (uid && /^u_[A-Za-z0-9_-]{8,}$/.test(uid)) return uid
  } catch {
    // Fall through to flat field-1 check
  }
  const flatMatch = raw.toString('latin1').match(/(u_[A-Za-z0-9_-]{8,})/)
  return flatMatch?.[1]
}

async function resolveGroupMemberUin(ctx: Context, groupCode: number, uid: string): Promise<number> {
  if (!uid) return 0
  const uin = await ctx.ntUserApi.getUinByUid(uid).catch(() => 0)
  if (uin > 0) return uin
  const cached = await ctx.ntGroupApi?.getGroupMemberByUid(groupCode, uid, false).catch(() => undefined)
  return cached?.uin ?? 0
}

async function handleGroupMemberDecrease(ctx: Context, msg: InferProtoModel<typeof Msg.Message>) {
  const content = msg.body?.msgContent
  if (!content) return
  const decoded = Notify.GroupMemberChange.decode(content)
  if (!decoded.groupCode) return

  const adminUid = extractDecreaseOperatorUid(decoded.adminUid)
  const resolvedAdminUin = adminUid ? await resolveGroupMemberUin(ctx, decoded.groupCode, adminUid) : 0
  const adminUin = resolvedAdminUin > 0 ? resolvedAdminUin : undefined

  if (decoded.type === 129) {
    ctx.parallel('nt/group-disband', {
      groupCode: decoded.groupCode,
      operatorUin: adminUin!,
      operatorUid: adminUid!
    })
    return
  }

  // 3 = self kicked, 130 = member voluntarily left, 131 = member kicked
  if (decoded.type !== 3 && decoded.type !== 130 && decoded.type !== 131) {
    logger.debug(`GroupMemberDecrease ignored unknown type=${decoded.type} group=${decoded.groupCode}`)
    return
  }

  const memberUid = decoded.memberUid || (decoded.type === 3 ? ctx.qqProtocol.selfInfo.uid : '')
  if (!memberUid) {
    logger.debug(`GroupMemberDecrease missing memberUid type=${decoded.type} group=${decoded.groupCode}`)
    return
  }

  const memberUin = await resolveGroupMemberUin(ctx, decoded.groupCode, memberUid)
  if (!memberUin) {
    logger.warn(`GroupMemberDecrease unresolved memberUin type=${decoded.type} group=${decoded.groupCode} uid=${memberUid}`)
    return
  }

  ctx.parallel('nt/group-member-removed', {
    groupCode: decoded.groupCode,
    memberUin,
    memberUid,
    operatorUin: adminUin,
    operatorUid: adminUid
  })
}

async function handleGroupMemberIncrease(ctx: Context, msg: InferProtoModel<typeof Msg.Message>) {
  const content = msg.body?.msgContent
  if (!content) return
  const decoded = Notify.GroupMemberChange.decode(content)
  const adminUid = decoded.adminUid ? decoded.adminUid.toString('utf8') : ''
  if (decoded.memberUid === ctx.qqProtocol.selfInfo.uid && decoded.type === 131) {
    ctx.parallel('nt/group-added', {
      groupCode: decoded.groupCode
    })
  }
  if (decoded.type === 130) {
    ctx.parallel('nt/group-member-added', {
      groupCode: decoded.groupCode,
      memberUin: await ctx.ntUserApi.getUinByUid(decoded.memberUid),
      memberUid: decoded.memberUid,
      operatorUin: adminUid ? await ctx.ntUserApi.getUinByUid(adminUid) : 0,
      operatorUid: adminUid
    })
  } else if (decoded.type === 131) {
    ctx.parallel('nt/group-member-added', {
      groupCode: decoded.groupCode,
      memberUin: await ctx.ntUserApi.getUinByUid(decoded.memberUid),
      memberUid: decoded.memberUid,
      invitorUin: adminUid ? await ctx.ntUserApi.getUinByUid(adminUid) : 0,
      invitorUid: adminUid
    })
  }
}

function handleGroupJoined(ctx: Context, msg: InferProtoModel<typeof Msg.Message>) {
  const content = msg.body?.msgContent
  if (!content) return
  const decoded = Notify.GroupJoined.decode(content)
  ctx.parallel('nt/group-added', {
    groupCode: decoded.groupCode
  })
}

function handleKickNT(ctx: Context, payload: Buffer) {
  const decoded = Msg.KickNTPush.decode(payload)
  ctx.qqProtocol.selfInfo.online = false
  ctx.logger.warn(`[Kick] code=${decoded.code} title="${decoded.tipsTitle}" desc="${decoded.tipsDesc}"`)
  ctx.parallel('nt/kicked-offline', {
    tipsDesc: decoded.tipsDesc,
    tipsTitle: decoded.tipsTitle,
    kickedType: decoded.code
  })
}

function handle0x210(
  ctx: Context,
  msg: InferProtoModel<typeof Msg.Message>,
  subType: number,
  callStates?: Map<string, GroupCallState>,
  callEmitChains?: Map<string, Promise<void>>,
) {
  const content = msg.body?.msgContent
  if (!content) return

  switch (subType) {
    case Event0x210Sub.FriendRequest:
      handleFriendRequest(ctx, msg, content)
      break

    case Event0x210Sub.GroupAppUnread:
      handleGroupAppUnread(ctx, content, callStates ?? new Map(), callEmitChains ?? new Map())
      break

    case Event0x210Sub.FriendRecall:
    case Event0x210Sub.FriendSelfRecall:
      handleFriendRecall(ctx, content)
      break

    case Event0x210Sub.FriendRelatedOrPinChanged:
      handleFriendRelatedOrPin(ctx, msg, content)
      break

    case Event0x210Sub.FriendGrayTip:
      handleFriendGrayTip(ctx, msg, content)
      break

    case Event0x210Sub.PttTransResult:
      handlePttTransResult(ctx, content)
      break

    case Event0x210Sub.GroupRemoved:
      handleGroupRemoved(ctx, content)
      break

    case Event0x210Sub.GroupCallMemberUpdate:
      handleGroupCallMemberUpdate(ctx, content)
      break

    case Event0x210Sub.FriendAdded:
      handleFriendAdded(ctx, msg, content)
      break

    case Event0x210Sub.GroupCallInvite:
      handleGroupCallInvite(ctx, content)
      break
  }
}

interface ParsedGroupVoiceTlv {
  groupId?: number
  onlineCount?: number
  expireTimestamp?: number
  memberUins?: number[]
}

/** Big-Endian TLV format parsed by AVSDK ParseTlvExtBuffer2: [u16 count][u16 tag, u16 len, value]... */
function parseGroupVoiceTlv(buf: Buffer): ParsedGroupVoiceTlv {
  const result: ParsedGroupVoiceTlv = {}
  if (buf.length < 2) return result
  const count = buf.readUInt16BE(0)
  let offset = 2
  for (let i = 0; i < count; i++) {
    if (offset + 4 > buf.length) break
    const tag = buf.readUInt16BE(offset)
    const len = buf.readUInt16BE(offset + 2)
    offset += 4
    if (offset + len > buf.length) break
    if (tag === 1 && len >= 4) {
      result.groupId = buf.readUInt32BE(offset)
    } else if (tag === 2 && len >= 4) {
      result.onlineCount = buf.readUInt32BE(offset)
    } else if (tag === 3 && len >= 4) {
      result.expireTimestamp = buf.readUInt32BE(offset)
    } else if (tag === 4) {
      const entries = Math.floor(len / 8)
      const uins: number[] = []
      for (let j = 0; j < entries; j++) {
        const uin = Number(buf.readBigUInt64BE(offset + j * 8))
        if (uin > 0) uins.push(uin)
      }
      result.memberUins = uins
    }
    offset += len
  }
  return result
}

function nextGroupCallAction(
  callStates: Map<string, GroupCallState>,
  key: string,
  onlineCount: number,
  memberUins: number[],
): GroupCallAction | null {
  const membersKey = [...new Set(memberUins)].sort((a, b) => a - b).join(',')
  const prev = callStates.get(key)
  // Ignore server heartbeat/retransmit pushes when neither count nor member set changed
  if (prev && prev.onlineCount === onlineCount && prev.membersKey === membersKey) {
    return null
  }
  if (!prev && callStates.size >= MAX_TRACKED_CALL_GROUPS) {
    const oldest = callStates.keys().next().value
    if (oldest !== undefined) callStates.delete(oldest)
  }
  callStates.set(key, { onlineCount, membersKey })
  if (onlineCount === 0) {
    return 'end'
  }
  return !prev || prev.onlineCount === 0 ? 'start' : 'member_change'
}

function enqueueGroupCallEmit(
  callEmitChains: Map<string, Promise<void>>,
  key: string,
  task: () => Promise<void>,
) {
  // Preserve arrival order (e.g. rapid start -> end bursts) while resolving operatorUid asynchronously
  const prev = callEmitChains.get(key) ?? Promise.resolve()
  const next = prev.then(task)
  callEmitChains.set(key, next)
  void next.finally(() => {
    if (callEmitChains.get(key) === next) {
      callEmitChains.delete(key)
    }
  })
}

function handleGroupAppUnread(
  ctx: Context,
  content: Buffer,
  callStates: Map<string, GroupCallState>,
  callEmitChains: Map<string, Promise<void>>,
) {
  try {
    const decoded = Notify.GroupAppUnread.decode(content)
    for (const item of decoded.updates ?? []) {
      const appId = item.appIdWrap?.appId
      if (appId !== GROUP_VOICE_APP_ID && appId !== GROUP_VIDEO_APP_ID) continue

      const notify = item.appTipNotify
      const appContent = notify?.appNotifyContent
      const contentMembers = (appContent?.members ?? [])
        .map(m => Number(m.uin))
        .filter(uin => uin > 0)

      if (appId === GROUP_VOICE_APP_ID) {
        const tlv = notify?.extBuffer ? parseGroupVoiceTlv(notify.extBuffer) : {}
        const groupCode = Number(item.groupCode) || tlv.groupId || 0
        if (!groupCode) continue

        const memberUins = tlv.memberUins && tlv.memberUins.length > 0 ? tlv.memberUins : contentMembers
        const onlineCount = appContent?.onlineCount ?? tlv.onlineCount ?? memberUins.length
        const key = `${groupCode}:voice`
        const action = nextGroupCallAction(callStates, key, onlineCount, memberUins)
        if (!action) continue
        const operatorUin = action === 'start' && memberUins.length > 0 ? memberUins[0] : 0

        enqueueGroupCallEmit(callEmitChains, key, async () => {
          const operatorUid = operatorUin
            ? await ctx.ntUserApi.getUidByUin(operatorUin, groupCode).catch(() => '')
            : ''
          ctx.parallel('nt/group-call', {
            groupCode,
            operatorUin,
            operatorUid,
            callType: 'voice',
            action,
            onlineCount,
            memberUins,
          })
        })
      } else {
        const groupCode = Number(item.groupCode)
        if (!groupCode) continue

        let roomId: string | undefined
        if (notify?.extBuffer && notify.extBuffer.length > 0) {
          try {
            const ext = Notify.GroupVideoRoomExt.decode(notify.extBuffer)
            if (ext.roomId && ext.roomId !== 0n) {
              roomId = ext.roomId.toString()
            }
          } catch {
            // extBuffer can be empty or non-room metadata on some video updates
          }
        }
        const memberUins = contentMembers
        const onlineCount = appContent?.onlineCount ?? 0
        const key = `${groupCode}:video`
        const action = nextGroupCallAction(callStates, key, onlineCount, memberUins)
        if (!action) continue
        const operatorUin = action === 'start' && memberUins.length > 0 ? memberUins[0] : 0

        enqueueGroupCallEmit(callEmitChains, key, async () => {
          const operatorUid = operatorUin
            ? await ctx.ntUserApi.getUidByUin(operatorUin, groupCode).catch(() => '')
            : ''
          ctx.parallel('nt/group-call', {
            groupCode,
            operatorUin,
            operatorUid,
            callType: 'video',
            action,
            ...(roomId ? { roomId } : {}),
            onlineCount,
            memberUins,
          })
        })
      }
    }
  } catch (e) {
    ctx.logger.warn('GroupAppUnread parse error:', (e as Error).message)
  }
}

async function handleGroupCallInvite(ctx: Context, content: Buffer) {
  try {
    const decoded = Notify.GroupCallInvite.decode(content)
    const groupCode = Number(decoded.relationId ?? 0n)
    // relationType: 1 = group, 3 = C2C; only emit group call invites
    if (!groupCode || decoded.relationType === 3) return

    // videoMsgType: 2 = video, 0/omitted = unknown, other non-zero (e.g. 1) = voice
    const callType: GroupCallMediaType = decoded.videoMsgType === 2
      ? 'video'
      : !decoded.videoMsgType
        ? 'unknown'
        : 'voice'
    const operatorUin = Number(decoded.fromUin ?? 0n)
    const operatorUid = operatorUin
      ? await ctx.ntUserApi.getUidByUin(operatorUin, groupCode).catch(() => '')
      : ''
    const roomId = decoded.roomId ? String(decoded.roomId) : undefined

    ctx.parallel('nt/group-call', {
      groupCode,
      operatorUin,
      operatorUid,
      callType,
      action: 'invite',
      ...(roomId ? { roomId } : {}),
    })
  } catch (e) {
    ctx.logger.warn('GroupCallInvite parse error:', (e as Error).message)
  }
}

async function handleGroupCallMemberUpdate(ctx: Context, content: Buffer) {
  try {
    const decoded = Notify.GroupCallMemberUpdate.decode(content)
    const groupCode = Number(decoded.groupId ?? 0n)
    if (!groupCode) return

    const action: GroupCallAction = decoded.eventType === 1
      ? 'invite'
      : decoded.eventType === 3
        ? 'end'
        : 'member_change'
    const roomId = decoded.roomId && decoded.roomId !== 0n ? decoded.roomId.toString() : undefined

    const uids = [
      ...(decoded.join ?? []).map(m => m.uid),
      ...(decoded.quit ?? []).map(m => m.uid),
    ].filter(Boolean)
    const resolved = await Promise.all(uids.map(async (uid) => {
      try {
        return await ctx.ntUserApi.getUinByUid(uid)
      } catch {
        return 0
      }
    }))
    const memberUins = [...new Set(resolved.filter(uin => uin > 0))]

    ctx.parallel('nt/group-call', {
      groupCode,
      operatorUin: 0,
      operatorUid: '',
      callType: 'unknown',
      action,
      ...(roomId ? { roomId } : {}),
      memberUins,
    })
  } catch (e) {
    ctx.logger.warn('GroupCallMemberUpdate parse error:', (e as Error).message)
  }
}

function handleFriendAdded(ctx: Context, msg: InferProtoModel<typeof Msg.Message>, content: Buffer) {
  const decoded = Notify.FriendAdded.decode(content)
  ctx.parallel('nt/friend-added', {
    uin: msg.routingHead.fromUin,
    uid: decoded.body.friendUid
  })
}

function handleGroupRemoved(ctx: Context, content: Buffer) {
  const decoded = Notify.GroupRemoved.decode(content)
  ctx.parallel('nt/group-removed', decoded)
}

async function handleFriendRelatedOrPin(ctx: Context, msg: InferProtoModel<typeof Msg.Message>, content: Buffer) {
  try {
    const decoded = Notify.FriendRelatedOrPinChange.decode(content)
    if (decoded.body.friendDeleted) {
      const { uid } = decoded.body.friendDeleted
      ctx.parallel('nt/friend-removed', {
        uin: await ctx.ntUserApi.getUinByUid(uid),
        uid
      })
    } else if (decoded.body.pinChanged) {
      const { body } = decoded.body.pinChanged
      ctx.parallel('nt/pin-changed', {
        chatType: body.groupCode ? ChatType.Group : ChatType.C2C,
        peerUin: body.groupCode ?? await ctx.ntUserApi.getUinByUid(body.uid),
        peerUid: body.groupCode ? body.groupCode.toString() : body.uid,
        isPinned: body.info.timestamp.length !== 0
      })
    } else if (decoded.body.profileLike) {
      const { msg } = decoded.body.profileLike
      ctx.parallel('nt/profile-like', {
        uin: msg.detail.uin,
        uid: await ctx.ntUserApi.getUidByUin(msg.detail.uin),
        nick: msg.detail.nickname,
        times: Number(msg.detail.txt?.match(/\d+/)?.[0] ?? 0)
      })
    }
  } catch (e) {
    ctx.logger.warn('FriendRelatedOrPin parse error:', (e as Error).message)
  }
}

function handleFriendGrayTip(ctx: Context, msg: InferProtoModel<typeof Msg.Message>, content: Buffer) {
  try {
    const decoded = Notify.GeneralGrayTip.decode(content)
    if (decoded.bizType === 12) {
      ctx.parallel('nt/friend-nudge', {
        uin: msg.routingHead.fromUin,
        uid: msg.routingHead.fromUid,
        isSelfSend: decoded.templParam.get('uin_str1') === ctx.qqProtocol.selfInfo.uin,
        isSelfReceive: decoded.templParam.get('uin_str2') === ctx.qqProtocol.selfInfo.uin,
        displayAction: decoded.templParam.get('action_str') || decoded.templParam.get('alt_str1') || '',
        displaySuffix: decoded.templParam.get('suffix_str') ?? '',
        displayActionImgUrl: decoded.templParam.get('action_img_url') ?? ''
      })
    }
  } catch (e) {
    ctx.logger.warn('FriendGrayTip parse error:', (e as Error).message)
  }
}

function handlePttTransResult(ctx: Context, content: Buffer) {
  try {
    const decoded = Msg.PttTransResultPush.decode(content)
    const body = decoded.body
    if (!body) return
    ctx.parallel('nt/ptt-trans-result', {
      msgId: body.msgUid.toString(),
      text: body.text,
    })
  } catch (e) {
    ctx.logger.warn('PttTransResult parse error:', (e as Error).message)
  }
}

function handleFriendRequest(ctx: Context, msg: InferProtoModel<typeof Msg.Message>, content: Buffer) {
  const decoded = Notify.FriendRequest.decode(content)
  if (!decoded.body) return
  ctx.parallel('nt/friend-request', {
    initiatorUin: msg.routingHead.fromUin,
    initiatorUid: decoded.body.fromUid,
    comment: decoded.body.message,
    via: decoded.body.via
  })
}

async function handleFriendRecall(ctx: Context, content: Buffer) {
  try {
    const decoded = Notify.FriendRecall.decode(content)
    const body = decoded.body
    if (!body) return

    const fromUid = body.fromUid
    const toUid = body.toUid
    const fromUin = await ctx.ntUserApi.getUinByUid(fromUid)
    const toUin = await ctx.ntUserApi.getUinByUid(toUid)
    // 自己撤回时 server 也会推同一条, fromUid 是自己, peer 就是 toUid
    const peerUid = fromUid === ctx.qqProtocol.selfInfo.uid ? toUid : fromUid
    const peerUin = fromUid === ctx.qqProtocol.selfInfo.uid ? toUin : fromUin

    ctx.parallel('nt/message-deleted', {
      chatType: await ctx.ntFriendApi.isFriend(peerUid) ? ChatType.C2C : ChatType.TempC2CFromGroup,
      peerUin,
      peerUid,
      msgId: body.msgUid.toString(),
      msgSeq: body.sequence,
      msgRandom: body.random,
      senderUin: fromUin,
      senderUid: fromUid,
      operatorUin: fromUin,
      operatorUid: fromUid,
      displaySuffix: body.tipInfo?.tip ?? ''
    })
  } catch (e) {
    ctx.logger.warn('Failed to parse FriendRecall:', (e as Error).message)
  }
}

// ---- MsgType 732 (Event0x2DC) - Group events ----

function handle0x2DC(ctx: Context, msg: InferProtoModel<typeof Msg.Message>, subType: number) {
  const content = msg.body?.msgContent
  if (!content) return

  switch (subType) {
    case Event0x2DCSub.GroupRecall:
      handleGroupRecall(ctx, content)
      break

    case Event0x2DCSub.GroupMute:
      handleGroupMute(ctx, content)
      break

    case Event0x2DCSub.GeneralEvent:
      // 16: contains nested NotifyMessageBody with subType=35 (reactions), 12 (group name change), etc.
      handleGroupGeneralEvent(ctx, content)
      break

    case Event0x2DCSub.GroupGrayTip:
      handleGroupGrayTip(ctx, msg, content)
      break

    case Event0x2DCSub.GroupEssenceChange:
      handleGroupEssenceChange(ctx, content)
      break
  }
}

async function handleGroupMute(ctx: Context, content: Buffer) {
  try {
    // subType=12 的 msgContent 直接是 GroupMute proto, 没有 16/20/21 那种 [4B groupUin + 1B + 2B len] 包头
    const decoded = Notify.GroupMute.decode(content)
    const { state } = decoded.info

    if (state.targetUid) {
      ctx.parallel('nt/group-mute', {
        groupCode: decoded.groupCode,
        memberUin: await ctx.ntUserApi.getUinByUid(state.targetUid),
        memberUid: state.targetUid,
        operatorUin: await ctx.ntUserApi.getUinByUid(decoded.operatorUid),
        operatorUid: decoded.operatorUid,
        duration: state.duration
      })
    } else {
      ctx.parallel('nt/group-whole-mute', {
        groupCode: decoded.groupCode,
        operatorUin: await ctx.ntUserApi.getUinByUid(decoded.operatorUid),
        operatorUid: decoded.operatorUid,
        isMute: state.duration !== 0
      })
    }
  } catch (e) {
    ctx.logger.warn('GroupMute parse error:', (e as Error).message)
  }
}

async function handleGroupGeneralEvent(ctx: Context, content: Buffer) {
  try {
    if (content.length < 7) return
    // 实测 reaction 推送 (subType=16+field13=35) 有 TLV 头。
    const groupUinFromTLV = content.readUInt32BE(0)
    const inner = unwrap0x2DCContent(content)
    const notifyBody = Notify.NotifyMessageBody.decode(inner)
    const groupCode = notifyBody.groupCode || groupUinFromTLV
    // 0x2DC subType=16 通过 field13 区分子事件：
    //   6 = GroupMemberSpecialTitle, 12 = GroupNameChange, 23 = GroupTodo, 35 = GroupReaction
    const field13 = notifyBody.subType ?? 0
    if (field13 === 35) {
      const { data } = notifyBody.reaction!.data
      ctx.parallel('nt/group-message-reaction', {
        groupCode,
        operatorUin: await ctx.ntUserApi.getUinByUid(data.data.operatorUid),
        operatorUid: data.data.operatorUid,
        msgSeq: data.target.sequence,
        faceId: data.data.code,
        count: data.data.count,
        type: data.data.reactionType,
        isAdd: data.data.actionType === 1
      })
    } else if (field13 === 6) {
      // 群成员获得头衔（GroupMemberSpecialTitle）。eventParam (field 5) 是一个 proto，
      // 内部 field 2 是带 JSON 模板的灰条文字，形如：
      //   恭喜<{"cmd":5,"data":"<uin>","text":"<nick>"}>获得群主授予的<{"cmd":1,"text":"<title>",...}>头衔
      const eventParam = notifyBody.eventParam
      if (!eventParam) return
      const decoded = Notify.GroupMemberSpecialTitleChange.decode(eventParam)
      // cmd=5 是用户引用，data 是 uin；cmd=1 是带链接的文本，text 是真正的头衔
      const titleMatch = decoded.tipText.match(/\{"cmd":1,[^}]*?"text":"([^"]+)"/)
      const title = titleMatch?.[1] ?? ''
      ctx.parallel('nt/group-member-special-title-changed', {
        groupCode,
        uin: decoded.memberUin,
        uid: await ctx.ntUserApi.getUidByUin(decoded.memberUin, groupCode),
        newSpecialTitle: title
      })
    } else if (field13 === 12) {
      // GroupNameChange：eventParam 是 GroupNameChangeBody（field 1=1, field 2=新群名）。
      // operatorUid 在 NotifyMessageBody.field 21 (notifyBody.operatorUid)。
      const eventParam = notifyBody.eventParam
      if (!eventParam || !notifyBody.operatorUid) return
      const body = Notify.GroupNameChangeBody.decode(eventParam)
      ctx.parallel('nt/group-name-changed', {
        groupCode,
        newGroupName: body.newName,
        operatorUin: await ctx.ntUserApi.getUinByUid(notifyBody.operatorUid),
        operatorUid: notifyBody.operatorUid
      })
    }
  } catch (e) {
    ctx.logger.warn('GroupGeneralEvent parse error:', (e as Error).message)
  }
}

async function handleGroupGrayTip(ctx: Context, msg: InferProtoModel<typeof Msg.Message>, content: Buffer) {
  try {
    if (content.length < 7) return
    const groupUinFromTLV = content.readUInt32BE(0)
    const inner = unwrap0x2DCContent(content)
    if (!inner) return
    const notifyBody = Notify.NotifyMessageBody.decode(inner)
    const grayTip = notifyBody.generalGrayTip
    if (!grayTip) return
    const groupCode = notifyBody.groupCode || groupUinFromTLV
    if (grayTip.bizType === 12) {
      const uin1 = +grayTip.templParam.get('uin_str1')!
      const uin2 = +grayTip.templParam.get('uin_str2')!
      ctx.parallel('nt/group-nudge', {
        groupCode,
        senderUin: uin1,
        senderUid: await ctx.ntUserApi.getUidByUin(uin1, groupCode),
        receiverUin: uin2,
        receiverUid: await ctx.ntUserApi.getUidByUin(uin2, groupCode),
        displayAction: grayTip.templParam.get('action_str') || grayTip.templParam.get('alt_str1') || '',
        displaySuffix: grayTip.templParam.get('suffix_str') ?? '',
        displayActionImgUrl: grayTip.templParam.get('action_img_url') ?? ''
      })
    }
  } catch (e) {
    ctx.logger.warn('GroupGrayTip parse error:', (e as Error).message)
  }
}

async function handleGroupEssenceChange(ctx: Context, content: Buffer) {
  try {
    if (content.length < 7) return
    const groupUin = content.readUInt32BE(0)
    const inner = unwrap0x2DCContent(content)
    if (!inner) return
    // 0x2DC 内层是 NotifyMessageBody 结构，groupUin 在 field 4，typed event 在 field 33
    const notifyBody = Notify.NotifyMessageBody.decode(inner)
    const groupCode = notifyBody.groupCode || groupUin
    const info = notifyBody.essenceMessage!
    ctx.parallel('nt/group-essence-message-changed', {
      groupCode,
      msgId: String((0x01000000n << 32n) | BigInt(info.random)),
      msgSeq: info.msgSequence,
      msgRandom: info.random,
      senderUin: info.memberUin,
      senderUid: await ctx.ntUserApi.getUidByUin(info.memberUin, groupCode),
      operatorUin: info.operatorUin,
      operatorUid: await ctx.ntUserApi.getUidByUin(info.operatorUin, groupCode),
      isSet: info.setFlag === 1
    })
  } catch (e) {
    ctx.logger.warn('GroupEssenceChange parse error:', (e as Error).message)
  }
}

function unwrap0x2DCContent(content: Buffer) {
  // 0x2DC content: [4 bytes BE: groupUin][1 byte: ?][2 bytes BE: length][NotifyMessageBody bytes]
  const length = content.readUInt16BE(5)
  return content.subarray(7, 7 + length)
}

/** subType 17. NotifyMessageBody.field11 = GroupRecall, RecallMessages 在它的 field 3 */
async function handleGroupRecall(ctx: Context, content: Buffer) {
  try {
    if (content.length < 7) return
    const groupCode = content.readUInt32BE(0)
    const length = content.readUInt16BE(5)
    const bodyBytes = content.subarray(7, 7 + length)

    const notifyBody = Notify.NotifyMessageBody.decode(bodyBytes)
    const recall = notifyBody.recall
    if (!recall || !recall.recallMessages || recall.recallMessages.length === 0) return

    const operatorUid = recall.operatorUid || notifyBody.operatorUid || ''
    const operatorUin = await ctx.ntUserApi.getUinByUid(operatorUid)

    for (const rm of recall.recallMessages) {
      ctx.parallel('nt/message-deleted', {
        chatType: ChatType.Group,
        peerUin: groupCode,
        peerUid: groupCode.toString(),
        msgId: String((0x01000000n << 32n) | BigInt(rm.random)),
        msgSeq: rm.sequence,
        msgRandom: rm.random,
        senderUin: await ctx.ntUserApi.getUinByUid(rm.authorUid),
        senderUid: rm.authorUid,
        operatorUin,
        operatorUid,
        displaySuffix: recall.tipInfo?.tip ?? ''
      })
    }
  } catch (e) {
    ctx.logger.warn('Failed to parse GroupRecall:', (e as Error).message)
  }
}

// ---- Group join / invite ----

async function handleGroupJoinRequest(ctx: Context, msg: InferProtoModel<typeof Msg.Message>) {
  // MsgType 84: 入群申请通知
  try {
    if (!msg.body) return
    const decoded = Notify.GroupJoinRequest.decode(msg.body.msgContent)
    let notificationSeq, commit
    let isDoubt = false
    const res = await ctx.ntGroupApi.getGroupNotifications(false, 20)
    const notification = res.notifications
      .filter(e => e.type === GroupNotificationType.JoinRequest)
      .find(e => e.group.groupCode === decoded.groupCode
        && e.user1.uid === decoded.memberUid
        && e.requestState === RequestState.Unhandle
      )
    if (notification) {
      notificationSeq = notification.sequence
      commit = notification.comment
    } else {
      const res = await ctx.ntGroupApi.getGroupNotifications(true, 10)
      const notification = res.notifications
        .filter(e => e.type === GroupNotificationType.JoinRequest)
        .find(e => e.group.groupCode === decoded.groupCode
          && e.user1.uid === decoded.memberUid
          && e.requestState === RequestState.Unhandle
        )
      if (notification) {
        isDoubt = true
        notificationSeq = notification.sequence
        commit = notification.comment
      }
    }
    if (notificationSeq) {
      ctx.parallel('nt/group-join-request', {
        groupCode: decoded.groupCode,
        initiatorUin: await ctx.ntUserApi.getUinByUid(decoded.memberUid),
        initiatorUid: decoded.memberUid,
        notificationSeq,
        isDoubt,
        comment: commit ?? ''
      })
    }
  } catch (e) {
    ctx.logger.warn('Failed to parse GroupJoinRequest:', (e as Error).message)
  }
}

async function handleGroupInvitation(ctx: Context, msg: InferProtoModel<typeof Msg.Message>, msgType: number) {
  try {
    if (!msg.body) return
    const content = msg.body.msgContent
    if (msgType === MsgType.GroupInvitedJoinRequest) {
      const decoded = Notify.GroupInvitedJoinRequest.decode(content)
      const { inner } = decoded.info
      const res = await ctx.ntGroupApi.getGroupNotifications(false, 20)
      const notification = res.notifications
        .filter(e => e.type === GroupNotificationType.InvitedJoinRequest)
        .find(e => e.group.groupCode === inner.groupCode
          && e.user2!.uid === inner.invitorUid
          && e.user1.uid === inner.targetUid
          && e.requestState === RequestState.Unhandle
        )
      if (notification) {
        ctx.parallel('nt/group-invited-join-request', {
          groupCode: inner.groupCode,
          initiatorUin: await ctx.ntUserApi.getUinByUid(inner.invitorUid),
          initiatorUid: inner.invitorUid,
          targetUserUin: await ctx.ntUserApi.getUinByUid(inner.targetUid),
          targetUserUid: inner.targetUid,
          notificationSeq: notification.sequence
        })
      }
    } else {
      const decoded = Notify.GroupInvitation.decode(content)
      const res = await ctx.ntGroupApi.getGroupNotifications(false, 20)
      const notification = res.notifications
        .filter(e => e.type === GroupNotificationType.Invitation)
        .find(e => e.group.groupCode === decoded.groupCode
          && e.user2!.uid === decoded.invitorUid
          && e.requestState === RequestState.Unhandle
        )
      if (notification) {
        ctx.parallel('nt/group-invitation', {
          groupCode: decoded.groupCode,
          initiatorUin: await ctx.ntUserApi.getUinByUid(decoded.invitorUid),
          initiatorUid: decoded.invitorUid,
          invitationSeq: notification.sequence
        })
      }
    }
  } catch (e) {
    ctx.logger.warn('Failed to parse GroupInvitation:', (e as Error).message)
  }
}

export function recordChatMessageMeta(ctx: Context, msg: InferProtoModel<typeof Msg.Message>, msgType: number) {
  const routingHead = msg.routingHead
  if (!routingHead) return
  if (routingHead.fromUid && routingHead.fromUin) {
    ctx.store.addUix([{
      uid: routingHead.fromUid,
      uin: routingHead.fromUin
    }]).catch(e => ctx.logger.warn(e))
  }
  if (msgType === MsgType.TempMessage) {
    let peerUid
    if (routingHead.fromUid === ctx.qqProtocol.selfInfo.uid && routingHead.toUid) {
      peerUid = routingHead.toUid
    } else {
      peerUid = routingHead.fromUid
    }
    if (peerUid && routingHead.c2c?.fromTinyId) {
      ctx.store.addTempChatInfo({
        peerUid,
        groupCode: routingHead.c2c.fromTinyId
      }).catch(e => ctx.logger.warn(e))
    }
  }
}

function handleChatMessage(
  ctx: Context,
  msg: InferProtoModel<typeof Msg.Message>,
  msgType: number,
  payload: Buffer,
  offlineSync?: OfflineSync,
) {
  const routingHead = msg.routingHead
  recordChatMessageMeta(ctx, msg, msgType)
  if (msgType === MsgType.PrivateMessage) {
    if (msg.body?.richText.elems[0]?.lightApp) {
      const { data } = msg.body.richText.elems[0].lightApp
      const json = unzipSync(data.subarray(1)).toString()
      const regex = /(?=.*?"app"\s*:\s*"com\.tencent\.tuwen\.lua")(?=.*?"bizsrc"\s*:\s*"qun\.invite")[\s\S]*?"jumpUrl"\s*:\s*"([^"]*)"/
      const jumpUrlMatch = json.match(regex)
      if (jumpUrlMatch?.[1]) {
        const params = new URLSearchParams(jumpUrlMatch[1])
        const receiverUin = params.get('receiveruin')
        const senderUin = params.get('senderuin')
        const msgFromUin = msg.routingHead.fromUin.toString()
        if (receiverUin === ctx.qqProtocol.selfInfo.uin && senderUin === msgFromUin) {
          const groupCode = params.get('groupcode')!
          const seq = params.get('msgseq')!
          ctx.parallel('nt/group-invitation', {
            groupCode: +groupCode,
            initiatorUin: msg.routingHead.fromUin,
            initiatorUid: msg.routingHead.fromUid,
            invitationSeq: +seq
          })
        }
      }
    }
  } else if (msgType === MsgType.GroupMessage) {
    const peerUin = routingHead.group!.groupCode
    const senderUin = routingHead.fromUin
    const senderUid = routingHead.fromUid
    const sendMemberName = routingHead.group!.groupCardType === 1 ?
      routingHead.group!.groupCard : ''
    ctx.store.getGroupMemberCardName(peerUin, senderUin).then(oldCard => {
      if (oldCard === undefined) {
        ctx.store.setGroupMemberCardName(peerUin, senderUin, sendMemberName)
          .catch(e => ctx.logger.warn(e))
      } else {
        if (oldCard !== sendMemberName) {
          ctx.store.setGroupMemberCardName(peerUin, senderUin, sendMemberName)
            .catch(e => ctx.logger.warn(e))
          ctx.parallel('nt/group-member-card-name-changed', {
            groupCode: peerUin,
            uin: senderUin,
            uid: senderUid,
            oldCardName: oldCard,
            newCardName: sendMemberName
          })
        }
      }
    }).catch(e => ctx.logger.warn(e))
  }
  const rawMessage = convertToRawMessage(msg, payload.toString('hex'), ctx.qqProtocol.selfInfo.uid)
  if (!rawMessage) return
  if (offlineSync && !offlineSync.recordLiveMessage(rawMessage)) {
    logger.debug(`skip duplicated live MsgPush msgId=${rawMessage.msgId} seq=${rawMessage.msgSeq}`)
    return
  }
  {
    const elemSummary = rawMessage.elements.map(e => `type=${e.elementType}` + (e.fileElement ? ` file=${e.fileElement.fileName}` : '') + (e.textElement ? ` text="${e.textElement.content?.slice(0, 30)}"` : '')).join(', ')
    logger.debug(`convertedRawMsg msgId=${rawMessage.msgId} chatType=${rawMessage.chatType} peerUin=${rawMessage.peerUin} senderUin=${rawMessage.senderUin} elementsLen=${rawMessage.elements.length} [${elemSummary}]`)
  }
  const isSelfMsg = rawMessage.senderUin === +ctx.qqProtocol.selfInfo.uin
  if (isSelfMsg) {
    logger.debug(`emit nt/message-sent msgId=${rawMessage.msgId}`)
    ctx.parallel('nt/message-sent', { message: rawMessage })
    return
  }
  ctx.parallel('nt/message-created', { message: rawMessage })
}

/** OlPush 推送和拉历史共用 */
/** `selfUid`: the logged-in account's, whose own messages name the peer in `toUid`. */
export function convertToRawMessage(msg: InferProtoModel<typeof Msg.Message>, rawPb: string, selfUid: string): RawMessage | null {
  const routingHead = msg.routingHead
  const contentHead = msg.contentHead
  const body = msg.body
  const msgType = contentHead.msgType

  if (!routingHead || !contentHead) return null
  if (!routingHead.fromUin) return null // 已删除的消息没有它

  let chatType: ChatType
  let peerUin: number
  let peerUid: string
  let sendMemberName = ''
  let sendNickName = ''
  let peerName = ''
  let tempFromGroupCode = 0

  if (msgType === MsgType.GroupMessage) {
    chatType = ChatType.Group
    peerUin = routingHead.group!.groupCode
    peerUid = peerUin.toString()
    if (routingHead.group!.groupCardType === 1) {
      sendMemberName = routingHead.group!.groupCard
    } else {
      sendNickName = routingHead.group!.groupCard
    }
    peerName = routingHead.group!.groupName
  } else if (msgType === MsgType.TempMessage) {
    chatType = ChatType.TempC2CFromGroup
    // 自己发的消息回声里 fromUid 是自己, peer 取 toUid
    if (routingHead.fromUid === selfUid && routingHead.toUid) {
      peerUin = routingHead.toUin
      peerUid = routingHead.toUid
    } else {
      peerUin = routingHead.fromUin
      peerUid = routingHead.fromUid
    }
    tempFromGroupCode = routingHead.c2c.fromTinyId
    sendNickName = routingHead.c2c.name // 似乎只在合并转发中存在
  } else {
    chatType = ChatType.C2C
    if (routingHead.fromUid === selfUid && routingHead.toUid) {
      peerUin = routingHead.toUin
      peerUid = routingHead.toUid
    } else {
      peerUin = routingHead.fromUin
      peerUid = routingHead.fromUid
    }
    sendNickName = routingHead.c2c.name // 似乎只在合并转发中存在
  }

  const elements = parseElements(body?.richText?.elems ?? [], chatType === ChatType.Group)

  // C2C 离线文件（trans 0x211 + msgType=PrivateFile）：内容在 body.msgContent 而不是 richText.elems
  if (msgType === MsgType.PrivateFile && body?.msgContent && elements.length === 0) {
    try {
      const fe = Msg.FileExtra.decode(body.msgContent)
      const nof = fe.file
      // 当 bot 自身发出的文件被对方下载后，会触发 fileType=1
      if (nof.fileType !== 0) {
        return null
      }
      elements.push({
        elementType: ElementType.File,
        fileElement: {
          fileName: nof.fileName,
          fileSize: nof.fileSize,
          fileMd5: nof.fileMd5 ? nof.fileMd5.toString('hex') : '',
          expireTime: nof.expireTime,
          fileUuid: nof.fileUuid,
          fileBizId: 0,
          filePath: '',
          folderId: ''
        }
      })
    } catch (e) {
      logger.warn('PrivateFile FileExtra decode failed:', (e as Error).message)
    }
  }

  let style: Partial<MessageStyle> | undefined
  const elems = body?.richText?.elems ?? []
  const elemFlags2 = elems.find(e => e.elemFlags2)?.elemFlags2
  if (elemFlags2) {
    style = {}
    style.bubbleId = Number(elemFlags2.colorTextId)
  }
  const generalFlags = elems.find(e => e.generalFlags)?.generalFlags
  if (generalFlags) {
    style ??= {}
    style.bubbleDiyTextId = generalFlags.bubbleDiyTextId
    style.pendantId = Number(generalFlags.pendantId)
    const extra = Msg.MessageStyleExtra.decode(generalFlags.pbReserve)
    style.fontId = Number((extra.font & 0xFF00n) >> 8n | (extra.font & 0x00FFn) << 8n)
    style.fontEffectId = extra.fontEffectId
    style.isCsFontEffectEnabled = (extra.font & 0x010000n) !== 0n
  }

  return {
    msgId: String(contentHead.msgUid || ((0x01000000n << 32n) | BigInt(contentHead.random))),
    msgTime: contentHead.msgTime,
    // 双端一致的 seq: 私聊的 c2cMsgSeq 非空; 群聊时它为 0, 取 groupMsgSeqOrC2cClientSeq
    msgSeq: contentHead.c2cMsgSeq || contentHead.groupMsgSeqOrC2cClientSeq,
    msgRandom: contentHead.random,
    senderUid: routingHead.fromUid,
    senderUin: routingHead.fromUin,
    peerUid,
    peerUin,
    sendNickName,
    sendMemberName,
    chatType,
    elements,
    peerName,
    tempFromGroupCode,
    // 私聊时 field 5 是发送方的 clientSequence, 撤回和引用都靠它定位; 群聊时没有意义
    clientSeq: contentHead.c2cMsgSeq ? contentHead.groupMsgSeqOrC2cClientSeq : 0,
    forwardAvatar: contentHead.forward?.avatar ?? '',
    rawPb,
    memberRole: routingHead.group ? {
      0: GroupMemberRole.Normal,
      8: GroupMemberRole.Owner,
      16: GroupMemberRole.Admin
    }[routingHead.group.msgFlag]! : GroupMemberRole.NotApplicable,
    msgStyle: style ? style as MessageStyle : undefined
  }
}

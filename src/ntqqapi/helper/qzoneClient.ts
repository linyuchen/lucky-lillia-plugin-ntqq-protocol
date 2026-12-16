import type { Context } from 'cordis'
import type { Dict } from 'cosmokit'
import fs from 'node:fs/promises'
import {
  decodeAddCommentRsp,
  decodeAddReplyRsp,
  decodeCreateAlbumRsp,
  decodeForwardFeedRsp,
  decodeGetAlbumListRsp,
  decodeGetAlbumMediaListRsp,
  decodeGetCommentRsp,
  decodeGetFeedDetailRsp,
  decodeGetFriendFeedsRsp,
  decodeGetMainPageFeedsRsp,
  decodeGetMainPageHeadRsp,
  decodeGetPublicRecomFeedsRsp,
  decodeGetQzoneRightMixRsp,
  decodeGetRepliesRsp,
  decodeGetShuoshuoListRsp,
  decodeLikeRsp,
  decodePublishFeedRsp,
  decodeQzoneV4Envelope,
  encodeAddCommentReq,
  encodeAddReplyReq,
  encodeCreateAlbumReq,
  encodeDeleteAlbumMediaReq,
  encodeDeleteAlbumReq,
  encodeDeleteCommentReq,
  encodeDeleteFeedReq,
  encodeDeleteReplyReq,
  encodeEditAlbumReq,
  encodeForwardFeedReq,
  encodeGetAlbumListReq,
  encodeGetAlbumMediaListReq,
  encodeGetCommentReq,
  encodeGetFeedDetailReq,
  encodeGetFriendFeedsReq,
  encodeGetMainPageFeedsReq,
  encodeGetMainPageHeadReq,
  encodeGetPublicRecomFeedsReq,
  encodeGetQzoneRightMixReq,
  encodeGetRepliesReq,
  encodeGetShuoshuoListReq,
  encodeLikeReq,
  encodePublishFeedReq,
  encodeSetFeedPrivateReq,
  encodeSetQzoneRightFlagMixReq,
  encodeSetShuoShuoRightReq,
  encodeSetTopFeedReq,
  encodeSpecialCareReq,
  encodeUnionId,
  QZONE_V4_CMDS,
} from '../proto/qzone'
import {
  decodeGetAlbumMediaCommentsRsp,
  decodeGetFriendFeedPageHeadRsp,
  decodeGetMemoryMomentsRsp,
  decodeGetPhotoTabRsp,
  decodeGetTagFeedListRsp,
  decodeGetUserDiskQuotaRsp,
  decodeGetVideoTabRsp,
  encodeAddFavReq,
  encodeAlbumMediaAddCommentReq,
  encodeAlbumMediaAddReplyReq,
  encodeAlbumMediaDeleteCommentReq,
  encodeAlbumMediaDeleteReplyReq,
  encodeAlbumMediaLikeReq,
  encodeApplyVisitReq,
  encodeBlockReq,
  encodeCloneBatchMediaReq,
  encodeDeleteVisitReq,
  encodeEditBatchMediaReq,
  encodeFollowFamousReq,
  encodeForwardAlbumReq,
  encodeGetAlbumMediaCommentsReq,
  encodeGetFriendFeedPageHeadReq,
  encodeGetMemoryMomentsReq,
  encodeGetPhotoOrVideoTabReq,
  encodeGetTagFeedListReq,
  encodeGetUserDiskQuotaReq,
  encodeHideSingleFeedReq,
  encodeMoveBatchMediaReq,
  encodeOpenQzoneReq,
  encodeSetQzoneRightListMixReq,
  encodeSetTopAlbumReq,
  encodeSetUncareReq,
  encodeValidateQAReq,
  encodeVerifyAlbumQuestionReq,
} from '../proto/qzoneExt'
import type {
  QzoneAlbumListOptions,
  QzoneAlbumListResult,
  QzoneAlbumMediaCommentsOptions,
  QzoneAlbumMediaListOptions,
  QzoneAlbumMediaListResult,
  QzoneApplyVisitOptions,
  QzoneBlockUserOptions,
  QzoneCloneAlbumMediaOptions,
  QzoneCommentAlbumMediaOptions,
  QzoneCommentFeedOptions,
  QzoneCommentFeedResult,
  QzoneCommentRepliesOptions,
  QzoneCommentRepliesResult,
  QzoneCreateAlbumOptions,
  QzoneCreateAlbumResult,
  QzoneDeleteAlbumMediaCommentOptions,
  QzoneDeleteAlbumMediaOptions,
  QzoneDeleteAlbumOptions,
  QzoneDeleteCommentOptions,
  QzoneDeleteCommentResult,
  QzoneDeleteGuestbookOptions,
  QzoneDeleteMoodOptions,
  QzoneDeleteMoodResult,
  QzoneDeleteVisitOptions,
  QzoneDiskQuotaResult,
  QzoneEditAlbumMediaOptions,
  QzoneEditAlbumOptions,
  QzoneFavFeedOptions,
  QzoneFeedCommentsOptions,
  QzoneFeedCommentsResult,
  QzoneFeedDetailOptions,
  QzoneFeedDetailResult,
  QzoneFeedTarget,
  QzoneFollowFamousOptions,
  QzoneForwardAlbumOptions,
  QzoneForwardFeedOptions,
  QzoneForwardFeedResult,
  QzoneFriendFeedPageHeadResult,
  QzoneFriendFeedsOptions,
  QzoneFriendFeedsResult,
  QzoneGuestbookListOptions,
  QzoneGuestbookListResult,
  QzoneLikeAlbumMediaOptions,
  QzoneLikeFeedOptions,
  QzoneLikeFeedResult,
  QzoneLikeListOptions,
  QzoneLikeListResult,
  QzoneMainPageFeedsOptions,
  QzoneMainPageFeedsResult,
  QzoneMainPageHeadOptions,
  QzoneMainPageHeadResult,
  QzoneMemoryMomentsOptions,
  QzoneMemoryMomentsResult,
  QzoneMoveAlbumMediaOptions,
  QzoneOpResult,
  QzonePhotoTabOptions,
  QzonePhotoTabResult,
  QzonePostGuestbookOptions,
  QzonePostGuestbookResult,
  QzonePublishMoodOptions,
  QzonePublishMoodResult,
  QzoneRecomFeedsOptions,
  QzoneRecomFeedsResult,
  QzoneReplyGuestbookOptions,
  QzoneSetAlbumTopOptions,
  QzoneSetFeedRightOptions,
  QzoneSetFeedTopOptions,
  QzoneSetSpaceRightListOptions,
  QzoneSetSpaceRightOptions,
  QzoneSpaceRightOptions,
  QzoneSpaceRightResult,
  QzoneSpecialCareOptions,
  QzoneTagFeedsOptions,
  QzoneTagFeedsResult,
  QzoneUncareOptions,
  QzoneUploadedImage,
  QzoneUploadImageOptions,
  QzoneUserFeedsOptions,
  QzoneUserFeedsResult,
  QzoneValidateQAOptions,
  QzoneVerifyAlbumQuestionOptions,
  QzoneVisitorsOptions,
  QzoneVisitorsResult,
  QzoneVideoTabOptions,
  QzoneVideoTabResult,
} from '../types/qzone'
import {
  formatQzoneUinCookie,
  normalizeQzoneUin,
  parseGuestbookListResponse,
  parseLikeListResponse,
  parseQzoneCallback,
  parseUploadImageResult,
  parseVisitorListResponse,
  QZONE_TIMEOUT_MS,
  QZONE_USER_AGENT,
} from './qzone'

export interface QzoneHost {
  ctx: Context
  genBkn(key: string): string
  getCookies(domain: string): Promise<{ [key: string]: string }>
}

function cookieToString(cookieObject: Dict): string {
  return Object.entries(cookieObject).map(([key, value]) => `${key}=${value}`).join('; ')
}

function requireSelfInfo(ctx: Context): { uin: string; uid: string; nick: string } {
  const self = ctx.qqProtocol.selfInfo
  const uin = normalizeQzoneUin(self.uin)
  if (!uin) throw new Error('当前未登录账号')
  return { uin, uid: self.uid || '', nick: self.nick || '' }
}

function resolveUnionIdBytes(target: QzoneFeedTarget & { hostUin?: string | number; tid?: string }): Uint8Array {
  const b64 = (target.unionIdBase64 || '').trim()
  if (b64) return Buffer.from(b64, 'base64')
  const feedId = (target.feedId || target.tid || '').trim()
  if (!feedId) {
    throw new Error('缺少动态标识 (unionIdBase64 或 feedId)')
  }
  const uin = normalizeQzoneUin(target.uin ?? target.hostUin)
  return encodeUnionId({ uin: uin || undefined, feedId })
}

function optionalBase64(value?: string): Uint8Array | undefined {
  const trimmed = value?.trim()
  return trimmed ? Buffer.from(trimmed, 'base64') : undefined
}

async function sendQzoneTrpc(ctx: Context, cmd: string, packet: Uint8Array): Promise<Buffer> {
  const res = await ctx.qqProtocol.sendPB(cmd, Buffer.from(packet), QZONE_TIMEOUT_MS)
  return Buffer.from(res.pb, 'hex')
}

function decodeSimpleOpRsp(rspBytes: Buffer, okMsg: string, failPrefix: string): QzoneOpResult {
  const env = decodeQzoneV4Envelope(rspBytes)
  if (!env) return { ok: false, code: -1, message: `${failPrefix}：响应解析失败` }
  if (env.retCode === 0) return { ok: true, code: 0, message: okMsg }
  return { ok: false, code: env.retCode, message: env.errMsg || `${failPrefix} (code=${env.retCode})` }
}

async function fetchQzoneAuth(host: QzoneHost, options?: { needSkey?: boolean }) {
  const { uin } = requireSelfInfo(host.ctx)
  let pskey = ''
  let skey = ''
  let cookie = ''

  try {
    const pskeys = await host.ctx.ntUserApi.getPSkey(['qzone.qq.com', 'user.qzone.qq.com', 'h5.qzone.qq.com'])
    pskey = (
      pskeys.get('qzone.qq.com')
      || pskeys.get('user.qzone.qq.com')
      || pskeys.get('h5.qzone.qq.com')
      || ''
    ).trim()
  } catch (e) {
    host.ctx.logger.debug('getPSkey(qzone.qq.com) failed:', e)
  }

  if (!pskey || options?.needSkey) {
    try {
      const cookiesObject = await host.getCookies('qzone.qq.com')
      if (!pskey) pskey = (cookiesObject.p_skey || cookiesObject.skey || '').trim()
      skey = (cookiesObject.skey || '').trim()
      const merged: Dict = { ...cookiesObject }
      if (pskey) merged.p_skey = pskey
      const formattedUin = formatQzoneUinCookie(uin)
      if (!merged.uin) merged.uin = formattedUin
      if (!merged.p_uin) merged.p_uin = formattedUin
      cookie = cookieToString(merged)
    } catch (e) {
      if (!pskey) throw e
      host.ctx.logger.debug('getCookies(qzone.qq.com) fallback failed:', e)
    }
  }

  if (!pskey) throw new Error('无法获取 qzone.qq.com 登录凭据 (p_skey)')
  if (!cookie) {
    const formattedUin = formatQzoneUinCookie(uin)
    cookie = `uin=${formattedUin}; p_uin=${formattedUin}; p_skey=${pskey}`
  }

  return { uin, pskey, skey, cookie, gtk: host.genBkn(pskey) }
}

export class QzoneClient {
  constructor(private readonly host: QzoneHost) {}

  async getRecomFeeds(options: QzoneRecomFeedsOptions = {}): Promise<QzoneRecomFeedsResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const { packet, refreshId } = encodeGetPublicRecomFeedsReq(uin, {
      attachInfo: options.attachInfo,
      refreshId: options.refreshId,
    })
    const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.GetPublicRecomFeeds, packet)
    const decoded = decodeGetPublicRecomFeedsRsp(rspBytes, options.filterAds ?? true)
    if (!decoded) throw new Error('好友爱看响应解析失败')
    if (decoded.retCode !== 0 && decoded.feeds.length === 0) {
      throw new Error(decoded.errMsg || `获取好友爱看列表失败 (code=${decoded.retCode})`)
    }
    return {
      title: decoded.title,
      subtitle: decoded.subtitle,
      guideText: decoded.guideText,
      footerText: decoded.footerText,
      feeds: decoded.feeds,
      attachInfo: decoded.attachInfo,
      refreshId,
      hasMore: decoded.hasMore,
    }
  }

  async getFriendFeeds(options: QzoneFriendFeedsOptions = {}): Promise<QzoneFriendFeedsResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const packet = encodeGetFriendFeedsReq(uin, {
      attachInfo: options.attachInfo,
      isRefresh: options.isRefresh,
      lastUnionIdBytes: optionalBase64(options.lastUnionIdBase64),
    })
    const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.GetFriendFeeds, packet)
    const decoded = decodeGetFriendFeedsRsp(rspBytes, options.filterAds ?? true)
    if (!decoded) throw new Error('好友动态响应解析失败')
    if (decoded.retCode !== 0 && decoded.feeds.length === 0) {
      throw new Error(decoded.errMsg || `获取好友动态失败 (code=${decoded.retCode})`)
    }
    return {
      title: decoded.title,
      subtitle: decoded.subtitle,
      footerText: decoded.footerText,
      feeds: decoded.feeds,
      attachInfo: decoded.attachInfo,
      hasMore: decoded.hasMore,
    }
  }

  async getUserFeeds(options: QzoneUserFeedsOptions = {}): Promise<QzoneUserFeedsResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const targetUin = normalizeQzoneUin(options.uin) || uin
    const packet = encodeGetShuoshuoListReq(uin, targetUin, {
      attachInfo: options.attachInfo,
      count: options.count,
    })
    const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.GetShuoshuoList, packet)
    const decoded = decodeGetShuoshuoListRsp(rspBytes, options.filterAds ?? true)
    if (!decoded) throw new Error('说说列表响应解析失败')
    if (decoded.retCode !== 0 && decoded.feeds.length === 0) {
      throw new Error(decoded.errMsg || `获取说说列表失败 (code=${decoded.retCode})`)
    }
    return {
      uin: targetUin,
      total: decoded.total,
      feeds: decoded.feeds,
      attachInfo: decoded.attachInfo,
      hasMore: decoded.hasMore,
    }
  }

  async getMainPageFeeds(options: QzoneMainPageFeedsOptions = {}): Promise<QzoneMainPageFeedsResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const targetUin = normalizeQzoneUin(options.uin) || uin
    const packet = encodeGetMainPageFeedsReq(uin, targetUin, {
      attachInfo: options.attachInfo,
      beginTime: options.beginTime,
    })
    const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.GetMainPageFeeds, packet)
    const decoded = decodeGetMainPageFeedsRsp(rspBytes, options.filterAds ?? true)
    if (!decoded) throw new Error('空间主页动态响应解析失败')
    if (decoded.retCode !== 0 && decoded.feeds.length === 0) {
      throw new Error(decoded.errMsg || `获取空间主页动态失败 (code=${decoded.retCode})`)
    }
    return {
      uin: targetUin,
      feeds: decoded.feeds,
      attachInfo: decoded.attachInfo,
      hasMore: decoded.hasMore,
    }
  }

  async getMainPageHead(options: QzoneMainPageHeadOptions = {}): Promise<QzoneMainPageHeadResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const targetUin = normalizeQzoneUin(options.uin) || uin
    const packet = encodeGetMainPageHeadReq(uin, targetUin, options.uid?.trim() || '')
    const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.GetMainPageHead, packet)
    const decoded = decodeGetMainPageHeadRsp(rspBytes, targetUin)
    if (!decoded) throw new Error('空间主页头部响应解析失败')
    if (decoded.retCode !== 0) {
      throw new Error(decoded.errMsg || `获取空间主页信息失败 (code=${decoded.retCode})`)
    }
    return {
      uin: decoded.uin,
      nickname: decoded.nickname,
      signature: decoded.signature,
      avatarUrl: decoded.avatarUrl,
      counts: decoded.counts,
      isSpecialCare: decoded.isSpecialCare,
    }
  }

  async getFeedDetail(options: QzoneFeedDetailOptions): Promise<QzoneFeedDetailResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const unionIdBytes = resolveUnionIdBytes(options)
    const packet = encodeGetFeedDetailReq(uin, unionIdBytes, optionalBase64(options.recomInfoBase64), options.attachInfo)
    const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.GetFeedDetail, packet)
    const decoded = decodeGetFeedDetailRsp(rspBytes)
    if (!decoded) throw new Error('说说详情响应解析失败')
    if (decoded.retCode !== 0 && !decoded.feed) {
      throw new Error(decoded.errMsg || `获取说说详情失败 (code=${decoded.retCode})`)
    }
    return { feed: decoded.feed, attachInfo: decoded.attachInfo, hasMore: decoded.hasMore }
  }

  async getFeedComments(options: QzoneFeedCommentsOptions): Promise<QzoneFeedCommentsResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const unionIdBytes = resolveUnionIdBytes(options)
    const packet = encodeGetCommentReq(uin, unionIdBytes, options.attachInfo, optionalBase64(options.recomInfoBase64))
    const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.GetComment, packet)
    const decoded = decodeGetCommentRsp(rspBytes)
    if (!decoded) throw new Error('评论列表响应解析失败')
    if (decoded.retCode !== 0 && decoded.comments.length === 0) {
      throw new Error(decoded.errMsg || `获取评论列表失败 (code=${decoded.retCode})`)
    }
    return {
      total: decoded.total,
      comments: decoded.comments,
      attachInfo: decoded.attachInfo,
      hasMore: decoded.hasMore,
    }
  }

  async getCommentReplies(options: QzoneCommentRepliesOptions): Promise<QzoneCommentRepliesResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const commentId = (options.commentId || '').trim()
    if (!commentId) throw new Error('缺少评论标识 (commentId)')
    const unionIdBytes = resolveUnionIdBytes(options)
    const packet = encodeGetRepliesReq(uin, unionIdBytes, commentId, {
      commentAttachInfo: options.commentAttachInfo,
      replyAttachInfo: options.replyAttachInfo,
      pageSize: options.pageSize,
      recomInfoBytes: optionalBase64(options.recomInfoBase64),
    })
    const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.GetReplies, packet)
    const decoded = decodeGetRepliesRsp(rspBytes)
    if (!decoded) throw new Error('回复列表响应解析失败')
    if (decoded.retCode !== 0 && decoded.replies.length === 0) {
      throw new Error(decoded.errMsg || `获取回复列表失败 (code=${decoded.retCode})`)
    }
    return {
      total: decoded.total,
      replies: decoded.replies,
      attachInfo: decoded.attachInfo,
      hasMore: decoded.hasMore,
    }
  }

  async likeFeed(options: QzoneLikeFeedOptions): Promise<QzoneLikeFeedResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const unionIdBytes = resolveUnionIdBytes(options)
    const targetUin = normalizeQzoneUin(options.uin)
    const feedId = (options.feedId || '').trim()
    const likeKey = (options.likeKey || '').trim()
      || (targetUin && feedId ? `http://user.qzone.qq.com/${targetUin}/mood/${feedId}` : feedId)
    const cmd = options.like ? QZONE_V4_CMDS.DoLike : QZONE_V4_CMDS.UnLike
    const packet = encodeLikeReq(uin, likeKey, unionIdBytes, options.likeType ?? 1, optionalBase64(options.recomInfoBase64))
    const rspBytes = await sendQzoneTrpc(this.host.ctx, cmd, packet)
    const decoded = decodeLikeRsp(rspBytes)
    if (!decoded) {
      return { ok: false, isLiked: !options.like, likeCount: 0, likeKey, code: -1, message: '点赞响应解析失败' }
    }
    if (decoded.retCode === 0) {
      return {
        ok: true,
        isLiked: Boolean(options.like),
        likeCount: decoded.likeCount,
        likeKey: decoded.likeKey || likeKey,
        code: 0,
        message: options.like ? '已点赞' : '已取消点赞',
      }
    }
    return {
      ok: false,
      isLiked: !options.like,
      likeCount: decoded.likeCount,
      likeKey: decoded.likeKey || likeKey,
      code: decoded.retCode,
      message: decoded.errMsg || `点赞操作失败 (code=${decoded.retCode})`,
    }
  }

  async getLikeList(options: QzoneLikeListOptions): Promise<QzoneLikeListResult> {
    const targetUin = normalizeQzoneUin(options?.uin)
    const feedId = (options?.feedId || '').trim()
    if (!targetUin || !feedId) throw new Error('无效的动态参数 (uin / feedId)')

    const auth = await fetchQzoneAuth(this.host)
    const unikey = (options.feedUrl || '').trim() || `http://user.qzone.qq.com/${targetUin}/mood/${feedId}`
    const beginUin = normalizeQzoneUin(options.beginUin) || '0'
    const count = Math.max(1, Math.min(100, Math.trunc(options.count ?? 60)))
    const query = new URLSearchParams({
      uin: auth.uin,
      unikey,
      begin_uin: beginUin,
      query_count: String(count),
      if_first_page: beginUin === '0' ? '1' : '0',
      g_tk: auth.gtk,
    })
    const url = `https://user.qzone.qq.com/proxy/domain/users.qzone.qq.com/cgi-bin/likes/get_like_list_app?${query.toString()}`
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'User-Agent': QZONE_USER_AGENT,
        'Accept': 'application/json, text/javascript, */*; q=0.01',
        'Referer': `https://user.qzone.qq.com/${targetUin}`,
        'Cookie': auth.cookie,
      },
      signal: AbortSignal.timeout(QZONE_TIMEOUT_MS),
    })
    const parsed = parseQzoneCallback(await response.text())
    if (!parsed) throw new Error(`点赞列表响应解析失败 (HTTP ${response.status})`)
    return parseLikeListResponse(parsed)
  }

  async commentFeed(options: QzoneCommentFeedOptions): Promise<QzoneCommentFeedResult> {
    const self = requireSelfInfo(this.host.ctx)
    const content = (options?.content || '').trim()
    const rawImages = options?.images ?? []
    const replyCommentId = (options.replyCommentId || '').trim()
    if (replyCommentId) {
      if (!content) throw new Error('回复内容不能为空')
    } else if (!content && rawImages.length === 0) {
      throw new Error('评论内容和图片不能同时为空')
    }
    const unionIdBytes = resolveUnionIdBytes(options)
    const recomInfoBytes = optionalBase64(options.recomInfoBase64)

    if (replyCommentId) {
      const packet = encodeAddReplyReq(self, unionIdBytes, replyCommentId, content, {
        targetUin: normalizeQzoneUin(options.replyTargetUin) || undefined,
        recomInfoBytes,
      })
      const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.AddReply, packet)
      const decoded = decodeAddReplyRsp(rspBytes)
      if (!decoded) return { ok: false, code: -1, message: '回复响应解析失败' }
      if (decoded.retCode === 0) {
        return { ok: true, commentId: decoded.reply?.id, code: 0, message: '回复已发送' }
      }
      return { ok: false, code: decoded.retCode, message: decoded.errMsg || `回复失败 (code=${decoded.retCode})` }
    }

    const uploaded: QzoneUploadedImage[] = []
    for (const img of rawImages) {
      uploaded.push(await this.resolveUploadImage(img))
    }

    const packet = encodeAddCommentReq(self, unionIdBytes, content, {
      isPrivate: options.isPrivate,
      images: uploaded.length > 0 ? uploaded : undefined,
      recomInfoBytes,
    })
    const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.AddComment, packet)
    const decoded = decodeAddCommentRsp(rspBytes)
    if (!decoded) return { ok: false, code: -1, message: '评论响应解析失败' }
    if (decoded.retCode === 0) {
      return { ok: true, commentId: decoded.comment?.id, code: 0, message: '评论已发送' }
    }
    return { ok: false, code: decoded.retCode, message: decoded.errMsg || `评论失败 (code=${decoded.retCode})` }
  }

  async deleteComment(options: QzoneDeleteCommentOptions): Promise<QzoneDeleteCommentResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const commentId = (options?.commentId || '').trim()
    if (!commentId) throw new Error('缺少评论标识 (commentId)')
    const unionIdBytes = resolveUnionIdBytes(options)
    const recomInfoBytes = optionalBase64(options.recomInfoBase64)
    const replyId = (options.replyId || '').trim()

    if (replyId) {
      const packet = encodeDeleteReplyReq(
        uin,
        unionIdBytes,
        commentId,
        replyId,
        normalizeQzoneUin(options.replyUin) || uin,
        recomInfoBytes,
        normalizeQzoneUin(options.commentUin) || undefined,
      )
      const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.DeleteReply, packet)
      return decodeSimpleOpRsp(rspBytes, '回复已删除', '删除回复失败')
    }

    const packet = encodeDeleteCommentReq(
      uin,
      unionIdBytes,
      commentId,
      normalizeQzoneUin(options.commentUin) || uin,
      recomInfoBytes,
    )
    const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.DeleteComment, packet)
    return decodeSimpleOpRsp(rspBytes, '评论已删除', '删除评论失败')
  }

  async uploadImage(options: QzoneUploadImageOptions): Promise<QzoneUploadedImage> {
    let base64 = ''
    if (options.base64?.trim()) {
      base64 = options.base64.trim().replace(/^data:[\w/.+-]+;base64,/i, '')
    } else if (options.data) {
      base64 = Buffer.from(options.data).toString('base64')
    } else if (options.filePath?.trim()) {
      base64 = (await fs.readFile(options.filePath.trim())).toString('base64')
    }
    if (!base64) throw new Error('请提供有效的图片内容 (filePath / data / base64)')

    const auth = await fetchQzoneAuth(this.host, { needSkey: true })
    const url = `https://up.qzone.qq.com/cgi-bin/upload/cgi_upload_image?g_tk=${auth.gtk}`
    const referer = `https://user.qzone.qq.com/${auth.uin}`
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'User-Agent': QZONE_USER_AGENT,
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        'Accept': 'application/json, text/javascript, */*; q=0.01',
        'Origin': 'https://user.qzone.qq.com',
        'Referer': referer,
        'Cookie': auth.cookie,
      },
      body: new URLSearchParams({
        filename: 'filename',
        uin: auth.uin,
        skey: auth.skey,
        zzpaneluin: auth.uin,
        zzpanelkey: '',
        p_uin: auth.uin,
        p_skey: auth.pskey,
        qzonetoken: '',
        uploadtype: '1',
        albumtype: '7',
        exttype: '0',
        refer: 'shuoshuo',
        output_type: 'jsonhtml',
        charset: 'utf-8',
        output_charset: 'utf-8',
        upload_hd: '1',
        hd_width: '2048',
        hd_height: '10000',
        hd_quality: '96',
        backUrls: 'http://upbak.photo.qzone.qq.com/cgi-bin/upload/cgi_upload_image,http://119.147.64.75/cgi-bin/upload/cgi_upload_image',
        url,
        base64: '1',
        jsonhtml_callback: 'callback',
        picfile: base64,
      }).toString(),
      signal: AbortSignal.timeout(QZONE_TIMEOUT_MS),
    })

    const parsed = parseQzoneCallback(await response.text())
    if (!parsed) throw new Error(`图片上传响应解析失败 (HTTP ${response.status})`)
    const ret = Number(parsed.ret ?? parsed.code ?? -1)
    if (ret !== 0) {
      const msg = (typeof parsed.msg === 'string' && parsed.msg)
        || (typeof parsed.message === 'string' && parsed.message)
        || `图片上传失败 (HTTP ${response.status}, ret=${ret})`
      throw new Error(msg)
    }
    return parseUploadImageResult(parsed)
  }

  private async resolveUploadImage(
    item: string | Buffer | Uint8Array | QzoneUploadImageOptions | QzoneUploadedImage,
  ): Promise<QzoneUploadedImage> {
    if (typeof item === 'string') {
      if (item.startsWith('data:') && item.includes(';base64,')) return this.uploadImage({ base64: item })
      return this.uploadImage({ filePath: item })
    }
    if (Buffer.isBuffer(item) || item instanceof Uint8Array) return this.uploadImage({ data: item })
    if ('richval' in item && typeof item.richval === 'string' && item.richval) return item
    return this.uploadImage(item as QzoneUploadImageOptions)
  }

  async publishMood(options: QzonePublishMoodOptions): Promise<QzonePublishMoodResult> {
    const self = requireSelfInfo(this.host.ctx)
    const content = (options?.content ?? '').trim()
    const rawImages = options?.images ?? []
    if (!content && rawImages.length === 0) {
      throw new Error('说说内容和图片不能同时为空')
    }

    const uploaded: QzoneUploadedImage[] = []
    for (const img of rawImages) {
      uploaded.push(await this.resolveUploadImage(img))
    }

    const rightUins = (options.rightUins ?? []).map(normalizeQzoneUin).filter(Boolean)
    const packet = encodePublishFeedReq(self, {
      content,
      images: uploaded,
      visibility: options.visibility,
      rightUins: rightUins.length ? rightUins : undefined,
      deviceName: options.deviceName,
    })
    const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.PublishFeed, packet)
    const decoded = decodePublishFeedRsp(rspBytes)
    if (!decoded) return { ok: false, code: -1, message: '发表说说响应解析失败' }
    if (decoded.retCode === 0) {
      return {
        ok: true,
        feedId: decoded.feed?.feedId || undefined,
        unionIdBase64: decoded.feed?.unionIdBase64 || undefined,
        feedUrl: decoded.feed?.feedUrl || undefined,
        createdAt: decoded.createdAt,
        feed: decoded.feed,
        code: 0,
        message: '说说已发布',
      }
    }
    return {
      ok: false,
      code: decoded.retCode,
      message: decoded.errMsg || `发表说说失败 (code=${decoded.retCode})`,
    }
  }

  async deleteMood(options: QzoneDeleteMoodOptions): Promise<QzoneDeleteMoodResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const unionIdBytes = resolveUnionIdBytes({ ...options, uin: options.uin ?? uin })
    const packet = encodeDeleteFeedReq(uin, unionIdBytes)
    const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.DeleteFeed, packet)
    return decodeSimpleOpRsp(rspBytes, '说说已删除', '删除说说失败')
  }

  async forwardFeed(options: QzoneForwardFeedOptions): Promise<QzoneForwardFeedResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const unionIdBytes = resolveUnionIdBytes(options)
    const packet = encodeForwardFeedReq(uin, unionIdBytes, {
      content: options.content,
      isSync: options.isSync,
      forwardType: options.forwardType,
      recomInfoBytes: optionalBase64(options.recomInfoBase64),
    })
    const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.ForwardFeed, packet)
    const decoded = decodeForwardFeedRsp(rspBytes)
    if (!decoded) return { ok: false, code: -1, message: '转发响应解析失败' }
    if (decoded.retCode === 0) {
      return {
        ok: true,
        feedId: decoded.feedId,
        unionIdBase64: decoded.unionIdBase64,
        code: 0,
        message: '已转发',
      }
    }
    return { ok: false, code: decoded.retCode, message: decoded.errMsg || `转发失败 (code=${decoded.retCode})` }
  }

  async setFeedTop(options: QzoneSetFeedTopOptions): Promise<QzoneOpResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const unionIdBytes = resolveUnionIdBytes({ ...options, uin: options.uin ?? uin })
    const cmd = options.top ? QZONE_V4_CMDS.SetTopFeed : QZONE_V4_CMDS.UnsetTopFeed
    const packet = encodeSetTopFeedReq(uin, unionIdBytes)
    const rspBytes = await sendQzoneTrpc(this.host.ctx, cmd, packet)
    return decodeSimpleOpRsp(rspBytes, options.top ? '已置顶' : '已取消置顶', '置顶操作失败')
  }

  async setFeedPrivate(options: QzoneFeedTarget): Promise<QzoneOpResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const unionIdBytes = resolveUnionIdBytes({ ...options, uin: options.uin ?? uin })
    const packet = encodeSetFeedPrivateReq(uin, unionIdBytes)
    const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.SetFeedPrivate, packet)
    return decodeSimpleOpRsp(rspBytes, '已设为仅自己可见', '设置私密失败')
  }

  async setFeedRight(options: QzoneSetFeedRightOptions): Promise<QzoneOpResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const unionIdBytes = resolveUnionIdBytes({ ...options, uin: options.uin ?? uin })
    const uins = (options.uins ?? []).map(normalizeQzoneUin).filter(Boolean)
    const packet = encodeSetShuoShuoRightReq(uin, unionIdBytes, options.visibility, uins.length ? uins : undefined)
    const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.SetShuoShuoRight, packet)
    return decodeSimpleOpRsp(rspBytes, '权限已更新', '修改权限失败')
  }

  async setSpecialCare(options: QzoneSpecialCareOptions): Promise<QzoneOpResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const targetUins = (options?.uins ?? []).map(normalizeQzoneUin).filter(Boolean)
    if (targetUins.length === 0) throw new Error('请至少指定一个有效 QQ 号')
    const cmd = options.enable ? QZONE_V4_CMDS.SetSpecial : QZONE_V4_CMDS.RemoveSpecial
    const packet = encodeSpecialCareReq(uin, targetUins)
    const rspBytes = await sendQzoneTrpc(this.host.ctx, cmd, packet)
    return decodeSimpleOpRsp(rspBytes, options.enable ? '已添加特别关心' : '已取消特别关心', '特别关心操作失败')
  }

  async getAlbumList(options: QzoneAlbumListOptions = {}): Promise<QzoneAlbumListResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const ownerUin = normalizeQzoneUin(options.uin) || uin
    const packet = encodeGetAlbumListReq(uin, ownerUin, {
      count: options.count,
      attachInfo: options.attachInfo,
      scene: options.scene,
    })
    const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.GetAlbumList, packet)
    const decoded = decodeGetAlbumListRsp(rspBytes)
    if (!decoded) throw new Error('相册列表响应解析失败')
    if (decoded.retCode !== 0 && decoded.albums.length === 0) {
      throw new Error(decoded.errMsg || `获取相册列表失败 (code=${decoded.retCode})`)
    }
    return {
      uin: ownerUin,
      albums: decoded.albums,
      attachInfo: decoded.attachInfo,
      hasMore: decoded.hasMore,
    }
  }

  async getAlbumMediaList(options: QzoneAlbumMediaListOptions): Promise<QzoneAlbumMediaListResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const albumId = (options?.albumId || '').trim()
    if (!albumId) throw new Error('缺少相册标识 (albumId)')
    const ownerUin = normalizeQzoneUin(options.uin) || uin
    const packet = encodeGetAlbumMediaListReq(uin, ownerUin, albumId, {
      attachInfo: options.attachInfo,
      sortType: options.sortType,
    })
    const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.GetAlbumMediaList, packet)
    const decoded = decodeGetAlbumMediaListRsp(rspBytes)
    if (!decoded) throw new Error('相册媒体列表响应解析失败')
    if (decoded.retCode !== 0 && decoded.media.length === 0) {
      throw new Error(decoded.errMsg || `获取相册媒体列表失败 (code=${decoded.retCode})`)
    }
    return {
      album: decoded.album,
      media: decoded.media,
      attachInfo: decoded.attachInfo,
      hasMore: decoded.hasMore,
    }
  }

  async createAlbum(options: QzoneCreateAlbumOptions): Promise<QzoneCreateAlbumResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const name = (options?.name || '').trim()
    if (!name) throw new Error('相册名称不能为空')
    const rightUins = (options.rightUins ?? []).map(normalizeQzoneUin).filter(Boolean)
    const packet = encodeCreateAlbumReq(uin, {
      name,
      desc: options.desc,
      visibility: options.visibility,
      rightUins: rightUins.length ? rightUins : undefined,
    })
    const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.CreateAlbum, packet)
    const decoded = decodeCreateAlbumRsp(rspBytes)
    if (!decoded) return { ok: false, album: null, code: -1, message: '创建相册响应解析失败' }
    if (decoded.retCode === 0) {
      return { ok: true, album: decoded.album, code: 0, message: '相册已创建' }
    }
    return { ok: false, album: null, code: decoded.retCode, message: decoded.errMsg || `创建相册失败 (code=${decoded.retCode})` }
  }

  async editAlbum(options: QzoneEditAlbumOptions): Promise<QzoneOpResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const albumId = (options?.albumId || '').trim()
    if (!albumId) throw new Error('缺少相册标识 (albumId)')
    const rightUins = (options.rightUins ?? []).map(normalizeQzoneUin).filter(Boolean)
    const packet = encodeEditAlbumReq(uin, {
      albumId,
      name: options.name,
      desc: options.desc,
      visibility: options.visibility,
      rightUins: rightUins.length ? rightUins : undefined,
    })
    const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.EditAlbum, packet)
    return decodeSimpleOpRsp(rspBytes, '相册已更新', '编辑相册失败')
  }

  async deleteAlbum(options: QzoneDeleteAlbumOptions): Promise<QzoneOpResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const albumId = (options?.albumId || '').trim()
    if (!albumId) throw new Error('缺少相册标识 (albumId)')
    const packet = encodeDeleteAlbumReq(uin, albumId, Boolean(options.recycleNotVisible))
    const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.DeleteAlbum, packet)
    return decodeSimpleOpRsp(rspBytes, '相册已删除', '删除相册失败')
  }

  async deleteAlbumMedia(options: QzoneDeleteAlbumMediaOptions): Promise<QzoneOpResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const albumId = (options?.albumId || '').trim()
    const picIds = (options?.picIds ?? []).map(s => s.trim()).filter(Boolean)
    const videoIds = (options?.videoIds ?? []).map(s => s.trim()).filter(Boolean)
    if (!albumId || (picIds.length === 0 && videoIds.length === 0)) {
      throw new Error('缺少相册标识或要删除的媒体 ID')
    }
    const packet = encodeDeleteAlbumMediaReq(uin, albumId, picIds, videoIds, Boolean(options.recycleNotVisible))
    const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.DeleteAlbumMedia, packet)
    return decodeSimpleOpRsp(rspBytes, '媒体已删除', '删除相册媒体失败')
  }

  async getSpaceRight(options: QzoneSpaceRightOptions = {}): Promise<QzoneSpaceRightResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const targetUin = normalizeQzoneUin(options.uin) || uin
    const packet = encodeGetQzoneRightMixReq(uin, targetUin)
    const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.GetQzoneRightMix, packet)
    const decoded = decodeGetQzoneRightMixRsp(rspBytes, targetUin)
    if (!decoded) throw new Error('空间访问权限响应解析失败')
    if (decoded.retCode !== 0) {
      throw new Error(decoded.errMsg || `获取空间访问权限失败 (code=${decoded.retCode})`)
    }
    return {
      uin: decoded.uin,
      flags: decoded.flags,
      visibility: decoded.visibility,
      whiteUins: decoded.whiteUins,
      blackUins: decoded.blackUins,
    }
  }

  async setSpaceRight(options: QzoneSetSpaceRightOptions): Promise<QzoneOpResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    if (!options?.visibility) throw new Error('缺少空间访问权限 (visibility)')
    const packet = encodeSetQzoneRightFlagMixReq(uin, options.visibility)
    const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.SetQzoneRightFlag, packet)
    return decodeSimpleOpRsp(rspBytes, '空间访问权限已更新', '修改空间访问权限失败')
  }

  async setSpaceRightList(options: QzoneSetSpaceRightListOptions): Promise<QzoneOpResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const targetUins = (options?.uins ?? []).map(normalizeQzoneUin).filter(Boolean)
    if (targetUins.length === 0) throw new Error('请至少指定一个有效 QQ 号')
    const opType = options.op === 'add' ? 1 : 2
    const listType = options.listType === 'whitelist' ? 1 : 2
    const packet = encodeSetQzoneRightListMixReq(uin, {
      mixType: options.mixType ?? 1,
      opType,
      listType,
      uins: targetUins,
    })
    const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.SetQzoneRightListMix, packet)
    return decodeSimpleOpRsp(rspBytes, '空间权限名单已更新', '修改空间权限名单失败')
  }

  async setUncare(options: QzoneUncareOptions): Promise<QzoneOpResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const targetUins = (options?.uins ?? []).map(normalizeQzoneUin).filter(Boolean)
    if (targetUins.length === 0) throw new Error('请至少指定一个有效 QQ 号')
    const packet = encodeSetUncareReq(uin, targetUins)
    const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.SetUncare, packet)
    return decodeSimpleOpRsp(rspBytes, '已设置不看 TA 的动态', '设置不看动态失败')
  }

  async hideFeed(options: QzoneFeedTarget): Promise<QzoneOpResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const unionIdBytes = resolveUnionIdBytes(options)
    const packet = encodeHideSingleFeedReq(uin, unionIdBytes, optionalBase64(options.recomInfoBase64))
    const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.HideSingleFeed, packet)
    return decodeSimpleOpRsp(rspBytes, '已隐藏该动态', '隐藏动态失败')
  }

  async blockUser(options: QzoneBlockUserOptions): Promise<QzoneOpResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const targetUin = normalizeQzoneUin(options?.targetUin)
    if (!targetUin) throw new Error('无效的目标 QQ 号')
    const hasUnion = Boolean(options.unionIdBase64?.trim() || options.feedId?.trim())
    const unionIdBytes = hasUnion ? resolveUnionIdBytes(options) : undefined
    const packet = encodeBlockReq(uin, targetUin, unionIdBytes)
    const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.Block, packet)
    return decodeSimpleOpRsp(rspBytes, '已屏蔽该用户', '屏蔽用户失败')
  }

  async followFamous(options: QzoneFollowFamousOptions): Promise<QzoneOpResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const targetUin = normalizeQzoneUin(options?.uin)
    if (!targetUin) throw new Error('无效的认证号 QQ')
    const cmd = options.follow ? QZONE_V4_CMDS.FollowFamous : QZONE_V4_CMDS.UnfollowFamous
    const packet = encodeFollowFamousReq(uin, targetUin)
    const rspBytes = await sendQzoneTrpc(this.host.ctx, cmd, packet)
    return decodeSimpleOpRsp(rspBytes, options.follow ? '已关注' : '已取消关注', '关注操作失败')
  }

  async favFeed(options: QzoneFavFeedOptions): Promise<QzoneOpResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const unionIdBytes = resolveUnionIdBytes(options)
    const packet = encodeAddFavReq(uin, unionIdBytes, options.category)
    const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.AddFav, packet)
    return decodeSimpleOpRsp(rspBytes, '已收藏', '收藏失败')
  }

  async applyVisit(options: QzoneApplyVisitOptions): Promise<QzoneOpResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const targetUin = normalizeQzoneUin(options?.uin)
    if (!targetUin) throw new Error('无效的目标 QQ 号')
    const packet = encodeApplyVisitReq(uin, targetUin, (options.reason || '').trim())
    const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.ApplyVisit, packet)
    return decodeSimpleOpRsp(rspBytes, '已提交访问申请', '提交访问申请失败')
  }

  async deleteVisit(options: QzoneDeleteVisitOptions): Promise<QzoneOpResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const targetUin = normalizeQzoneUin(options?.uin)
    if (!targetUin) throw new Error('无效的目标 QQ 号')
    const packet = encodeDeleteVisitReq(uin, targetUin, options.visitTime ?? 0, options.visitType ?? 0)
    const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.DeleteVisit, packet)
    return decodeSimpleOpRsp(rspBytes, '访客记录已删除', '删除访客记录失败')
  }

  async validateQA(options: QzoneValidateQAOptions): Promise<QzoneOpResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const targetUin = normalizeQzoneUin(options?.uin)
    const answer = (options?.answer || '').trim()
    if (!targetUin || !answer) throw new Error('请提供目标 QQ 号与答案')
    const packet = encodeValidateQAReq(uin, targetUin, (options.question || '').trim(), answer)
    const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.ValidateQA, packet)
    return decodeSimpleOpRsp(rspBytes, '验证通过', '空间问题验证失败')
  }

  async openQzone(): Promise<QzoneOpResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const packet = encodeOpenQzoneReq(uin)
    const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.OpenQzone, packet)
    return decodeSimpleOpRsp(rspBytes, '已开通 QQ 空间', '开通 QQ 空间失败')
  }

  async getTagFeeds(options: QzoneTagFeedsOptions): Promise<QzoneTagFeedsResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const tagId = (options?.tagId || '').trim()
    if (!tagId) throw new Error('缺少话题标签 ID (tagId)')
    const packet = encodeGetTagFeedListReq(uin, tagId, options.attachInfo)
    const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.GetTagFeedList, packet)
    const decoded = decodeGetTagFeedListRsp(rspBytes, options.filterAds ?? true)
    if (!decoded) throw new Error('话题动态响应解析失败')
    if (decoded.retCode !== 0 && decoded.feeds.length === 0) {
      throw new Error(decoded.errMsg || `获取话题动态失败 (code=${decoded.retCode})`)
    }
    return { tagId, feeds: decoded.feeds, attachInfo: decoded.attachInfo, hasMore: decoded.hasMore }
  }

  async getFriendFeedPageHead(attachInfo?: string): Promise<QzoneFriendFeedPageHeadResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const packet = encodeGetFriendFeedPageHeadReq(uin, attachInfo)
    const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.GetFriendFeedPageHead, packet)
    const decoded = decodeGetFriendFeedPageHeadRsp(rspBytes)
    if (!decoded) throw new Error('好友动态页头响应解析失败')
    if (decoded.retCode !== 0) {
      throw new Error(decoded.errMsg || `获取好友动态页头失败 (code=${decoded.retCode})`)
    }
    return {
      visitorCount: decoded.visitorCount,
      todayVisitorCount: decoded.todayVisitorCount,
      todayVisitors: decoded.todayVisitors,
      attachInfo: decoded.attachInfo,
    }
  }

  async getMemoryMoments(options: QzoneMemoryMomentsOptions = {}): Promise<QzoneMemoryMomentsResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const packet = encodeGetMemoryMomentsReq(uin, options)
    const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.GetMemoryMoments, packet)
    const decoded = decodeGetMemoryMomentsRsp(rspBytes)
    if (!decoded) throw new Error('那年今日响应解析失败')
    if (decoded.retCode !== 0 && decoded.feeds.length === 0) {
      throw new Error(decoded.errMsg || `获取那年今日失败 (code=${decoded.retCode})`)
    }
    return { feeds: decoded.feeds, attachInfo: decoded.attachInfo, hasMore: decoded.hasMore }
  }

  async setAlbumTop(options: QzoneSetAlbumTopOptions): Promise<QzoneOpResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const albumId = (options?.albumId || '').trim()
    if (!albumId) throw new Error('缺少相册标识 (albumId)')
    const packet = encodeSetTopAlbumReq(uin, albumId)
    const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.SetTopAlbum, packet)
    return decodeSimpleOpRsp(rspBytes, '相册置顶状态已更新', '置顶相册失败')
  }

  async moveAlbumMedia(options: QzoneMoveAlbumMediaOptions): Promise<QzoneOpResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const srcAlbumId = (options?.srcAlbumId || '').trim()
    const dstAlbumId = (options?.dstAlbumId || '').trim()
    const picIds = (options?.picIds ?? []).map(s => s.trim()).filter(Boolean)
    if (!srcAlbumId || !dstAlbumId || picIds.length === 0) {
      throw new Error('缺少源相册、目标相册或照片 ID')
    }
    const packet = encodeMoveBatchMediaReq(uin, srcAlbumId, picIds, dstAlbumId)
    const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.MoveBatchMedia, packet)
    return decodeSimpleOpRsp(rspBytes, '照片已移动', '移动照片失败')
  }

  async cloneAlbumMedia(options: QzoneCloneAlbumMediaOptions): Promise<QzoneOpResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const srcAlbumId = (options?.srcAlbumId || '').trim()
    const dstAlbumId = (options?.dstAlbumId || '').trim()
    const mediaIds = (options?.mediaIds ?? []).map(s => s.trim()).filter(Boolean)
    if (!srcAlbumId || !dstAlbumId || mediaIds.length === 0) {
      throw new Error('缺少源相册、目标相册或媒体 ID')
    }
    const ownerUin = normalizeQzoneUin(options.ownerUin) || uin
    const packet = encodeCloneBatchMediaReq(uin, srcAlbumId, mediaIds, dstAlbumId, ownerUin)
    const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.CloneBatchMedia, packet)
    return decodeSimpleOpRsp(rspBytes, '媒体已转存', '转存媒体失败')
  }

  async editAlbumMedia(options: QzoneEditAlbumMediaOptions): Promise<QzoneOpResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const albumId = (options?.albumId || '').trim()
    if (!albumId || !options?.items?.length) throw new Error('缺少相册标识或待编辑照片列表')
    const packet = encodeEditBatchMediaReq(uin, albumId, options.items, options.operations)
    const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.EditBatchMedia, packet)
    return decodeSimpleOpRsp(rspBytes, '照片信息已更新', '编辑照片信息失败')
  }

  async forwardAlbum(options: QzoneForwardAlbumOptions): Promise<QzoneOpResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const albumId = (options?.albumId || '').trim()
    if (!albumId) throw new Error('缺少相册标识 (albumId)')
    const ownerUin = normalizeQzoneUin(options.ownerUin) || uin
    const packet = encodeForwardAlbumReq(uin, albumId, ownerUin, {
      coverUrl: options.coverUrl,
      reason: options.reason,
    })
    const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.ForwardAlbumToQzone, packet)
    return decodeSimpleOpRsp(rspBytes, '相册已转发到空间动态', '转发相册失败')
  }

  async verifyAlbumQuestion(options: QzoneVerifyAlbumQuestionOptions): Promise<QzoneOpResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const albumId = (options?.albumId || '').trim()
    const ownerUin = normalizeQzoneUin(options?.ownerUin)
    const answer = (options?.answer || '').trim()
    if (!albumId || !ownerUin || !answer) throw new Error('请提供相册 ID、相册主人 QQ 和答案')
    const packet = encodeVerifyAlbumQuestionReq(uin, albumId, ownerUin, (options.question || '').trim(), answer)
    const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.VerifyAlbumQuestion, packet)
    return decodeSimpleOpRsp(rspBytes, '相册问题验证通过', '相册问题验证失败')
  }

  async getPhotoTab(options: QzonePhotoTabOptions = {}): Promise<QzonePhotoTabResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const targetUin = normalizeQzoneUin(options.uin) || uin
    const packet = encodeGetPhotoOrVideoTabReq(uin, targetUin, options.attachInfo)
    const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.GetPhotoTab, packet)
    const decoded = decodeGetPhotoTabRsp(rspBytes)
    if (!decoded) throw new Error('照片流响应解析失败')
    if (decoded.retCode !== 0 && decoded.photos.length === 0) {
      throw new Error(decoded.errMsg || `获取照片流失败 (code=${decoded.retCode})`)
    }
    return {
      uin: targetUin,
      photos: decoded.photos,
      photoCount: decoded.photoCount,
      videoCount: decoded.videoCount,
      attachInfo: decoded.attachInfo,
      hasMore: decoded.hasMore,
    }
  }

  async getVideoTab(options: QzoneVideoTabOptions = {}): Promise<QzoneVideoTabResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const targetUin = normalizeQzoneUin(options.uin) || uin
    const packet = encodeGetPhotoOrVideoTabReq(uin, targetUin, options.attachInfo)
    const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.GetVideoTab, packet)
    const decoded = decodeGetVideoTabRsp(rspBytes)
    if (!decoded) throw new Error('视频流响应解析失败')
    if (decoded.retCode !== 0 && decoded.videos.length === 0) {
      throw new Error(decoded.errMsg || `获取视频流失败 (code=${decoded.retCode})`)
    }
    return {
      uin: targetUin,
      videos: decoded.videos,
      videoCount: decoded.videoCount,
      attachInfo: decoded.attachInfo,
      hasMore: decoded.hasMore,
    }
  }

  async getDiskQuota(): Promise<QzoneDiskQuotaResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const packet = encodeGetUserDiskQuotaReq(uin)
    const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.GetUserDiskQuota, packet)
    const decoded = decodeGetUserDiskQuotaRsp(rspBytes)
    if (!decoded) throw new Error('空间容量响应解析失败')
    if (decoded.retCode !== 0) {
      throw new Error(decoded.errMsg || `获取空间容量失败 (code=${decoded.retCode})`)
    }
    return {
      diskUsed: decoded.diskUsed,
      usedStatus: decoded.usedStatus,
      topBarText: decoded.topBarText,
      recycleHasData: decoded.recycleHasData,
    }
  }

  async getAlbumMediaComments(options: QzoneAlbumMediaCommentsOptions): Promise<QzoneFeedCommentsResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const albumId = (options?.albumId || '').trim()
    const mediaId = (options?.mediaId || '').trim()
    if (!albumId || !mediaId) throw new Error('缺少相册 ID 或照片 ID')
    const ownerUin = normalizeQzoneUin(options.ownerUin) || uin
    const packet = encodeGetAlbumMediaCommentsReq(uin, ownerUin, albumId, mediaId, options.batchId ?? 0, options.attachInfo)
    const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.GetAlbumMediaComments, packet)
    const decoded = decodeGetAlbumMediaCommentsRsp(rspBytes)
    if (!decoded) throw new Error('照片评论响应解析失败')
    if (decoded.retCode !== 0 && decoded.comments.length === 0) {
      throw new Error(decoded.errMsg || `获取照片评论失败 (code=${decoded.retCode})`)
    }
    return {
      total: decoded.total,
      comments: decoded.comments,
      attachInfo: decoded.attachInfo,
      hasMore: decoded.hasMore,
    }
  }

  async likeAlbumMedia(options: QzoneLikeAlbumMediaOptions): Promise<QzoneOpResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const albumId = (options?.albumId || '').trim()
    const mediaId = (options?.mediaId || '').trim()
    if (!albumId || !mediaId) throw new Error('缺少相册 ID 或照片 ID')
    const ownerUin = normalizeQzoneUin(options.ownerUin) || uin
    const likeKey = (options.likeKey || '').trim() || `http://user.qzone.qq.com/${ownerUin}/photo/${albumId}/${mediaId}`
    const cmd = options.like ? QZONE_V4_CMDS.AlbumMediaDoLike : QZONE_V4_CMDS.AlbumMediaUnLike
    const packet = encodeAlbumMediaLikeReq(uin, albumId, mediaId, ownerUin, likeKey, 2)
    const rspBytes = await sendQzoneTrpc(this.host.ctx, cmd, packet)
    return decodeSimpleOpRsp(rspBytes, options.like ? '已点赞照片' : '已取消点赞照片', '照片点赞操作失败')
  }

  async commentAlbumMedia(options: QzoneCommentAlbumMediaOptions): Promise<QzoneOpResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const albumId = (options?.albumId || '').trim()
    const mediaId = (options?.mediaId || '').trim()
    const content = (options?.content || '').trim()
    if (!albumId || !mediaId || !content) throw new Error('缺少相册 ID、照片 ID 或评论内容')
    const ownerUin = normalizeQzoneUin(options.ownerUin) || uin
    const replyCommentId = (options.replyCommentId || '').trim()
    if (replyCommentId) {
      const packet = encodeAlbumMediaAddReplyReq(
        uin,
        albumId,
        mediaId,
        ownerUin,
        replyCommentId,
        content,
        normalizeQzoneUin(options.replyTargetUin) || undefined,
        options.batchId ?? 0,
      )
      const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.AlbumMediaAddReply, packet)
      return decodeSimpleOpRsp(rspBytes, '照片回复已发送', '发送照片回复失败')
    }
    const packet = encodeAlbumMediaAddCommentReq(uin, albumId, mediaId, ownerUin, content, options.batchId ?? 0)
    const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.AlbumMediaAddComment, packet)
    return decodeSimpleOpRsp(rspBytes, '照片评论已发送', '发送照片评论失败')
  }

  async deleteAlbumMediaComment(options: QzoneDeleteAlbumMediaCommentOptions): Promise<QzoneOpResult> {
    const { uin } = requireSelfInfo(this.host.ctx)
    const albumId = (options?.albumId || '').trim()
    const mediaId = (options?.mediaId || '').trim()
    const commentId = (options?.commentId || '').trim()
    if (!albumId || !mediaId || !commentId) throw new Error('缺少相册 ID、照片 ID 或评论 ID')
    const ownerUin = normalizeQzoneUin(options.ownerUin) || uin
    const replyId = (options.replyId || '').trim()
    if (replyId) {
      const packet = encodeAlbumMediaDeleteReplyReq(uin, albumId, mediaId, ownerUin, commentId, replyId, options.batchId ?? 0)
      const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.AlbumMediaDeleteReply, packet)
      return decodeSimpleOpRsp(rspBytes, '照片回复已删除', '删除照片回复失败')
    }
    const packet = encodeAlbumMediaDeleteCommentReq(uin, albumId, mediaId, ownerUin, commentId, options.batchId ?? 0)
    const rspBytes = await sendQzoneTrpc(this.host.ctx, QZONE_V4_CMDS.AlbumMediaDeleteComment, packet)
    return decodeSimpleOpRsp(rspBytes, '照片评论已删除', '删除照片评论失败')
  }

  // ─── Guestbook & Visitors (QZone Web CGI) ───

  async getGuestbook(options: QzoneGuestbookListOptions = {}): Promise<QzoneGuestbookListResult> {
    const auth = await fetchQzoneAuth(this.host)
    const targetUin = normalizeQzoneUin(options.uin) || auth.uin
    const start = Math.max(0, Math.trunc(options.start ?? 0))
    const num = Math.max(1, Math.min(50, Math.trunc(options.num ?? 20)))
    const query = new URLSearchParams({
      uin: auth.uin,
      hostUin: targetUin,
      start: String(start),
      num: String(num),
      s: String(Math.random()),
      format: 'jsonp',
      inCharset: 'utf-8',
      outCharset: 'utf-8',
      g_tk: auth.gtk,
    })
    const url = `https://user.qzone.qq.com/proxy/domain/m.qzone.qq.com/cgi-bin/new/get_msgb?${query.toString()}`
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'User-Agent': QZONE_USER_AGENT,
        'Referer': `https://user.qzone.qq.com/${targetUin}`,
        'Cookie': auth.cookie,
      },
      signal: AbortSignal.timeout(QZONE_TIMEOUT_MS),
    })
    const parsed = parseQzoneCallback(await response.text())
    if (!parsed) throw new Error(`留言板响应解析失败 (HTTP ${response.status})`)
    return parseGuestbookListResponse(parsed, targetUin, start)
  }

  async postGuestbook(options: QzonePostGuestbookOptions): Promise<QzonePostGuestbookResult> {
    const content = (options?.content || '').trim()
    if (!content) throw new Error('留言内容不能为空')
    const auth = await fetchQzoneAuth(this.host)
    const targetUin = normalizeQzoneUin(options.uin) || auth.uin
    const url = `https://h5.qzone.qq.com/proxy/domain/m.qzone.qq.com/cgi-bin/new/add_msgb?g_tk=${auth.gtk}`
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'User-Agent': QZONE_USER_AGENT,
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        'Origin': 'https://user.qzone.qq.com',
        'Referer': `https://user.qzone.qq.com/${targetUin}`,
        'Cookie': auth.cookie,
      },
      body: new URLSearchParams({
        qzreferrer: `https://user.qzone.qq.com/${targetUin}`,
        content,
        hostUin: targetUin,
        uin: auth.uin,
        format: 'fs',
        inCharset: 'utf-8',
        outCharset: 'utf-8',
        iNotice: '1',
        ref: 'qzone',
        json: '1',
        g_tk: auth.gtk,
        ...(options.isPrivate ? { secret: '1' } : {}),
      }).toString(),
      signal: AbortSignal.timeout(QZONE_TIMEOUT_MS),
    })
    const parsed = parseQzoneCallback(await response.text())
    const code = parsed ? Number(parsed.code ?? parsed.ret ?? -1) : -1
    if (response.status >= 200 && response.status < 300 && code === 0) {
      const data = typeof parsed?.data === 'object' && parsed.data !== null ? (parsed.data as Record<string, unknown>) : null
      const id = data?.id !== undefined ? String(data.id) : undefined
      return { ok: true, id, code: 0, message: '留言已发送' }
    }
    const message = (typeof parsed?.message === 'string' && parsed.message)
      || (typeof parsed?.msg === 'string' && parsed.msg)
      || `发送留言失败 (HTTP ${response.status}, code=${code})`
    return { ok: false, code, message }
  }

  async replyGuestbook(options: QzoneReplyGuestbookOptions): Promise<QzoneOpResult> {
    const msgId = (options?.msgId || '').trim()
    const content = (options?.content || '').trim()
    if (!msgId || !content) throw new Error('缺少留言 ID 或回复内容')
    const auth = await fetchQzoneAuth(this.host, { needSkey: true })
    const targetUin = normalizeQzoneUin(options.uin) || auth.uin
    const url = `https://h5.qzone.qq.com/proxy/domain/m.qzone.qq.com/cgi-bin/new/add_reply?g_tk=${auth.gtk}`
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'User-Agent': QZONE_USER_AGENT,
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        'Origin': 'https://user.qzone.qq.com',
        'Referer': `https://user.qzone.qq.com/${targetUin}`,
        'Cookie': auth.cookie,
      },
      body: new URLSearchParams({
        qzreferrer: `https://user.qzone.qq.com/${targetUin}`,
        content,
        hostUin: targetUin,
        uin: auth.uin,
        msgId,
        format: 'fs',
        inCharset: 'utf-8',
        outCharset: 'utf-8',
        iNotice: '1',
        ref: 'qzone',
        json: '1',
        g_tk: auth.gtk,
      }).toString(),
      signal: AbortSignal.timeout(QZONE_TIMEOUT_MS),
    })
    const parsed = parseQzoneCallback(await response.text())
    const code = parsed ? Number(parsed.code ?? parsed.ret ?? -1) : -1
    if (response.status >= 200 && response.status < 300 && code === 0) {
      return { ok: true, code: 0, message: '留言回复已发送' }
    }
    const message = (typeof parsed?.message === 'string' && parsed.message)
      || (typeof parsed?.msg === 'string' && parsed.msg)
      || `回复留言失败 (HTTP ${response.status}, code=${code})`
    return { ok: false, code, message }
  }

  async deleteGuestbook(options: QzoneDeleteGuestbookOptions): Promise<QzoneOpResult> {
    const msgId = (options?.msgId || '').trim()
    if (!msgId) throw new Error('缺少留言 ID (msgId)')
    const auth = await fetchQzoneAuth(this.host)
    const targetUin = normalizeQzoneUin(options.uin) || auth.uin
    const authorUin = normalizeQzoneUin(options.authorUin) || auth.uin
    const url = `https://h5.qzone.qq.com/proxy/domain/m.qzone.qq.com/cgi-bin/new/del_msgb?g_tk=${auth.gtk}`
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'User-Agent': QZONE_USER_AGENT,
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        'Origin': 'https://user.qzone.qq.com',
        'Referer': `https://user.qzone.qq.com/${targetUin}`,
        'Cookie': auth.cookie,
      },
      body: new URLSearchParams({
        qzreferrer: `https://user.qzone.qq.com/${targetUin}`,
        hostUin: targetUin,
        idList: msgId,
        uinList: authorUin,
        format: 'fs',
        iNotice: '1',
        inCharset: 'utf-8',
        outCharset: 'utf-8',
        ref: 'qzone',
        json: '1',
        g_tk: auth.gtk,
      }).toString(),
      signal: AbortSignal.timeout(QZONE_TIMEOUT_MS),
    })
    const parsed = parseQzoneCallback(await response.text())
    const code = parsed ? Number(parsed.code ?? parsed.ret ?? -1) : -1
    if (response.status >= 200 && response.status < 300 && code === 0) {
      return { ok: true, code: 0, message: '留言已删除' }
    }
    const message = (typeof parsed?.message === 'string' && parsed.message)
      || (typeof parsed?.msg === 'string' && parsed.msg)
      || `删除留言失败 (HTTP ${response.status}, code=${code})`
    return { ok: false, code, message }
  }

  async getVisitors(options: QzoneVisitorsOptions = {}): Promise<QzoneVisitorsResult> {
    const auth = await fetchQzoneAuth(this.host)
    const targetUin = normalizeQzoneUin(options.uin) || auth.uin
    const mask = options.direction === 'outgoing' ? '2' : '7'
    const page = Math.max(1, Math.trunc(options.page ?? 1))
    const query = new URLSearchParams({
      uin: targetUin,
      mask,
      g_tk: auth.gtk,
      page: String(page),
      fupdate: '1',
      clear: '1',
    })
    const url = `https://h5.qzone.qq.com/proxy/domain/g.qzone.qq.com/cgi-bin/friendshow/cgi_get_visitor_more?${query.toString()}`
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'User-Agent': QZONE_USER_AGENT,
        'Referer': `https://user.qzone.qq.com/${targetUin}`,
        'Cookie': auth.cookie,
      },
      signal: AbortSignal.timeout(QZONE_TIMEOUT_MS),
    })
    const parsed = parseQzoneCallback(await response.text())
    if (!parsed) throw new Error(`访客列表响应解析失败 (HTTP ${response.status})`)
    return parseVisitorListResponse(parsed, targetUin)
  }
}

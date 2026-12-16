import type {
  QzoneCommentItem,
  QzoneEditAlbumMediaItem,
  QzoneFeedItem,
  QzoneLikeUser,
  QzoneMediaItem,
} from '../types/qzone'
import {
  buildAvatarUrl,
  decodeCommentItem,
  decodeMediaItem,
  decodeQzoneV4Envelope,
  decodeStFeed,
  decodeUser,
  encodeCommonExt,
  encodeQzoneV4Envelope,
  encodeRichText,
  encodeStUser,
  getFirstBytes,
  getFirstString,
  getFirstVarint,
  parseProtoFields,
  writeBytesField,
  writeStringField,
  writeVarintField,
} from './qzone'

// ─── Space Right List & Relationship ───

export function encodeSetQzoneRightListMixReq(
  selfUin: string,
  options: { mixType?: number; opType: number; listType: number; uins: string[] },
): Uint8Array {
  const body: number[] = []
  writeVarintField(body, 1, options.mixType ?? 1)
  writeVarintField(body, 2, options.opType)
  writeVarintField(body, 3, options.listType)
  for (const uin of options.uins) {
    if (/^\d+$/.test(uin)) writeVarintField(body, 4, BigInt(uin))
  }
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

export function encodeSetUncareReq(selfUin: string, targetUins: string[]): Uint8Array {
  const body: number[] = []
  writeBytesField(body, 1, encodeCommonExt())
  for (const uin of targetUins) {
    if (uin) writeBytesField(body, 2, encodeStUser({ uin }))
  }
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

export function encodeHideSingleFeedReq(
  selfUin: string,
  unionIdBytes: Uint8Array,
  recomInfoBytes?: Uint8Array,
): Uint8Array {
  const body: number[] = []
  writeBytesField(body, 1, encodeCommonExt())
  writeBytesField(body, 2, unionIdBytes)
  if (recomInfoBytes?.length) writeBytesField(body, 3, recomInfoBytes)
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

export function encodeBlockReq(
  selfUin: string,
  targetUin: string,
  unionIdBytes?: Uint8Array,
): Uint8Array {
  const body: number[] = []
  writeBytesField(body, 1, encodeCommonExt())
  if (unionIdBytes?.length) writeBytesField(body, 2, unionIdBytes)
  writeBytesField(body, 3, encodeStUser({ uin: targetUin }))
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

export function encodeFollowFamousReq(selfUin: string, targetUin: string): Uint8Array {
  const body: number[] = []
  writeBytesField(body, 1, encodeCommonExt())
  writeBytesField(body, 2, encodeStUser({ uin: targetUin }))
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

export function encodeAddFavReq(
  selfUin: string,
  unionIdBytes: Uint8Array,
  category?: string,
): Uint8Array {
  const body: number[] = []
  writeBytesField(body, 1, unionIdBytes)
  if (category?.trim()) writeStringField(body, 3, category.trim())
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

export function encodeApplyVisitReq(selfUin: string, hostUin: string, reason = ''): Uint8Array {
  const body: number[] = []
  writeBytesField(body, 1, encodeCommonExt())
  writeStringField(body, 2, '')
  writeStringField(body, 3, hostUin)
  if (reason) writeStringField(body, 4, reason)
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

export function encodeDeleteVisitReq(
  selfUin: string,
  hostUin: string,
  visitTime = 0,
  visitType = 0,
): Uint8Array {
  const body: number[] = []
  writeBytesField(body, 1, encodeCommonExt())
  writeStringField(body, 2, '')
  writeStringField(body, 3, hostUin)
  if (visitTime > 0) writeVarintField(body, 4, Math.trunc(visitTime))
  if (visitType) writeVarintField(body, 5, visitType)
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

export function encodeValidateQAReq(
  selfUin: string,
  hostUin: string,
  question: string,
  answer: string,
): Uint8Array {
  const qa: number[] = []
  writeStringField(qa, 1, question)
  writeStringField(qa, 2, answer)
  const body: number[] = []
  writeBytesField(body, 1, encodeCommonExt())
  writeStringField(body, 2, '')
  writeStringField(body, 3, hostUin)
  writeBytesField(body, 4, Uint8Array.from(qa))
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

export function encodeOpenQzoneReq(selfUin: string, source = 0): Uint8Array {
  const body: number[] = []
  writeVarintField(body, 1, source)
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

// ─── Extended Feed Readers & Memory ───

export function encodeGetTagFeedListReq(
  selfUin: string,
  tagId: string,
  attachInfo?: string,
): Uint8Array {
  const body: number[] = []
  writeBytesField(body, 1, encodeCommonExt())
  if (attachInfo?.trim()) writeStringField(body, 2, attachInfo.trim())
  writeStringField(body, 3, tagId)
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

export function decodeGetTagFeedListRsp(rspBytes: Uint8Array, filterAds = true) {
  const env = decodeQzoneV4Envelope(rspBytes)
  if (!env) return null
  if (env.retCode !== 0 && env.body.length === 0) {
    return { retCode: env.retCode, errMsg: env.errMsg, feeds: [] as QzoneFeedItem[], attachInfo: '', hasMore: false }
  }
  const fields = env.body.length > 0 ? parseProtoFields(env.body) : []
  if (!fields) return null
  const attachInfo = getFirstString(fields, 2)
  const feeds: QzoneFeedItem[] = []
  for (const f of fields) {
    if (f.field === 3 && f.bytes) {
      const item = decodeStFeed(f.bytes, filterAds)
      if (item) feeds.push(item)
    }
  }
  const hasFinish = getFirstVarint(fields, 4) === 1
  return {
    retCode: env.retCode,
    errMsg: env.errMsg,
    feeds,
    attachInfo,
    hasMore: !hasFinish && Boolean(attachInfo),
  }
}

export function encodeGetFriendFeedPageHeadReq(selfUin: string, attachInfo?: string): Uint8Array {
  const body: number[] = []
  writeBytesField(body, 1, encodeCommonExt())
  if (attachInfo?.trim()) writeStringField(body, 2, attachInfo.trim())
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

export function decodeGetFriendFeedPageHeadRsp(rspBytes: Uint8Array) {
  const env = decodeQzoneV4Envelope(rspBytes)
  if (!env) return null
  if (env.retCode !== 0 && env.body.length === 0) {
    return {
      retCode: env.retCode,
      errMsg: env.errMsg,
      visitorCount: 0,
      todayVisitorCount: 0,
      todayVisitors: [] as QzoneLikeUser[],
      attachInfo: '',
    }
  }
  const fields = env.body.length > 0 ? parseProtoFields(env.body) : []
  if (!fields) return null
  let visitorCount = 0
  let todayVisitorCount = 0
  const todayVisitors: QzoneLikeUser[] = []
  const visitorBytes = getFirstBytes(fields, 2)
  if (visitorBytes) {
    const vf = parseProtoFields(visitorBytes)
    if (vf) {
      visitorCount = getFirstVarint(vf, 1)
      todayVisitorCount = getFirstVarint(vf, 2)
      for (const f of vf) {
        if (f.field === 3 && f.bytes) {
          const u = decodeUser(f.bytes)
          if (u.uin) {
            todayVisitors.push({
              uin: u.uin,
              nickname: u.nickname || u.uin,
              avatarUrl: buildAvatarUrl(u.uin),
            })
          }
        }
      }
    }
  }
  return {
    retCode: env.retCode,
    errMsg: env.errMsg,
    visitorCount,
    todayVisitorCount,
    todayVisitors,
    attachInfo: getFirstString(fields, 5),
  }
}

export function encodeGetMemoryMomentsReq(
  selfUin: string,
  options?: { attachInfo?: string; date?: string },
): Uint8Array {
  const body: number[] = []
  writeBytesField(body, 1, encodeCommonExt())
  if (options?.attachInfo?.trim()) writeStringField(body, 2, options.attachInfo.trim())
  if (options?.date?.trim()) writeStringField(body, 3, options.date.trim())
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

export function decodeGetMemoryMomentsRsp(rspBytes: Uint8Array) {
  const env = decodeQzoneV4Envelope(rspBytes)
  if (!env) return null
  if (env.retCode !== 0 && env.body.length === 0) {
    return { retCode: env.retCode, errMsg: env.errMsg, feeds: [] as QzoneFeedItem[], attachInfo: '', hasMore: false }
  }
  const fields = env.body.length > 0 ? parseProtoFields(env.body) : []
  if (!fields) return null
  const feeds: QzoneFeedItem[] = []
  for (const f of fields) {
    if (f.field === 2 && f.bytes) {
      const mf = parseProtoFields(f.bytes)
      const feedBytes = mf ? getFirstBytes(mf, 1) : undefined
      const item = feedBytes ? decodeStFeed(feedBytes, false) : null
      if (item) feeds.push(item)
    }
  }
  const attachInfo = getFirstString(fields, 3)
  const hasMore = getFirstVarint(fields, 4) === 1 || Boolean(attachInfo)
  return { retCode: env.retCode, errMsg: env.errMsg, feeds, attachInfo, hasMore }
}

// ─── Extended Personal Album & Media Interactions ───

export function encodeSetTopAlbumReq(selfUin: string, albumId: string): Uint8Array {
  const body: number[] = []
  writeStringField(body, 1, albumId)
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

export function encodeMoveBatchMediaReq(
  selfUin: string,
  srcAlbumId: string,
  picIds: string[],
  dstAlbumId: string,
): Uint8Array {
  const body: number[] = []
  writeStringField(body, 1, srcAlbumId)
  for (const id of picIds) {
    if (id) writeStringField(body, 2, id)
  }
  writeStringField(body, 3, dstAlbumId)
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

export function encodeCloneBatchMediaReq(
  selfUin: string,
  srcAlbumId: string,
  mediaIds: string[],
  dstAlbumId: string,
  ownerUin: string,
): Uint8Array {
  const body: number[] = []
  writeStringField(body, 1, srcAlbumId)
  for (const id of mediaIds) {
    if (id) writeStringField(body, 2, id)
  }
  writeStringField(body, 3, dstAlbumId)
  writeBytesField(body, 4, encodeStUser({ uin: ownerUin }))
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

export function encodeEditBatchMediaReq(
  selfUin: string,
  albumId: string,
  items: QzoneEditAlbumMediaItem[],
  operations: number[] = [2],
): Uint8Array {
  const body: number[] = []
  writeStringField(body, 1, albumId)
  for (const op of operations) {
    writeVarintField(body, 2, op)
  }
  for (const item of items) {
    const ep: number[] = []
    writeStringField(ep, 1, item.lloc)
    if (item.name !== undefined) writeStringField(ep, 2, item.name)
    if (item.desc !== undefined) writeStringField(ep, 3, item.desc)
    if (item.shootTime && item.shootTime > 0) writeVarintField(ep, 4, Math.trunc(item.shootTime))
    writeBytesField(body, 3, Uint8Array.from(ep))
  }
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

export function encodeForwardAlbumReq(
  selfUin: string,
  albumId: string,
  ownerUin: string,
  options?: { coverUrl?: string; reason?: string },
): Uint8Array {
  const body: number[] = []
  writeStringField(body, 1, albumId)
  if (options?.coverUrl) writeStringField(body, 2, options.coverUrl)
  writeBytesField(body, 3, encodeStUser({ uin: ownerUin }))
  if (options?.reason) writeStringField(body, 4, options.reason)
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

export function encodeVerifyAlbumQuestionReq(
  selfUin: string,
  albumId: string,
  ownerUin: string,
  question: string,
  answer: string,
): Uint8Array {
  const qa: number[] = []
  writeStringField(qa, 1, question)
  writeStringField(qa, 2, answer)
  const body: number[] = []
  writeStringField(body, 1, albumId)
  writeBytesField(body, 2, Uint8Array.from(qa))
  writeBytesField(body, 3, encodeStUser({ uin: ownerUin }))
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

export function encodeGetPhotoOrVideoTabReq(
  selfUin: string,
  ownerUin: string,
  attachInfo?: string,
): Uint8Array {
  const body: number[] = []
  writeBytesField(body, 1, encodeStUser({ uin: ownerUin }))
  if (attachInfo?.trim()) writeStringField(body, 2, attachInfo.trim())
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

export function decodeGetPhotoTabRsp(rspBytes: Uint8Array) {
  const env = decodeQzoneV4Envelope(rspBytes)
  if (!env) return null
  if (env.retCode !== 0 && env.body.length === 0) {
    return {
      retCode: env.retCode,
      errMsg: env.errMsg,
      photos: [] as QzoneMediaItem[],
      photoCount: 0,
      videoCount: 0,
      attachInfo: '',
      hasMore: false,
    }
  }
  const fields = env.body.length > 0 ? parseProtoFields(env.body) : []
  if (!fields) return null
  const photos: QzoneMediaItem[] = []
  for (const f of fields) {
    if (f.field === 1 && f.bytes) {
      const m = decodeMediaItem(f.bytes)
      if (m) photos.push(m)
    }
  }
  const attachInfo = getFirstString(fields, 2)
  const hasMore = getFirstVarint(fields, 3) === 1 || Boolean(attachInfo)
  const photoCount = getFirstVarint(fields, 5)
  const videoCount = getFirstVarint(fields, 6)
  return {
    retCode: env.retCode,
    errMsg: env.errMsg,
    photos,
    photoCount: Math.max(photoCount, photos.length),
    videoCount,
    attachInfo,
    hasMore,
  }
}

export function decodeGetVideoTabRsp(rspBytes: Uint8Array) {
  const env = decodeQzoneV4Envelope(rspBytes)
  if (!env) return null
  if (env.retCode !== 0 && env.body.length === 0) {
    return {
      retCode: env.retCode,
      errMsg: env.errMsg,
      videos: [] as QzoneMediaItem[],
      videoCount: 0,
      attachInfo: '',
      hasMore: false,
    }
  }
  const fields = env.body.length > 0 ? parseProtoFields(env.body) : []
  if (!fields) return null
  const videoCount = getFirstVarint(fields, 1)
  const videos: QzoneMediaItem[] = []
  for (const f of fields) {
    if (f.field === 2 && f.bytes) {
      const m = decodeMediaItem(f.bytes)
      if (m) videos.push(m)
    }
  }
  const hasMore = getFirstVarint(fields, 3) === 1
  const attachInfo = getFirstString(fields, 4)
  return {
    retCode: env.retCode,
    errMsg: env.errMsg,
    videos,
    videoCount: Math.max(videoCount, videos.length),
    attachInfo,
    hasMore: hasMore || Boolean(attachInfo),
  }
}

export function encodeGetUserDiskQuotaReq(selfUin: string, scene = 1): Uint8Array {
  const body: number[] = []
  writeVarintField(body, 1, scene)
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

export function decodeGetUserDiskQuotaRsp(rspBytes: Uint8Array) {
  const env = decodeQzoneV4Envelope(rspBytes)
  if (!env) return null
  if (env.retCode !== 0 && env.body.length === 0) {
    return {
      retCode: env.retCode,
      errMsg: env.errMsg,
      diskUsed: 0,
      usedStatus: 0,
      topBarText: '',
      recycleHasData: false,
    }
  }
  const fields = env.body.length > 0 ? parseProtoFields(env.body) : []
  if (!fields) return null
  return {
    retCode: env.retCode,
    errMsg: env.errMsg,
    diskUsed: getFirstVarint(fields, 1),
    usedStatus: getFirstVarint(fields, 2),
    topBarText: getFirstString(fields, 3),
    recycleHasData: getFirstVarint(fields, 6) === 1,
  }
}

export function encodeGetAlbumMediaCommentsReq(
  selfUin: string,
  ownerUin: string,
  albumId: string,
  mediaId: string,
  batchId = 0,
  attachInfo?: string,
): Uint8Array {
  const body: number[] = []
  writeBytesField(body, 1, encodeStUser({ uin: ownerUin }))
  writeStringField(body, 2, albumId)
  if (batchId > 0) writeVarintField(body, 3, Math.trunc(batchId))
  writeStringField(body, 4, mediaId)
  if (attachInfo?.trim()) writeStringField(body, 5, attachInfo.trim())
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

export function decodeGetAlbumMediaCommentsRsp(rspBytes: Uint8Array) {
  const env = decodeQzoneV4Envelope(rspBytes)
  if (!env) return null
  if (env.retCode !== 0 && env.body.length === 0) {
    return { retCode: env.retCode, errMsg: env.errMsg, total: 0, comments: [] as QzoneCommentItem[], attachInfo: '', hasMore: false }
  }
  const fields = env.body.length > 0 ? parseProtoFields(env.body) : []
  if (!fields) return null
  let total = 0
  const comments: QzoneCommentItem[] = []
  const cellBytes = getFirstBytes(fields, 1)
  if (cellBytes) {
    const cc = parseProtoFields(cellBytes)
    if (cc) {
      total = getFirstVarint(cc, 1)
      for (const f of cc) {
        if (f.field === 2 && f.bytes) {
          const c = decodeCommentItem(f.bytes)
          if (c) comments.push(c)
        }
      }
    }
  }
  const hasMore = getFirstVarint(fields, 2) === 1
  const attachInfo = getFirstString(fields, 3)
  return {
    retCode: env.retCode,
    errMsg: env.errMsg,
    total: Math.max(total, comments.length),
    comments,
    attachInfo,
    hasMore: hasMore || Boolean(attachInfo),
  }
}

export function encodeAlbumMediaLikeReq(
  selfUin: string,
  albumId: string,
  mediaId: string,
  ownerUin: string,
  likeKey = '',
  likeType = 1,
): Uint8Array {
  const body: number[] = []
  writeStringField(body, 1, albumId)
  writeStringField(body, 2, mediaId)
  writeBytesField(body, 3, encodeStUser({ uin: ownerUin }))
  if (likeKey) writeStringField(body, 4, likeKey)
  writeVarintField(body, 5, likeType)
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

export function encodeAlbumMediaAddCommentReq(
  selfUin: string,
  albumId: string,
  mediaId: string,
  ownerUin: string,
  content: string,
  batchId = 0,
): Uint8Array {
  const body: number[] = []
  writeStringField(body, 1, albumId)
  writeStringField(body, 2, mediaId)
  if (batchId > 0) writeVarintField(body, 3, Math.trunc(batchId))
  writeBytesField(body, 4, encodeRichText(content))
  writeVarintField(body, 5, 1)
  writeBytesField(body, 6, encodeStUser({ uin: ownerUin }))
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

export function encodeAlbumMediaAddReplyReq(
  selfUin: string,
  albumId: string,
  mediaId: string,
  ownerUin: string,
  commentId: string,
  content: string,
  targetUin?: string,
  batchId = 0,
): Uint8Array {
  const body: number[] = []
  writeStringField(body, 1, albumId)
  writeStringField(body, 2, mediaId)
  if (batchId > 0) writeVarintField(body, 3, Math.trunc(batchId))
  writeStringField(body, 4, commentId)
  writeBytesField(body, 5, encodeRichText(content))
  writeVarintField(body, 6, 1)
  writeBytesField(body, 7, encodeStUser({ uin: ownerUin }))
  if (targetUin) writeBytesField(body, 9, encodeStUser({ uin: targetUin }))
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

export function encodeAlbumMediaDeleteCommentReq(
  selfUin: string,
  albumId: string,
  mediaId: string,
  ownerUin: string,
  commentId: string,
  batchId = 0,
): Uint8Array {
  const body: number[] = []
  writeStringField(body, 1, albumId)
  writeStringField(body, 2, mediaId)
  if (batchId > 0) writeVarintField(body, 3, Math.trunc(batchId))
  writeStringField(body, 4, commentId)
  writeVarintField(body, 5, 1)
  writeBytesField(body, 6, encodeStUser({ uin: ownerUin }))
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

export function encodeAlbumMediaDeleteReplyReq(
  selfUin: string,
  albumId: string,
  mediaId: string,
  ownerUin: string,
  commentId: string,
  replyId: string,
  batchId = 0,
): Uint8Array {
  const body: number[] = []
  writeStringField(body, 1, albumId)
  writeStringField(body, 2, mediaId)
  if (batchId > 0) writeVarintField(body, 3, Math.trunc(batchId))
  writeStringField(body, 4, commentId)
  writeStringField(body, 5, replyId)
  writeVarintField(body, 6, 1)
  writeBytesField(body, 7, encodeStUser({ uin: ownerUin }))
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

import type {
  QzoneAlbumInfo,
  QzoneCommentItem,
  QzoneFeedItem,
  QzoneFeedOrigin,
  QzoneLikeUser,
  QzoneMediaItem,
  QzoneMoodVisibility,
  QzoneReplyItem,
  QzoneSpaceVisibility,
  QzoneUploadedImage,
} from '../types/qzone'

export const QZONE_V4_CMDS = {
  GetPublicRecomFeeds: 'QzoneV4Service.trpc.qzone.feeds_reader.FeedsReader.GetPublicRecomFeeds',
  GetFriendFeeds: 'QzoneV4Service.trpc.qzone.feeds_reader.FeedsReader.GetFriendFeeds',
  GetMainPageFeeds: 'QzoneV4Service.trpc.qzone.feeds_reader.FeedsReader.GetMainPageFeeds',
  GetMainPageHead: 'QzoneV4Service.trpc.qzone.feeds_reader.FeedsReader.GetMainPageHead',
  GetShuoshuoList: 'QzoneV4Service.trpc.qzone.feeds_reader.FeedsReader.GetShuoshuoList',
  GetFeedDetail: 'QzoneV4Service.trpc.qzone.feeds_reader.FeedsReader.GetFeedDetail',
  GetComment: 'QzoneV4Service.trpc.qzone.feeds_reader.FeedsReader.GetComment',
  GetReplies: 'QzoneV4Service.trpc.qzone.feeds_reader.FeedsReader.GetReplies',
  PublishFeed: 'QzoneV4Service.trpc.qzone.feeds_writer.FeedsWriter.PublishFeed',
  DeleteFeed: 'QzoneV4Service.trpc.qzone.feeds_writer.FeedsWriter.DeleteFeed',
  ForwardFeed: 'QzoneV4Service.trpc.qzone.feeds_writer.FeedsWriter.ForwardFeed',
  SetTopFeed: 'QzoneV4Service.trpc.qzone.feeds_writer.FeedsWriter.SetTopFeed',
  UnsetTopFeed: 'QzoneV4Service.trpc.qzone.feeds_writer.FeedsWriter.UnsetTopFeed',
  SetFeedPrivate: 'QzoneV4Service.trpc.qzone.feeds_writer.FeedsWriter.SetFeedPrivate',
  SetShuoShuoRight: 'QzoneV4Service.trpc.qzone.feeds_writer.FeedsWriter.SetShuoShuoRight',
  DoLike: 'QzoneV4Service.trpc.qzone.interaction_writer.InteractionWriter.DoLike',
  UnLike: 'QzoneV4Service.trpc.qzone.interaction_writer.InteractionWriter.UnLike',
  AddComment: 'QzoneV4Service.trpc.qzone.interaction_writer.InteractionWriter.AddComment',
  DeleteComment: 'QzoneV4Service.trpc.qzone.interaction_writer.InteractionWriter.DeleteComment',
  AddReply: 'QzoneV4Service.trpc.qzone.interaction_writer.InteractionWriter.AddReply',
  DeleteReply: 'QzoneV4Service.trpc.qzone.interaction_writer.InteractionWriter.DeleteReply',
  SetSpecial: 'QzoneV4Service.trpc.qzone.interaction_writer.InteractionWriter.SetSpecial',
  RemoveSpecial: 'QzoneV4Service.trpc.qzone.interaction_writer.InteractionWriter.RemoveSpecial',
  GetAlbumList: 'QzoneV4Service.trpc.qzone.media_commreader.MediaCommReader.GetAlbumList',
  GetAlbumMediaList: 'QzoneV4Service.trpc.qzone.media_commreader.MediaCommReader.GetAlbumMediaList',
  CreateAlbum: 'QzoneV4Service.trpc.qzone.media_commwriter.MediaCommWriter.CreateAlbum',
  EditAlbum: 'QzoneV4Service.trpc.qzone.media_commwriter.MediaCommWriter.EditAlbum',
  DeleteAlbum: 'QzoneV4Service.trpc.qzone.media_commwriter.MediaCommWriter.DeleteAlbum',
  DeleteAlbumMedia: 'QzoneV4Service.trpc.qzone.media_commwriter.MediaCommWriter.DeleteAlbumMedia',
  GetQzoneRightMix: 'QzoneV3Service.trpc.qzone.rightaccess.Right.GetQzoneRightMix',
  SetQzoneRightFlag: 'QzoneV3Service.trpc.qzone.rightaccess.RightWriter.SetQzoneRightFlag',
  SetQzoneRightListMix: 'QzoneV3Service.trpc.qzone.rightaccess.RightWriter.SetQzoneRightListMix',
  SetUncare: 'QzoneV4Service.trpc.qzone.interaction_writer.InteractionWriter.SetUncare',
  HideSingleFeed: 'QzoneV4Service.trpc.qzone.interaction_writer.InteractionWriter.HideSingleFeed',
  Block: 'QzoneV4Service.trpc.qzone.interaction_writer.InteractionWriter.Block',
  FollowFamous: 'QzoneV4Service.trpc.qzone.interaction_writer.InteractionWriter.FollowFamous',
  UnfollowFamous: 'QzoneV4Service.trpc.qzone.interaction_writer.InteractionWriter.UnfollowFamous',
  AddFav: 'QzoneV4Service.trpc.qzone.feeds_writer.FeedsWriter.AddFav',
  ApplyVisit: 'QzoneV4Service.trpc.qzone.feeds_writer.FeedsWriter.ApplyVisit',
  DeleteVisit: 'QzoneV4Service.trpc.qzone.feeds_writer.FeedsWriter.DeleteVisit',
  ValidateQA: 'QzoneV4Service.trpc.qzone.feeds_writer.FeedsWriter.ValidateQA',
  OpenQzone: 'QzoneV4Service.trpc.qzone.user_setting.UserSetting.OpenQzone',
  GetTagFeedList: 'QzoneV4Service.trpc.qzone.feeds_reader.FeedsReader.GetTagFeedList',
  GetFriendFeedPageHead: 'QzoneV4Service.trpc.qzone.feeds_reader.FeedsReader.GetFriendFeedPageHead',
  GetMemoryMoments: 'QzoneV4Service.trpc.qzone.memory_moment.MemoryMoment.GetClientMemoryMomentList',
  SetTopAlbum: 'QzoneV4Service.trpc.qzone.media_commwriter.MediaCommWriter.SetTopAlbum',
  MoveBatchMedia: 'QzoneV4Service.trpc.qzone.media_commwriter.MediaCommWriter.MoveBatchMedia',
  CloneBatchMedia: 'QzoneV4Service.trpc.qzone.media_commwriter.MediaCommWriter.CloneBatchMedia',
  EditBatchMedia: 'QzoneV4Service.trpc.qzone.media_commwriter.MediaCommWriter.EditBatchMedia',
  ForwardAlbumToQzone: 'QzoneV4Service.trpc.qzone.media_commwriter.MediaCommWriter.ForwardAlbumToQzone',
  VerifyAlbumQuestion: 'QzoneV4Service.trpc.qzone.media_commwriter.MediaCommWriter.VerifyAlbumQuestion',
  GetPhotoTab: 'QzoneV4Service.trpc.qzone.media_commreader.MediaCommReader.GetPhotoTab',
  GetVideoTab: 'QzoneV4Service.trpc.qzone.media_commreader.MediaCommReader.GetVideoTab',
  GetUserDiskQuota: 'QzoneV4Service.trpc.qzone.media_commreader.MediaCommReader.GetUserDiskQuota',
  GetAlbumMediaComments: 'QzoneV4Service.trpc.qzone.media_commreader.MediaCommReader.GetCommentList',
  AlbumMediaDoLike: 'QzoneV4Service.trpc.qzone.media_commwriter.MediaCommWriter.DoLike',
  AlbumMediaUnLike: 'QzoneV4Service.trpc.qzone.media_commwriter.MediaCommWriter.UnLike',
  AlbumMediaAddComment: 'QzoneV4Service.trpc.qzone.media_commwriter.MediaCommWriter.AddComment',
  AlbumMediaDeleteComment: 'QzoneV4Service.trpc.qzone.media_commwriter.MediaCommWriter.DeleteComment',
  AlbumMediaAddReply: 'QzoneV4Service.trpc.qzone.media_commwriter.MediaCommWriter.AddReply',
  AlbumMediaDeleteReply: 'QzoneV4Service.trpc.qzone.media_commwriter.MediaCommWriter.DeleteReply',
} as const

export const QZONE_V4_GET_PUBLIC_RECOM_CMD = QZONE_V4_CMDS.GetPublicRecomFeeds
export const QZONE_V4_GET_FEED_DETAIL_CMD = QZONE_V4_CMDS.GetFeedDetail

const QZONE_QUA = 'V1_AND_SQ_9.2.85_13860_YYB_D'
const QZONE_DEVICE_INFO =
  'm=M2012K11AC&o=14&a=34&sd=0&c64=1&sc=1&p=1080*2400&f=Xiaomi&sharpP=1&n=wifi&support_xsj_live=true&client_mod=default&coordtype=0&timezone=+8,id:Asia/Shanghai&is_teenager_mod=0&is_care_mod=0&feeds_new_style=1&feed_in_tab=0'
const PUBLIC_RECOM_REFER = 'mqzone://arouse/publicrecommend/feeds?source=12'
const QZONE_FEED_REFER = 'mqzone://arouse/activefeed'

let envelopeSeq = 1

function nextSeq(): number {
  envelopeSeq = (envelopeSeq % 0x7fff_ff00) + 1
  return envelopeSeq
}

interface ProtoField {
  field: number
  wire: number
  varint?: bigint
  fixed32?: number
  fixed64?: bigint
  bytes?: Uint8Array
}

function encodeVarint(value: number | bigint): number[] {
  let v = typeof value === 'bigint' ? value : BigInt(value)
  if (v < 0n) v = BigInt.asUintN(64, v)
  const out: number[] = []
  while (v >= 0x80n) {
    out.push(Number((v & 0x7fn) | 0x80n))
    v >>= 7n
  }
  out.push(Number(v))
  return out
}

export function writeVarintField(buf: number[], field: number, value: number | bigint): void {
  buf.push(...encodeVarint((field << 3) | 0))
  buf.push(...encodeVarint(value))
}

export function writeBytesField(buf: number[], field: number, bytes: Uint8Array): void {
  buf.push(...encodeVarint((field << 3) | 2))
  buf.push(...encodeVarint(bytes.length))
  for (let i = 0; i < bytes.length; i++) {
    buf.push(bytes[i]!)
  }
}

export function writeStringField(buf: number[], field: number, text: string): void {
  writeBytesField(buf, field, Buffer.from(text, 'utf8'))
}

function readVarintAt(buf: Uint8Array, offset: number): { value: bigint; next: number } | null {
  let val = 0n
  let shift = 0n
  let i = offset
  while (i < buf.length && shift <= 63n) {
    const b = BigInt(buf[i]!)
    i++
    val |= (b & 0x7fn) << shift
    if ((b & 0x80n) === 0n) return { value: val, next: i }
    shift += 7n
  }
  return null
}

export function parseProtoFields(buf: Uint8Array): ProtoField[] | null {
  const fields: ProtoField[] = []
  let i = 0
  while (i < buf.length) {
    const tag = readVarintAt(buf, i)
    if (!tag) return null
    i = tag.next
    const field = Number(tag.value >> 3n)
    const wire = Number(tag.value & 7n)
    if (field <= 0) return null

    if (wire === 0) {
      const v = readVarintAt(buf, i)
      if (!v) return null
      i = v.next
      fields.push({ field, wire, varint: v.value })
    } else if (wire === 1) {
      if (i + 8 > buf.length) return null
      let val = 0n
      for (let b = 0; b < 8; b++) {
        val |= BigInt(buf[i + b]!) << BigInt(b * 8)
      }
      i += 8
      fields.push({ field, wire, fixed64: val })
    } else if (wire === 2) {
      const lenVar = readVarintAt(buf, i)
      if (!lenVar) return null
      const len = Number(lenVar.value)
      i = lenVar.next
      if (!Number.isSafeInteger(len) || len < 0 || i + len > buf.length) return null
      fields.push({ field, wire, bytes: buf.subarray(i, i + len) })
      i += len
    } else if (wire === 5) {
      if (i + 4 > buf.length) return null
      const fixed32 = (buf[i]! | (buf[i + 1]! << 8) | (buf[i + 2]! << 16) | (buf[i + 3]! << 24)) >>> 0
      i += 4
      fields.push({ field, wire, fixed32 })
    } else {
      return null
    }
  }
  return fields
}

function bytesToUtf8(bytes: Uint8Array | undefined): string {
  return bytes ? Buffer.from(bytes).toString('utf8') : ''
}

export function getFirstBytes(fields: ProtoField[], num: number): Uint8Array | undefined {
  return fields.find(f => f.field === num && f.bytes)?.bytes
}

export function getFirstString(fields: ProtoField[], num: number): string {
  return bytesToUtf8(getFirstBytes(fields, num)).trim()
}

export function getFirstVarint(fields: ProtoField[], num: number): number {
  const v = fields.find(f => f.field === num && f.varint !== undefined)?.varint
  if (v === undefined) return 0
  return Number(BigInt.asIntN(64, v))
}

export function buildAvatarUrl(uin: string): string {
  const clean = uin.trim()
  if (!/^\d+$/.test(clean) || clean === '0') return ''
  return `https://q1.qlogo.cn/g?b=qq&nk=${clean}&s=100`
}

function encodeMapEntry(key: string, value: string): Uint8Array {
  const buf: number[] = []
  writeStringField(buf, 1, key)
  writeStringField(buf, 2, value)
  return Uint8Array.from(buf)
}

export function encodeCommonExt(refer = QZONE_FEED_REFER, entries?: Record<string, string>): Uint8Array {
  const buf: number[] = []
  if (refer) writeBytesField(buf, 1, encodeMapEntry('refer', refer))
  if (entries) {
    for (const [k, v] of Object.entries(entries)) {
      writeBytesField(buf, 1, encodeMapEntry(k, v))
    }
  }
  return Uint8Array.from(buf)
}

export function encodeStUser(info: { uin?: string; uid?: string; nickname?: string }): Uint8Array {
  const buf: number[] = []
  if (info.uid) writeStringField(buf, 1, info.uid)
  if (info.nickname) writeStringField(buf, 2, info.nickname)
  if (info.uin) writeStringField(buf, 13, info.uin)
  return Uint8Array.from(buf)
}

export function encodeUnionId(info: { uin?: string; feedId: string; ufKey?: string }): Uint8Array {
  const buf: number[] = []
  if (info.ufKey) writeStringField(buf, 1, info.ufKey)
  else if (info.uin) writeStringField(buf, 1, `${info.uin}_${info.feedId}`)
  writeStringField(buf, 2, info.feedId)
  writeStringField(buf, 3, info.feedId)
  return Uint8Array.from(buf)
}

export function encodeRichText(content: string): Uint8Array {
  const buf: number[] = []
  writeVarintField(buf, 1, 0)
  writeStringField(buf, 2, content)
  return Uint8Array.from(buf)
}

function visibilityToRightFlag(visibility: QzoneMoodVisibility = 'public'): number {
  switch (visibility) {
    case 'friends': return 2
    case 'private': return 5
    case 'public':
    default:
      return 1
  }
}

export function encodeQzoneRight(visibility: QzoneMoodVisibility = 'public', uins?: string[]): Uint8Array {
  const buf: number[] = []
  writeVarintField(buf, 1, visibilityToRightFlag(visibility))
  if (uins) {
    for (const uin of uins) {
      if (uin) writeStringField(buf, 2, uin)
    }
  }
  return Uint8Array.from(buf)
}

function encodeStImageFromUpload(img: QzoneUploadedImage): Uint8Array {
  const photoUrl: number[] = []
  writeStringField(photoUrl, 1, img.url)
  if (img.width > 0) writeVarintField(photoUrl, 2, img.width)
  if (img.height > 0) writeVarintField(photoUrl, 3, img.height)
  const photoUrlBytes = Uint8Array.from(photoUrl)

  const specEntry: number[] = []
  writeVarintField(specEntry, 1, 1)
  writeBytesField(specEntry, 2, photoUrlBytes)

  const stImage: number[] = []
  if (img.sloc) writeStringField(stImage, 2, img.sloc)
  if (img.lloc) writeStringField(stImage, 3, img.lloc)
  writeBytesField(stImage, 4, Uint8Array.from(specEntry))
  writeBytesField(stImage, 5, photoUrlBytes)
  return Uint8Array.from(stImage)
}

function encodeStMediaFromUpload(img: QzoneUploadedImage, batchId: number, uploadTime: number): Uint8Array {
  const buf: number[] = []
  writeVarintField(buf, 1, 0) // image
  writeBytesField(buf, 2, encodeStImageFromUpload(img))
  if (batchId > 0) writeVarintField(buf, 7, batchId)
  if (uploadTime > 0) writeVarintField(buf, 8, uploadTime)
  return Uint8Array.from(buf)
}

/** Wraps an inner protobuf body in the QzoneV4Service tRPC request envelope (fc-appid=101). */
export function encodeQzoneV4Envelope(innerBody: Uint8Array, selfUin: string): Uint8Array {
  const out: number[] = []
  const seq = nextSeq()
  const rand = Math.floor(1000 + Math.random() * 9000)
  const traceId = `${selfUin || '0'}_${Date.now()}_${rand}`

  writeVarintField(out, 1, seq)
  writeStringField(out, 2, QZONE_QUA)
  writeStringField(out, 3, QZONE_DEVICE_INFO)
  writeBytesField(out, 4, innerBody)
  writeStringField(out, 5, traceId)
  writeBytesField(out, 10, encodeMapEntry('fc-appid', '101'))
  return Uint8Array.from(out)
}

export interface DecodedQzoneV4Envelope {
  seq: number
  retCode: number
  errMsg: string
  body: Uint8Array
}

export function decodeQzoneV4Envelope(data: Uint8Array): DecodedQzoneV4Envelope | null {
  if (!data || data.length === 0) return null
  const fields = parseProtoFields(data)
  if (!fields) return null
  return {
    seq: getFirstVarint(fields, 1),
    retCode: getFirstVarint(fields, 2),
    errMsg: getFirstString(fields, 3),
    body: getFirstBytes(fields, 4) ?? new Uint8Array(0),
  }
}

// ─── Shared decoders ───

export function decodeUser(bytes: Uint8Array | undefined): { uin: string; nickname: string } {
  if (!bytes || bytes.length === 0) return { uin: '', nickname: '' }
  const fields = parseProtoFields(bytes)
  if (!fields) return { uin: '', nickname: '' }
  const nickname = getFirstString(fields, 2)
  const uin = getFirstString(fields, 13) || getFirstString(fields, 1)
  return { uin, nickname }
}

function decodeRichTextSegments(fields: ProtoField[], fieldNum: number): string {
  const parts: string[] = []
  for (const f of fields) {
    if (f.field !== fieldNum || !f.bytes) continue
    const sf = parseProtoFields(f.bytes)
    if (!sf) continue
    const text = bytesToUtf8(getFirstBytes(sf, 2))
    if (text) parts.push(text)
  }
  return parts.join('').trim()
}

function decodePhotoSpecUrl(bytes: Uint8Array | undefined): { url: string; width: number; height: number } | null {
  if (!bytes || bytes.length === 0) return null
  const fields = parseProtoFields(bytes)
  if (!fields) return null
  const url = getFirstString(fields, 1)
  if (!url || !/^https?:\/\//i.test(url)) return null
  return {
    url,
    width: getFirstVarint(fields, 2),
    height: getFirstVarint(fields, 3),
  }
}

function decodeStImage(bytes: Uint8Array | undefined): {
  thumbUrl: string
  originUrl: string
  width: number
  height: number
  lloc?: string
} | null {
  if (!bytes || bytes.length === 0) return null
  const pf = parseProtoFields(bytes)
  if (!pf) return null

  const lloc = getFirstString(pf, 3) || undefined
  const specs = new Map<number, { url: string; width: number; height: number }>()
  for (const f of pf) {
    if (f.field === 4 && f.bytes) {
      const sp = parseProtoFields(f.bytes)
      if (sp) {
        const specType = getFirstVarint(sp, 1)
        const pic = decodePhotoSpecUrl(getFirstBytes(sp, 2))
        if (pic) specs.set(specType, pic)
      }
    }
  }
  const cur = decodePhotoSpecUrl(getFirstBytes(pf, 5))
  const origin = specs.get(1) ?? specs.get(5) ?? cur ?? specs.get(6)
  const thumb = specs.get(5) ?? cur ?? specs.get(6) ?? specs.get(1)
  if (origin || thumb) {
    return {
      thumbUrl: thumb?.url || origin?.url || '',
      originUrl: origin?.url || thumb?.url || '',
      width: origin?.width || thumb?.width || 0,
      height: origin?.height || thumb?.height || 0,
      lloc,
    }
  }

  const direct = decodePhotoSpecUrl(bytes)
  if (direct) {
    return {
      thumbUrl: direct.url,
      originUrl: direct.url,
      width: direct.width,
      height: direct.height,
      lloc,
    }
  }
  return null
}

function findHttpUrlInFields(fields: ProtoField[], excludeUrls: Set<string>): string {
  for (const f of fields) {
    if (!f.bytes || f.bytes.length < 8) continue
    const s = bytesToUtf8(f.bytes).trim()
    if (/^https?:\/\//i.test(s) && !excludeUrls.has(s)) return s
    const sub = parseProtoFields(f.bytes)
    if (sub) {
      for (const sf of sub) {
        if (!sf.bytes || sf.bytes.length < 8) continue
        const ss = bytesToUtf8(sf.bytes).trim()
        if (/^https?:\/\//i.test(ss) && !excludeUrls.has(ss)) return ss
      }
    }
  }
  return ''
}

export function decodeMediaItem(bytes: Uint8Array): QzoneMediaItem | null {
  const fields = parseProtoFields(bytes)
  if (!fields) return null
  const mediaType = getFirstVarint(fields, 1)
  const photoBytes = getFirstBytes(fields, 2)
  const videoBytes = getFirstBytes(fields, 3)

  let thumbUrl = ''
  let originUrl = ''
  let width = 0
  let height = 0
  let lloc: string | undefined

  const photo = decodeStImage(photoBytes)
  if (photo) {
    thumbUrl = photo.thumbUrl
    originUrl = photo.originUrl
    width = photo.width
    height = photo.height
    lloc = photo.lloc
  }

  let videoUrl = ''
  let duration = 0
  if (videoBytes) {
    const vf = parseProtoFields(videoBytes)
    if (vf) {
      if (!thumbUrl) {
        const coverPic = decodeStImage(getFirstBytes(vf, 3))
          ?? decodeStImage(getFirstBytes(vf, 4))
          ?? (() => {
            for (const f of vf) {
              if (!f.bytes) continue
              const parsed = decodeStImage(f.bytes)
              if (parsed) return parsed
            }
            return null
          })()
        if (coverPic) {
          thumbUrl = coverPic.thumbUrl
          originUrl = originUrl || coverPic.originUrl
          width = width || coverPic.width
          height = height || coverPic.height
        }
      }
      const exclude = new Set<string>([thumbUrl, originUrl].filter(Boolean))
      const directCandidate = getFirstString(vf, 2) || getFirstString(vf, 1)
      if (/^https?:\/\//i.test(directCandidate) && !exclude.has(directCandidate)) {
        videoUrl = directCandidate
      } else {
        videoUrl = findHttpUrlInFields(vf, exclude)
      }
      duration = getFirstVarint(vf, 6) || getFirstVarint(vf, 5)
      if (!width) width = getFirstVarint(vf, 4)
      if (!height) height = getFirstVarint(vf, 5)
    }
  }

  if (!thumbUrl && !originUrl && !videoUrl) return null

  return {
    type: mediaType === 1 || Boolean(videoUrl) ? 'video' : 'image',
    thumbUrl: thumbUrl || originUrl,
    originUrl: originUrl || thumbUrl,
    width,
    height,
    ...(lloc ? { lloc } : {}),
    videoUrl: videoUrl || undefined,
    duration: duration || undefined,
  }
}

export function decodeReplyItem(bytes: Uint8Array): QzoneReplyItem | null {
  const fields = parseProtoFields(bytes)
  if (!fields) return null
  const id = getFirstString(fields, 1)
  const author = decodeUser(getFirstBytes(fields, 2))
  const content = decodeRichTextSegments(fields, 3)
  const createdAt = getFirstVarint(fields, 4)
  const target = decodeUser(getFirstBytes(fields, 6))

  let likeCount = 0
  let isLiked = false
  const likeBytes = getFirstBytes(fields, 7)
  if (likeBytes) {
    const lf = parseProtoFields(likeBytes)
    if (lf) {
      likeCount = getFirstVarint(lf, 2)
      isLiked = getFirstVarint(lf, 3) === 1
    }
  }

  if (!content && !author.nickname && !id) return null

  return {
    id: id || `${author.uin}_${createdAt}`,
    uin: author.uin,
    nickname: author.nickname || author.uin || '匿名',
    avatarUrl: buildAvatarUrl(author.uin),
    targetUin: target.uin || undefined,
    targetNickname: target.nickname || undefined,
    content,
    createdAt,
    likeCount,
    isLiked,
  }
}

function extractCommentImages(fields: ProtoField[]): string[] {
  const urls: string[] = []
  for (const f of fields) {
    if ((f.field !== 7 && f.field !== 8 && f.field !== 11) || !f.bytes) continue
    const sub = parseProtoFields(f.bytes)
    if (!sub) continue
    const media = decodeMediaItem(f.bytes)
    if (media?.thumbUrl) {
      urls.push(media.thumbUrl)
      continue
    }
    const direct = decodePhotoSpecUrl(f.bytes) ?? decodePhotoSpecUrl(getFirstBytes(sub, 5))
    if (direct?.url) urls.push(direct.url)
  }
  return urls
}

export function decodeCommentItem(bytes: Uint8Array): QzoneCommentItem | null {
  const fields = parseProtoFields(bytes)
  if (!fields) return null
  const id = getFirstString(fields, 1)
  const author = decodeUser(getFirstBytes(fields, 2))
  const content = decodeRichTextSegments(fields, 3)
  const createdAt = getFirstVarint(fields, 4)

  const replies: QzoneReplyItem[] = []
  for (const f of fields) {
    if (f.field === 5 && f.bytes) {
      const rep = decodeReplyItem(f.bytes)
      if (rep) replies.push(rep)
    }
  }

  let likeCount = 0
  let isLiked = false
  const likeBytes = getFirstBytes(fields, 9)
  if (likeBytes) {
    const lf = parseProtoFields(likeBytes)
    if (lf) {
      likeCount = getFirstVarint(lf, 2)
      isLiked = getFirstVarint(lf, 3) === 1
    }
  }

  const images = extractCommentImages(fields)
  if (!content && images.length === 0 && replies.length === 0 && !id) return null

  return {
    id: id || `${author.uin}_${createdAt}`,
    uin: author.uin,
    nickname: author.nickname || author.uin || '匿名',
    avatarUrl: buildAvatarUrl(author.uin),
    content,
    createdAt,
    likeCount,
    isLiked,
    images,
    replies,
  }
}

export function decodeStFeed(feedBytes: Uint8Array, filterAds: boolean): QzoneFeedItem | null {
  const fields = parseProtoFields(feedBytes)
  if (!fields) return null

  // field 24 = cell_ad
  if (filterAds && getFirstBytes(fields, 24)) return null

  const commonBytes = getFirstBytes(fields, 1)
  const commonFields = commonBytes ? parseProtoFields(commonBytes) : null
  if (!commonFields) return null
  const appid = getFirstVarint(commonFields, 1) || 311
  const createdAt = getFirstVarint(commonFields, 3)
  const feedUrl = getFirstString(commonFields, 5)
  const unionIdBytes = getFirstBytes(commonFields, 15)
  let feedId = getFirstString(commonFields, 4) || getFirstString(commonFields, 21)
  if (!feedId && unionIdBytes) {
    const uf = parseProtoFields(unionIdBytes)
    if (uf) {
      feedId = getFirstString(uf, 3) || getFirstString(uf, 2)
    }
  }
  if (!feedId && !unionIdBytes) return null

  let uin = ''
  let nickname = ''
  const cellUserBytes = getFirstBytes(fields, 2)
  if (cellUserBytes) {
    const cu = parseProtoFields(cellUserBytes)
    if (cu) {
      const u = decodeUser(getFirstBytes(cu, 1))
      uin = u.uin
      nickname = u.nickname
    }
  }
  if (!uin && filterAds) return null

  let content = ''
  const cellSummaryBytes = getFirstBytes(fields, 4)
  if (cellSummaryBytes) {
    const cs = parseProtoFields(cellSummaryBytes)
    if (cs) content = decodeRichTextSegments(cs, 1)
  }

  const media: QzoneMediaItem[] = []
  const cellMediaBytes = getFirstBytes(fields, 5)
  if (cellMediaBytes) {
    const cm = parseProtoFields(cellMediaBytes)
    if (cm) {
      for (const f of cm) {
        if (f.field === 1 && f.bytes) {
          const item = decodeMediaItem(f.bytes)
          if (item) media.push(item)
        }
      }
    }
  }

  let commentCount = 0
  const comments: QzoneCommentItem[] = []
  const cellCommentBytes = getFirstBytes(fields, 7)
  if (cellCommentBytes) {
    const cc = parseProtoFields(cellCommentBytes)
    if (cc) {
      commentCount = getFirstVarint(cc, 1)
      for (const f of cc) {
        if (f.field === 2 && f.bytes) {
          const cmt = decodeCommentItem(f.bytes)
          if (cmt) comments.push(cmt)
        }
      }
    }
  }

  let likeCount = 0
  let isLiked = false
  let likeKey = ''
  const likeUsers: QzoneLikeUser[] = []
  const cellLikeBytes = getFirstBytes(fields, 8)
  if (cellLikeBytes) {
    const cl = parseProtoFields(cellLikeBytes)
    if (cl) {
      likeCount = getFirstVarint(cl, 1)
      isLiked = getFirstVarint(cl, 2) === 1
      likeKey = getFirstString(cl, 4)
      for (const f of cl) {
        if (f.field === 3 && f.bytes) {
          const lm = parseProtoFields(f.bytes)
          const lu = lm ? decodeUser(getFirstBytes(lm, 1)) : { uin: '', nickname: '' }
          if (lu.uin) {
            likeUsers.push({
              uin: lu.uin,
              nickname: lu.nickname || lu.uin,
              avatarUrl: buildAvatarUrl(lu.uin),
            })
          }
        }
      }
    }
  }

  let viewCount = 0
  const cellVisitorBytes = getFirstBytes(fields, 11)
  if (cellVisitorBytes) {
    const cv = parseProtoFields(cellVisitorBytes)
    if (cv) viewCount = getFirstVarint(cv, 1)
  }

  let deviceName = ''
  const cellTailBytes = getFirstBytes(fields, 13) ?? getFirstBytes(fields, 17)
  if (cellTailBytes) {
    const ct = parseProtoFields(cellTailBytes)
    if (ct) deviceName = getFirstString(ct, 1)
  }

  let forwarded: QzoneFeedOrigin | undefined
  const originBytes = getFirstBytes(fields, 15)
  if (originBytes) {
    const of = parseProtoFields(originBytes)
    if (of) {
      const oc = getFirstBytes(of, 1)
      const ocFields = oc ? parseProtoFields(oc) : null
      const oFeedId = ocFields ? (getFirstString(ocFields, 4) || getFirstString(ocFields, 21)) : ''
      const ou = getFirstBytes(of, 2)
      const ouFields = ou ? parseProtoFields(ou) : null
      const oUser = ouFields ? decodeUser(getFirstBytes(ouFields, 1)) : { uin: '', nickname: '' }
      const os = getFirstBytes(of, 4)
      const osFields = os ? parseProtoFields(os) : null
      const oContent = osFields ? decodeRichTextSegments(osFields, 1) : ''
      const oMedia: QzoneMediaItem[] = []
      const om = getFirstBytes(of, 5)
      if (om) {
        const omFields = parseProtoFields(om)
        if (omFields) {
          for (const f of omFields) {
            if (f.field === 1 && f.bytes) {
              const item = decodeMediaItem(f.bytes)
              if (item) oMedia.push(item)
            }
          }
        }
      }
      if (oFeedId || oContent || oMedia.length > 0) {
        forwarded = {
          feedId: oFeedId,
          uin: oUser.uin,
          nickname: oUser.nickname || oUser.uin,
          content: oContent,
          media: oMedia,
        }
      }
    }
  }

  let shareCount = 0
  const cellFwdBytes = getFirstBytes(fields, 20)
  if (cellFwdBytes) {
    const cf = parseProtoFields(cellFwdBytes)
    if (cf) shareCount = getFirstVarint(cf, 1)
  }

  const recomInfoBytes = getFirstBytes(fields, 32)

  let badgeText = ''
  let badgeKind: 'recom' | 'contrib' | 'none' = 'none'
  let category = ''
  const cellPublicBytes = getFirstBytes(fields, 33)
  if (cellPublicBytes) {
    const cp = parseProtoFields(cellPublicBytes)
    if (cp) {
      const archiveWrap = getFirstBytes(cp, 4)
      if (archiveWrap) {
        const aw = parseProtoFields(archiveWrap)
        const archiveInfo = aw ? getFirstBytes(aw, 2) : undefined
        if (archiveInfo) {
          const ai = parseProtoFields(archiveInfo)
          if (ai) {
            const status = getFirstVarint(ai, 1)
            const statusName = getFirstString(ai, 2)
            const tagInfo = getFirstBytes(ai, 4)
            if (tagInfo) {
              const ti = parseProtoFields(tagInfo)
              if (ti) badgeText = getFirstString(ti, 2)
            }
            if (status === 102 || statusName.includes('CONTRIBUTION') || badgeText.includes('投稿')) {
              badgeKind = 'contrib'
              if (!badgeText) badgeText = '主动投稿'
            } else if (status === 2 || statusName === 'ARCHIVED' || badgeText) {
              badgeKind = 'recom'
              if (!badgeText) badgeText = '好友爱看'
            }
          }
        }
      }
      const catJson = getFirstString(cp, 10)
      if (catJson.startsWith('{')) {
        try {
          const parsed = JSON.parse(catJson) as Record<string, unknown>
          const lv2 = typeof parsed.content_category_lv2 === 'string' ? parsed.content_category_lv2.trim() : ''
          const lv1 = typeof parsed.content_category_lv1 === 'string' ? parsed.content_category_lv1.trim() : ''
          category = lv2 || lv1
        } catch {}
      }
    }
  }

  const resolvedUrl = feedUrl || (uin && feedId ? `https://user.qzone.qq.com/${uin}/mood/${feedId}` : '')

  return {
    feedId,
    appid,
    uin,
    nickname: nickname || uin || '匿名',
    avatarUrl: buildAvatarUrl(uin),
    createdAt,
    feedUrl: resolvedUrl,
    deviceName,
    content,
    media,
    viewCount,
    likeCount,
    isLiked,
    likeKey: likeKey || resolvedUrl,
    likeUsers,
    commentCount: Math.max(commentCount, comments.length),
    shareCount,
    badgeText,
    badgeKind,
    category,
    comments,
    ...(forwarded ? { forwarded } : {}),
    unionIdBase64: unionIdBytes ? Buffer.from(unionIdBytes).toString('base64') : '',
    recomInfoBase64: recomInfoBytes ? Buffer.from(recomInfoBytes).toString('base64') : '',
  }
}

function decodeClientFeed(clientFeedBytes: Uint8Array, filterAds: boolean): QzoneFeedItem | null {
  const stFields = parseProtoFields(clientFeedBytes)
  if (!stFields) return null
  const feedBytes = getFirstBytes(stFields, 1)
  if (!feedBytes) return null
  return decodeStFeed(feedBytes, filterAds)
}

export function decodeAlbumInfo(bytes: Uint8Array): QzoneAlbumInfo | null {
  const fields = parseProtoFields(bytes)
  if (!fields) return null
  const albumId = getFirstString(fields, 1)
  const ownerUin = getFirstString(fields, 2)
  const name = getFirstString(fields, 3)
  if (!albumId && !name) return null
  const desc = getFirstString(fields, 4)
  const createTime = getFirstVarint(fields, 5)
  const modifyTime = getFirstVarint(fields, 6)
  const lastUploadTime = getFirstVarint(fields, 7)
  const mediaCount = getFirstVarint(fields, 8)
  const coverBytes = getFirstBytes(fields, 9)
  const coverMedia = coverBytes ? decodeMediaItem(coverBytes) : null
  const creator = decodeUser(getFirstBytes(fields, 10))
  return {
    albumId,
    ownerUin: ownerUin || creator.uin,
    name,
    desc,
    createTime,
    modifyTime,
    lastUploadTime,
    mediaCount,
    coverUrl: coverMedia?.originUrl || coverMedia?.thumbUrl || '',
    creatorUin: creator.uin || ownerUin,
    creatorNickname: creator.nickname || creator.uin || ownerUin,
  }
}

// ─── 1. FeedsReader encoders & decoders ───

export function encodeGetPublicRecomFeedsReq(
  selfUin: string,
  options?: { attachInfo?: string; refreshId?: string },
): { packet: Uint8Array; refreshId: string } {
  const refreshId = (options?.refreshId || '').trim() || `${selfUin || '0'}_${Date.now()}`
  const body: number[] = []
  writeBytesField(body, 1, encodeCommonExt(PUBLIC_RECOM_REFER))
  if (options?.attachInfo?.trim()) writeStringField(body, 2, options.attachInfo.trim())
  writeStringField(body, 7, refreshId)
  writeVarintField(body, 11, 0)
  writeVarintField(body, 12, 0)
  return { packet: encodeQzoneV4Envelope(Uint8Array.from(body), selfUin), refreshId }
}

export interface DecodedPublicRecomFeedsRsp {
  retCode: number
  errMsg: string
  title: string
  subtitle: string
  guideText: string
  footerText: string
  feeds: QzoneFeedItem[]
  attachInfo: string
  hasMore: boolean
}

export function decodeGetPublicRecomFeedsRsp(
  rspBytes: Uint8Array,
  filterAds = true,
): DecodedPublicRecomFeedsRsp | null {
  const env = decodeQzoneV4Envelope(rspBytes)
  if (!env) return null
  if (env.retCode !== 0 && env.body.length === 0) {
    return {
      retCode: env.retCode,
      errMsg: env.errMsg,
      title: '好友爱看',
      subtitle: '',
      guideText: '',
      footerText: '',
      feeds: [],
      attachInfo: '',
      hasMore: false,
    }
  }
  if (env.body.length === 0) return null
  const fields = parseProtoFields(env.body)
  if (!fields) return null

  const feeds: QzoneFeedItem[] = []
  for (const f of fields) {
    if (f.field === 2 && f.bytes) {
      const item = decodeClientFeed(f.bytes, filterAds)
      if (item) feeds.push(item)
    }
  }
  const attachInfo = getFirstString(fields, 3)
  const hasMoreFlag = getFirstVarint(fields, 4)

  let title = '好友爱看'
  let subtitle = '发现更多好友喜爱和贡献的热门说说。'
  let guideText = ''
  const headerBytes = getFirstBytes(fields, 8)
  if (headerBytes) {
    const hf = parseProtoFields(headerBytes)
    if (hf) {
      title = getFirstString(hf, 1) || getFirstString(hf, 3) || title
      subtitle = getFirstString(hf, 5) || getFirstString(hf, 2) || subtitle
      const guideJson = getFirstString(hf, 9)
      if (guideJson.startsWith('{')) {
        try {
          const parsed = JSON.parse(guideJson) as Record<string, unknown>
          if (typeof parsed.contribute_guide_text === 'string' && parsed.contribute_guide_text.trim()) {
            guideText = parsed.contribute_guide_text.trim()
          }
        } catch {}
      }
    }
  }

  let footerText = ''
  const footerBytes = getFirstBytes(fields, 9)
  if (footerBytes) {
    const ff = parseProtoFields(footerBytes)
    if (ff) footerText = getFirstString(ff, 1)
  }

  return {
    retCode: env.retCode,
    errMsg: env.errMsg,
    title,
    subtitle,
    guideText,
    footerText,
    feeds,
    attachInfo,
    hasMore: hasMoreFlag === 1 || Boolean(attachInfo),
  }
}

export function encodeGetFriendFeedsReq(
  selfUin: string,
  options?: { attachInfo?: string; isRefresh?: boolean; lastUnionIdBytes?: Uint8Array },
): Uint8Array {
  const attachInfo = (options?.attachInfo || '').trim()
  const isRefresh = options?.isRefresh ?? !attachInfo
  const body: number[] = []
  writeBytesField(body, 1, encodeCommonExt(QZONE_FEED_REFER))
  if (attachInfo) writeStringField(body, 2, attachInfo)
  writeVarintField(body, 5, isRefresh ? 1 : 0)
  if (options?.lastUnionIdBytes?.length) writeBytesField(body, 6, options.lastUnionIdBytes)
  writeVarintField(body, 11, 0)
  writeVarintField(body, 12, 0)
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

export function decodeGetFriendFeedsRsp(rspBytes: Uint8Array, filterAds = true) {
  const decoded = decodeGetPublicRecomFeedsRsp(rspBytes, filterAds)
  if (!decoded) return null
  return {
    retCode: decoded.retCode,
    errMsg: decoded.errMsg,
    title: decoded.title === '好友爱看' ? '好友动态' : decoded.title,
    subtitle: decoded.subtitle,
    footerText: decoded.footerText,
    feeds: decoded.feeds,
    attachInfo: decoded.attachInfo,
    hasMore: decoded.hasMore,
  }
}

export function encodeGetShuoshuoListReq(
  selfUin: string,
  hostUin: string,
  options?: { attachInfo?: string; count?: number },
): Uint8Array {
  const body: number[] = []
  writeBytesField(body, 1, encodeCommonExt(QZONE_FEED_REFER))
  writeStringField(body, 2, '')
  writeStringField(body, 3, hostUin)
  if (options?.attachInfo?.trim()) writeStringField(body, 4, options.attachInfo.trim())
  if (options?.count && options.count > 0) writeVarintField(body, 5, Math.trunc(options.count))
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

export function decodeGetShuoshuoListRsp(rspBytes: Uint8Array, filterAds = true) {
  const env = decodeQzoneV4Envelope(rspBytes)
  if (!env) return null
  if (env.retCode !== 0 && env.body.length === 0) {
    return { retCode: env.retCode, errMsg: env.errMsg, feeds: [] as QzoneFeedItem[], attachInfo: '', hasMore: false, total: 0 }
  }
  if (env.body.length === 0) return null
  const fields = parseProtoFields(env.body)
  if (!fields) return null

  const feeds: QzoneFeedItem[] = []
  for (const f of fields) {
    if (f.field === 2 && f.bytes) {
      const item = decodeClientFeed(f.bytes, filterAds)
      if (item) feeds.push(item)
    }
  }
  const attachInfo = getFirstString(fields, 3)
  const flag = getFirstVarint(fields, 4)
  const total = getFirstVarint(fields, 5)
  return {
    retCode: env.retCode,
    errMsg: env.errMsg,
    feeds,
    attachInfo,
    hasMore: flag === 1 || Boolean(attachInfo),
    total: Math.max(total, feeds.length),
  }
}

export function encodeGetMainPageFeedsReq(
  selfUin: string,
  hostUin: string,
  options?: { attachInfo?: string; beginTime?: number },
): Uint8Array {
  const body: number[] = []
  writeBytesField(body, 1, encodeCommonExt(QZONE_FEED_REFER))
  writeStringField(body, 2, '')
  writeStringField(body, 3, hostUin)
  if (options?.beginTime && options.beginTime > 0) writeVarintField(body, 4, Math.trunc(options.beginTime))
  writeVarintField(body, 5, 0)
  if (options?.attachInfo?.trim()) writeStringField(body, 6, options.attachInfo.trim())
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

export function decodeGetMainPageFeedsRsp(rspBytes: Uint8Array, filterAds = true) {
  return decodeGetShuoshuoListRsp(rspBytes, filterAds)
}

export function encodeGetMainPageHeadReq(selfUin: string, hostUin: string, hostUid = ''): Uint8Array {
  const body: number[] = []
  writeBytesField(body, 1, encodeCommonExt(QZONE_FEED_REFER))
  writeStringField(body, 2, '')
  writeStringField(body, 3, hostUin)
  if (hostUid) writeStringField(body, 4, hostUid)
  writeVarintField(body, 5, 0)
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

export function decodeGetMainPageHeadRsp(rspBytes: Uint8Array, fallbackUin: string) {
  const env = decodeQzoneV4Envelope(rspBytes)
  if (!env) return null
  if (env.retCode !== 0 && env.body.length === 0) {
    return {
      retCode: env.retCode,
      errMsg: env.errMsg,
      uin: fallbackUin,
      nickname: fallbackUin,
      signature: '',
      avatarUrl: buildAvatarUrl(fallbackUin),
      counts: { feeds: 0, photos: 0, messages: 0, visitors: 0, todayVisitors: 0 },
      isSpecialCare: false,
    }
  }
  if (env.body.length === 0) return null
  const fields = parseProtoFields(env.body)
  if (!fields) return null

  let uin = fallbackUin
  let nickname = ''
  let signature = ''
  let avatarUrl = ''
  const profileBytes = getFirstBytes(fields, 3)
  if (profileBytes) {
    const pf = parseProtoFields(profileBytes)
    if (pf) {
      const f1 = getFirstString(pf, 1)
      const f2 = getFirstString(pf, 2)
      const f3 = getFirstString(pf, 3)
      const f4 = getFirstString(pf, 4)
      const f5 = getFirstString(pf, 5)
      if (/^\d+$/.test(f1)) uin = f1
      nickname = f3 || f2 || f4
      signature = /^https?:\/\//i.test(f5) ? '' : f5
      if (/^https?:\/\//i.test(f2)) avatarUrl = f2
      else if (/^https?:\/\//i.test(f4)) avatarUrl = f4
    }
  }

  const counts = { feeds: 0, photos: 0, messages: 0, visitors: 0, todayVisitors: 0 }
  const countBytes = getFirstBytes(fields, 4)
  if (countBytes) {
    const cf = parseProtoFields(countBytes)
    if (cf) {
      counts.feeds = getFirstVarint(cf, 1)
      counts.photos = getFirstVarint(cf, 3)
      counts.messages = getFirstVarint(cf, 4)
      counts.visitors = getFirstVarint(cf, 5)
      counts.todayVisitors = getFirstVarint(cf, 6)
    }
  }

  let isSpecialCare = false
  const specialBytes = getFirstBytes(fields, 9)
  if (specialBytes) {
    const sf = parseProtoFields(specialBytes)
    if (sf) isSpecialCare = getFirstVarint(sf, 2) === 1
  }

  return {
    retCode: env.retCode,
    errMsg: env.errMsg,
    uin,
    nickname: nickname || uin,
    signature,
    avatarUrl: avatarUrl || buildAvatarUrl(uin),
    counts,
    isSpecialCare,
  }
}

export function encodeGetFeedDetailReq(
  selfUin: string,
  unionIdBytes: Uint8Array,
  recomInfoBytes?: Uint8Array,
  attachInfo?: string,
): Uint8Array {
  const body: number[] = []
  writeBytesField(body, 1, encodeCommonExt(PUBLIC_RECOM_REFER))
  writeBytesField(body, 2, unionIdBytes)
  if (attachInfo?.trim()) writeStringField(body, 3, attachInfo.trim())
  writeVarintField(body, 7, 3)
  if (recomInfoBytes?.length) writeBytesField(body, 9, recomInfoBytes)
  writeVarintField(body, 10, 0)
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

export interface DecodedFeedDetailRsp {
  retCode: number
  errMsg: string
  feed: QzoneFeedItem | null
  attachInfo: string
  hasMore: boolean
}

export function decodeGetFeedDetailRsp(rspBytes: Uint8Array): DecodedFeedDetailRsp | null {
  const env = decodeQzoneV4Envelope(rspBytes)
  if (!env) return null
  if (env.retCode !== 0 && env.body.length === 0) {
    return { retCode: env.retCode, errMsg: env.errMsg, feed: null, attachInfo: '', hasMore: false }
  }
  if (env.body.length === 0) return null
  const fields = parseProtoFields(env.body)
  if (!fields) return null

  const feedBytes = getFirstBytes(fields, 2)
  const feed = feedBytes ? decodeClientFeed(feedBytes, false) : null
  const attachInfo = getFirstString(fields, 3)
  const hasMoreFlag = getFirstVarint(fields, 4)

  return {
    retCode: env.retCode,
    errMsg: env.errMsg,
    feed,
    attachInfo,
    hasMore: hasMoreFlag === 1 || Boolean(attachInfo),
  }
}

export function encodeGetCommentReq(
  selfUin: string,
  unionIdBytes: Uint8Array,
  attachInfo?: string,
  recomInfoBytes?: Uint8Array,
): Uint8Array {
  const body: number[] = []
  writeBytesField(body, 1, encodeCommonExt(QZONE_FEED_REFER))
  writeBytesField(body, 2, unionIdBytes)
  if (attachInfo?.trim()) writeStringField(body, 3, attachInfo.trim())
  if (recomInfoBytes?.length) writeBytesField(body, 4, recomInfoBytes)
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

export function decodeGetCommentRsp(rspBytes: Uint8Array) {
  const env = decodeQzoneV4Envelope(rspBytes)
  if (!env) return null
  if (env.retCode !== 0 && env.body.length === 0) {
    return { retCode: env.retCode, errMsg: env.errMsg, total: 0, comments: [] as QzoneCommentItem[], attachInfo: '', hasMore: false }
  }
  if (env.body.length === 0) return null
  const fields = parseProtoFields(env.body)
  if (!fields) return null

  let total = 0
  const comments: QzoneCommentItem[] = []
  const cellBytes = getFirstBytes(fields, 2)
  if (cellBytes) {
    const cc = parseProtoFields(cellBytes)
    if (cc) {
      total = getFirstVarint(cc, 1)
      for (const f of cc) {
        if (f.field === 2 && f.bytes) {
          const item = decodeCommentItem(f.bytes)
          if (item) comments.push(item)
        }
      }
    }
  }
  const hasMoreFlag = getFirstVarint(fields, 3)
  const attachInfo = getFirstString(fields, 4)
  return {
    retCode: env.retCode,
    errMsg: env.errMsg,
    total: Math.max(total, comments.length),
    comments,
    attachInfo,
    hasMore: hasMoreFlag === 1 || Boolean(attachInfo),
  }
}

export function encodeGetRepliesReq(
  selfUin: string,
  unionIdBytes: Uint8Array,
  commentId: string,
  options?: { commentAttachInfo?: string; replyAttachInfo?: string; pageSize?: number; recomInfoBytes?: Uint8Array },
): Uint8Array {
  const stComment: number[] = []
  writeStringField(stComment, 1, commentId)

  const body: number[] = []
  writeBytesField(body, 1, encodeCommonExt(QZONE_FEED_REFER))
  writeBytesField(body, 2, unionIdBytes)
  if (options?.commentAttachInfo?.trim()) writeStringField(body, 3, options.commentAttachInfo.trim())
  writeBytesField(body, 4, Uint8Array.from(stComment))
  writeVarintField(body, 5, Math.max(1, Math.min(100, Math.trunc(options?.pageSize ?? 20))))
  if (options?.replyAttachInfo?.trim()) writeStringField(body, 6, options.replyAttachInfo.trim())
  if (options?.recomInfoBytes?.length) writeBytesField(body, 7, options.recomInfoBytes)
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

export function decodeGetRepliesRsp(rspBytes: Uint8Array) {
  const env = decodeQzoneV4Envelope(rspBytes)
  if (!env) return null
  if (env.retCode !== 0 && env.body.length === 0) {
    return { retCode: env.retCode, errMsg: env.errMsg, total: 0, replies: [] as QzoneReplyItem[], attachInfo: '', hasMore: false }
  }
  if (env.body.length === 0) return null
  const fields = parseProtoFields(env.body)
  if (!fields) return null

  const total = getFirstVarint(fields, 2)
  const replies: QzoneReplyItem[] = []
  for (const f of fields) {
    if (f.field === 3 && f.bytes) {
      const item = decodeReplyItem(f.bytes)
      if (item) replies.push(item)
    }
  }
  const hasMoreFlag = getFirstVarint(fields, 4)
  const attachInfo = getFirstString(fields, 5)
  return {
    retCode: env.retCode,
    errMsg: env.errMsg,
    total: Math.max(total, replies.length),
    replies,
    attachInfo,
    hasMore: hasMoreFlag === 1 || Boolean(attachInfo),
  }
}

// ─── 2. FeedsWriter encoders & decoders ───

export function encodePublishFeedReq(
  selfInfo: { uin: string; uid?: string; nick?: string },
  options: {
    content: string
    images?: QzoneUploadedImage[]
    visibility?: QzoneMoodVisibility
    rightUins?: string[]
    deviceName?: string
  },
): Uint8Array {
  const nowMs = Date.now()
  const nowSec = Math.floor(nowMs / 1000)
  const clientKey = `${selfInfo.uin}_${nowMs}`
  const fakeUnionId: number[] = []
  writeStringField(fakeUnionId, 1, clientKey)
  writeStringField(fakeUnionId, 2, clientKey)
  writeStringField(fakeUnionId, 3, clientKey)

  const cellCommon: number[] = []
  writeVarintField(cellCommon, 1, 311)
  writeVarintField(cellCommon, 3, nowSec)
  writeStringField(cellCommon, 7, clientKey)
  writeVarintField(cellCommon, 12, 1) // FEED_TYPE_UGC
  writeVarintField(cellCommon, 13, 1) // FEED_SUB_TYPE_SHUOSHUO
  writeBytesField(cellCommon, 15, Uint8Array.from(fakeUnionId))

  const cellUser: number[] = []
  writeBytesField(cellUser, 1, encodeStUser({ uin: selfInfo.uin, uid: selfInfo.uid, nickname: selfInfo.nick }))

  const stFeed: number[] = []
  writeBytesField(stFeed, 1, Uint8Array.from(cellCommon))
  writeBytesField(stFeed, 2, Uint8Array.from(cellUser))

  if (options.content) {
    const cellSummary: number[] = []
    writeBytesField(cellSummary, 1, encodeRichText(options.content))
    writeBytesField(stFeed, 4, Uint8Array.from(cellSummary))
  }

  if (options.images && options.images.length > 0) {
    const cellMedia: number[] = []
    for (const img of options.images) {
      writeBytesField(cellMedia, 1, encodeStMediaFromUpload(img, nowMs, nowSec))
    }
    const albumId = options.images[0]?.albumId?.trim()
    if (albumId) writeStringField(cellMedia, 3, albumId)
    writeVarintField(cellMedia, 4, options.images.length)
    writeVarintField(cellMedia, 5, nowMs)
    writeBytesField(stFeed, 5, Uint8Array.from(cellMedia))
  }

  if (options.deviceName?.trim()) {
    const cellDevice: number[] = []
    writeStringField(cellDevice, 1, options.deviceName.trim())
    writeBytesField(stFeed, 17, Uint8Array.from(cellDevice))
  }

  const cellPerm: number[] = []
  writeBytesField(cellPerm, 4, encodeQzoneRight(options.visibility ?? 'public', options.rightUins))
  writeBytesField(stFeed, 21, Uint8Array.from(cellPerm))

  const body: number[] = []
  writeBytesField(body, 1, encodeCommonExt(QZONE_FEED_REFER))
  writeBytesField(body, 2, Uint8Array.from(stFeed))
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfInfo.uin)
}

export function decodePublishFeedRsp(rspBytes: Uint8Array) {
  const env = decodeQzoneV4Envelope(rspBytes)
  if (!env) return null
  if (env.retCode !== 0 && env.body.length === 0) {
    return { retCode: env.retCode, errMsg: env.errMsg, feed: null as QzoneFeedItem | null, createdAt: 0 }
  }
  const fields = env.body.length > 0 ? parseProtoFields(env.body) : []
  const feedBytes = fields ? getFirstBytes(fields, 2) : undefined
  const feed = feedBytes ? decodeStFeed(feedBytes, false) : null
  const createdAt = fields ? getFirstVarint(fields, 3) : 0
  return {
    retCode: env.retCode,
    errMsg: env.errMsg,
    feed,
    createdAt: createdAt || feed?.createdAt || Math.floor(Date.now() / 1000),
  }
}

export function encodeDeleteFeedReq(selfUin: string, unionIdBytes: Uint8Array): Uint8Array {
  const body: number[] = []
  writeBytesField(body, 1, encodeCommonExt(QZONE_FEED_REFER))
  writeBytesField(body, 2, unionIdBytes)
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

export function encodeForwardFeedReq(
  selfUin: string,
  unionIdBytes: Uint8Array,
  options?: { content?: string; isSync?: boolean; forwardType?: number; recomInfoBytes?: Uint8Array },
): Uint8Array {
  const body: number[] = []
  writeBytesField(body, 1, encodeCommonExt(QZONE_FEED_REFER))
  writeBytesField(body, 2, unionIdBytes)
  if (options?.content?.trim()) writeStringField(body, 4, options.content.trim())
  writeVarintField(body, 5, options?.isSync ? 1 : 0)
  writeVarintField(body, 6, options?.forwardType ?? 0)
  if (options?.recomInfoBytes?.length) writeBytesField(body, 7, options.recomInfoBytes)
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

function extractFeedIdFromUnionId(unionIdBytes: Uint8Array | undefined): string {
  if (!unionIdBytes || unionIdBytes.length === 0) return ''
  const uf = parseProtoFields(unionIdBytes)
  if (!uf) return ''
  const direct = getFirstString(uf, 3) || getFirstString(uf, 2)
  if (direct) return direct
  for (const f of uf) {
    if (f.field === 4 && f.bytes) {
      const ef = parseProtoFields(f.bytes)
      const extId = ef ? getFirstString(ef, 3) : ''
      if (extId) return extId
    }
  }
  return ''
}

export function decodeForwardFeedRsp(rspBytes: Uint8Array) {
  const env = decodeQzoneV4Envelope(rspBytes)
  if (!env) return null
  const fields = env.body.length > 0 ? parseProtoFields(env.body) : null
  const unionIdBytes = fields ? getFirstBytes(fields, 2) : undefined
  return {
    retCode: env.retCode,
    errMsg: env.errMsg,
    feedId: extractFeedIdFromUnionId(unionIdBytes) || undefined,
    unionIdBase64: unionIdBytes ? Buffer.from(unionIdBytes).toString('base64') : undefined,
  }
}

export function encodeSetTopFeedReq(selfUin: string, unionIdBytes: Uint8Array): Uint8Array {
  const body: number[] = []
  writeBytesField(body, 1, encodeCommonExt(QZONE_FEED_REFER))
  // SetTopFeedReq / UnsetTopFeedReq put UnionID at field 3
  writeBytesField(body, 3, unionIdBytes)
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

export function encodeSetFeedPrivateReq(selfUin: string, unionIdBytes: Uint8Array): Uint8Array {
  const body: number[] = []
  writeBytesField(body, 1, encodeCommonExt(QZONE_FEED_REFER))
  writeBytesField(body, 2, unionIdBytes)
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

export function encodeSetShuoShuoRightReq(
  selfUin: string,
  unionIdBytes: Uint8Array,
  visibility: QzoneMoodVisibility,
  uins?: string[],
): Uint8Array {
  const body: number[] = []
  writeBytesField(body, 1, encodeCommonExt(QZONE_FEED_REFER))
  writeBytesField(body, 2, unionIdBytes)
  writeBytesField(body, 3, encodeQzoneRight(visibility, uins))
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

// ─── 3. InteractionWriter encoders & decoders ───

export function encodeLikeReq(
  selfUin: string,
  likeKey: string,
  unionIdBytes: Uint8Array,
  likeType = 1,
  recomInfoBytes?: Uint8Array,
): Uint8Array {
  const body: number[] = []
  writeBytesField(body, 1, encodeCommonExt(QZONE_FEED_REFER))
  writeStringField(body, 2, likeKey)
  writeBytesField(body, 3, unionIdBytes)
  writeVarintField(body, 4, likeType)
  if (recomInfoBytes?.length) writeBytesField(body, 6, recomInfoBytes)
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

export function decodeLikeRsp(rspBytes: Uint8Array) {
  const env = decodeQzoneV4Envelope(rspBytes)
  if (!env) return null
  let likeKey = ''
  let likeCount = 0
  let isLiked = false
  if (env.body.length > 0) {
    const fields = parseProtoFields(env.body)
    const stLikeBytes = fields ? getFirstBytes(fields, 2) : undefined
    if (stLikeBytes) {
      const lf = parseProtoFields(stLikeBytes)
      if (lf) {
        likeKey = getFirstString(lf, 1)
        likeCount = getFirstVarint(lf, 2)
        isLiked = getFirstVarint(lf, 3) === 1
      }
    }
  }
  return { retCode: env.retCode, errMsg: env.errMsg, likeKey, likeCount, isLiked }
}

export function encodeAddCommentReq(
  selfInfo: { uin: string; uid?: string; nick?: string },
  unionIdBytes: Uint8Array,
  content: string,
  options?: { isPrivate?: boolean; images?: QzoneUploadedImage[]; recomInfoBytes?: Uint8Array },
): Uint8Array {
  const nowMs = Date.now()
  const nowSec = Math.floor(nowMs / 1000)
  const stComment: number[] = []
  writeBytesField(stComment, 2, encodeStUser({ uin: selfInfo.uin, uid: selfInfo.uid, nickname: selfInfo.nick }))
  if (content) writeBytesField(stComment, 3, encodeRichText(content))
  writeVarintField(stComment, 4, nowSec)
  writeStringField(stComment, 7, `${selfInfo.uin}_${nowMs}`)
  if (options?.images && options.images.length > 0) {
    for (const img of options.images) {
      writeBytesField(stComment, 8, encodeStMediaFromUpload(img, nowMs, nowSec))
    }
  }

  const body: number[] = []
  writeBytesField(body, 1, encodeCommonExt(QZONE_FEED_REFER))
  writeBytesField(body, 2, unionIdBytes)
  writeBytesField(body, 3, Uint8Array.from(stComment))
  if (options?.isPrivate) writeVarintField(body, 4, 1)
  if (options?.recomInfoBytes?.length) writeBytesField(body, 6, options.recomInfoBytes)
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfInfo.uin)
}

export function decodeAddCommentRsp(rspBytes: Uint8Array) {
  const env = decodeQzoneV4Envelope(rspBytes)
  if (!env) return null
  const fields = env.body.length > 0 ? parseProtoFields(env.body) : null
  const cmtBytes = fields ? getFirstBytes(fields, 2) : undefined
  const comment = cmtBytes ? decodeCommentItem(cmtBytes) : null
  return { retCode: env.retCode, errMsg: env.errMsg, comment }
}

export function encodeDeleteCommentReq(
  selfUin: string,
  unionIdBytes: Uint8Array,
  commentId: string,
  commentUin?: string,
  recomInfoBytes?: Uint8Array,
): Uint8Array {
  const stComment: number[] = []
  writeStringField(stComment, 1, commentId)
  if (commentUin) writeBytesField(stComment, 2, encodeStUser({ uin: commentUin }))

  const body: number[] = []
  writeBytesField(body, 1, encodeCommonExt(QZONE_FEED_REFER))
  writeBytesField(body, 2, unionIdBytes)
  writeBytesField(body, 3, Uint8Array.from(stComment))
  if (recomInfoBytes?.length) writeBytesField(body, 5, recomInfoBytes)
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

export function encodeAddReplyReq(
  selfInfo: { uin: string; uid?: string; nick?: string },
  unionIdBytes: Uint8Array,
  commentId: string,
  content: string,
  options?: { commentUin?: string; targetUin?: string; recomInfoBytes?: Uint8Array },
): Uint8Array {
  const stComment: number[] = []
  writeStringField(stComment, 1, commentId)
  const commentAuthorUin = options?.commentUin || options?.targetUin || selfInfo.uin
  if (commentAuthorUin) writeBytesField(stComment, 2, encodeStUser({ uin: commentAuthorUin }))

  const stReply: number[] = []
  writeBytesField(stReply, 2, encodeStUser({ uin: selfInfo.uin, uid: selfInfo.uid, nickname: selfInfo.nick }))
  writeBytesField(stReply, 3, encodeRichText(content))
  writeVarintField(stReply, 4, Math.floor(Date.now() / 1000))
  writeStringField(stReply, 5, `${selfInfo.uin}_${Date.now()}`)
  if (options?.targetUin) writeBytesField(stReply, 6, encodeStUser({ uin: options.targetUin }))

  const body: number[] = []
  writeBytesField(body, 1, encodeCommonExt(QZONE_FEED_REFER))
  writeBytesField(body, 2, unionIdBytes)
  writeBytesField(body, 3, Uint8Array.from(stComment))
  writeBytesField(body, 4, Uint8Array.from(stReply))
  if (options?.recomInfoBytes?.length) writeBytesField(body, 6, options.recomInfoBytes)
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfInfo.uin)
}

export function decodeAddReplyRsp(rspBytes: Uint8Array) {
  const env = decodeQzoneV4Envelope(rspBytes)
  if (!env) return null
  const fields = env.body.length > 0 ? parseProtoFields(env.body) : null
  const repBytes = fields ? getFirstBytes(fields, 2) : undefined
  const reply = repBytes ? decodeReplyItem(repBytes) : null
  return { retCode: env.retCode, errMsg: env.errMsg, reply }
}

export function encodeDeleteReplyReq(
  selfUin: string,
  unionIdBytes: Uint8Array,
  commentId: string,
  replyId: string,
  replyUin?: string,
  recomInfoBytes?: Uint8Array,
  commentUin?: string,
): Uint8Array {
  const stComment: number[] = []
  writeStringField(stComment, 1, commentId)
  const cmtAuthor = commentUin || replyUin || selfUin
  if (cmtAuthor) writeBytesField(stComment, 2, encodeStUser({ uin: cmtAuthor }))

  const stReply: number[] = []
  writeStringField(stReply, 1, replyId)
  if (replyUin) writeBytesField(stReply, 2, encodeStUser({ uin: replyUin }))

  const body: number[] = []
  writeBytesField(body, 1, encodeCommonExt(QZONE_FEED_REFER))
  writeBytesField(body, 2, unionIdBytes)
  writeBytesField(body, 3, Uint8Array.from(stComment))
  writeBytesField(body, 4, Uint8Array.from(stReply))
  if (recomInfoBytes?.length) writeBytesField(body, 6, recomInfoBytes)
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

export function encodeSpecialCareReq(
  selfUin: string,
  targets: Array<string | { uin: string; uid?: string }>,
): Uint8Array {
  const body: number[] = []
  writeBytesField(body, 1, encodeCommonExt(QZONE_FEED_REFER))
  for (const item of targets) {
    const uin = typeof item === 'string' ? item : item.uin
    if (uin) {
      writeBytesField(body, 2, encodeStUser({ uin }))
    }
  }
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

// ─── 4. Personal Album (MediaCommReader / MediaCommWriter) encoders & decoders ───

export function encodeGetAlbumListReq(
  selfUin: string,
  ownerUin: string,
  options?: { count?: number; attachInfo?: string; scene?: number },
): Uint8Array {
  const body: number[] = []
  writeBytesField(body, 1, encodeStUser({ uin: ownerUin }))
  writeVarintField(body, 2, Math.max(1, Math.min(100, Math.trunc(options?.count ?? 40))))
  if (options?.attachInfo?.trim()) writeStringField(body, 3, options.attachInfo.trim())
  if (options?.scene) writeVarintField(body, 4, options.scene)
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

export function decodeGetAlbumListRsp(rspBytes: Uint8Array) {
  const env = decodeQzoneV4Envelope(rspBytes)
  if (!env) return null
  if (env.retCode !== 0 && env.body.length === 0) {
    return { retCode: env.retCode, errMsg: env.errMsg, albums: [] as QzoneAlbumInfo[], attachInfo: '', hasMore: false }
  }
  if (env.body.length === 0) return null
  const fields = parseProtoFields(env.body)
  if (!fields) return null

  const albums: QzoneAlbumInfo[] = []
  for (const f of fields) {
    if (f.field === 1 && f.bytes) {
      const item = decodeAlbumInfo(f.bytes)
      if (item) albums.push(item)
    }
  }
  const attachInfo = getFirstString(fields, 2)
  const hasMoreFlag = getFirstVarint(fields, 3)
  return {
    retCode: env.retCode,
    errMsg: env.errMsg,
    albums,
    attachInfo,
    hasMore: hasMoreFlag === 1 || Boolean(attachInfo),
  }
}

export function encodeGetAlbumMediaListReq(
  selfUin: string,
  ownerUin: string,
  albumId: string,
  options?: { attachInfo?: string; sortType?: number },
): Uint8Array {
  const body: number[] = []
  writeBytesField(body, 1, encodeStUser({ uin: ownerUin }))
  writeStringField(body, 2, albumId)
  if (options?.attachInfo?.trim()) writeStringField(body, 3, options.attachInfo.trim())
  if (options?.sortType) writeVarintField(body, 7, options.sortType)
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

export function decodeGetAlbumMediaListRsp(rspBytes: Uint8Array) {
  const env = decodeQzoneV4Envelope(rspBytes)
  if (!env) return null
  if (env.retCode !== 0 && env.body.length === 0) {
    return { retCode: env.retCode, errMsg: env.errMsg, album: null as QzoneAlbumInfo | null, media: [] as QzoneMediaItem[], attachInfo: '', hasMore: false }
  }
  if (env.body.length === 0) return null
  const fields = parseProtoFields(env.body)
  if (!fields) return null

  const albumBytes = getFirstBytes(fields, 1)
  const album = albumBytes ? decodeAlbumInfo(albumBytes) : null
  const media: QzoneMediaItem[] = []
  for (const f of fields) {
    if (f.field === 3 && f.bytes) {
      const item = decodeMediaItem(f.bytes)
      if (item) media.push(item)
    }
  }
  const attachInfo = getFirstString(fields, 6)
  const hasMoreFlag = getFirstVarint(fields, 7)
  return {
    retCode: env.retCode,
    errMsg: env.errMsg,
    album,
    media,
    attachInfo,
    hasMore: hasMoreFlag === 1 || Boolean(attachInfo),
  }
}

function encodeAlbumInfo(info: {
  albumId?: string
  ownerUin?: string
  creatorUin?: string
  name?: string
  desc?: string
  createTime?: number
  busiType?: number
  qzAlbumType?: number
  visibility?: QzoneMoodVisibility
  rightUins?: string[]
}): Uint8Array {
  const buf: number[] = []
  if (info.albumId) writeStringField(buf, 1, info.albumId)
  if (info.ownerUin) writeStringField(buf, 2, info.ownerUin)
  if (info.name !== undefined) writeStringField(buf, 3, info.name)
  if (info.desc !== undefined) writeStringField(buf, 4, info.desc)
  if (info.createTime) writeVarintField(buf, 5, info.createTime)
  if (info.creatorUin) writeBytesField(buf, 10, encodeStUser({ uin: info.creatorUin }))
  if (info.busiType !== undefined) writeVarintField(buf, 12, info.busiType)
  if (info.qzAlbumType !== undefined) writeVarintField(buf, 20, info.qzAlbumType)
  if (info.visibility) writeBytesField(buf, 31, encodeQzoneRight(info.visibility, info.rightUins))
  return Uint8Array.from(buf)
}

export function encodeCreateAlbumReq(
  selfUin: string,
  options: { name: string; desc?: string; visibility?: QzoneMoodVisibility; rightUins?: string[] },
): Uint8Array {
  const body: number[] = []
  writeBytesField(body, 1, encodeAlbumInfo({
    creatorUin: selfUin,
    name: options.name,
    desc: options.desc ?? '',
    createTime: Math.floor(Date.now() / 1000),
    busiType: 1,
    qzAlbumType: 0,
    visibility: options.visibility ?? 'public',
    rightUins: options.rightUins,
  }))
  writeVarintField(body, 2, 0)
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

export function decodeCreateAlbumRsp(rspBytes: Uint8Array) {
  const env = decodeQzoneV4Envelope(rspBytes)
  if (!env) return null
  const fields = env.body.length > 0 ? parseProtoFields(env.body) : null
  const albumBytes = fields ? getFirstBytes(fields, 1) : undefined
  return {
    retCode: env.retCode,
    errMsg: env.errMsg,
    album: albumBytes ? decodeAlbumInfo(albumBytes) : null,
  }
}

export function encodeEditAlbumReq(
  selfUin: string,
  options: { albumId: string; name?: string; desc?: string; visibility?: QzoneMoodVisibility; rightUins?: string[] },
): Uint8Array {
  const body: number[] = []
  writeBytesField(body, 1, encodeAlbumInfo({
    albumId: options.albumId,
    ownerUin: selfUin,
    creatorUin: selfUin,
    busiType: 1,
    qzAlbumType: 0,
    name: options.name,
    desc: options.desc,
    visibility: options.visibility,
    rightUins: options.rightUins,
  }))
  const modifyDesc: number[] = []
  if (options.name !== undefined) writeVarintField(modifyDesc, 1, 1) // NAME
  if (options.desc !== undefined) writeVarintField(modifyDesc, 1, 2) // DESC
  if (options.visibility !== undefined) writeVarintField(modifyDesc, 1, 3) // PRIV
  if (modifyDesc.length > 0) {
    writeBytesField(body, 2, Uint8Array.from(modifyDesc))
  }
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

export function encodeDeleteAlbumReq(selfUin: string, albumId: string, recycleNotVisible = false): Uint8Array {
  const body: number[] = []
  writeBytesField(body, 1, encodeAlbumInfo({ albumId, ownerUin: selfUin }))
  if (recycleNotVisible) writeVarintField(body, 2, 1)
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

export function encodeDeleteAlbumMediaReq(
  selfUin: string,
  albumId: string,
  picIds: string[] = [],
  videoIds: string[] = [],
  recycleNotVisible = false,
): Uint8Array {
  const body: number[] = []
  writeStringField(body, 1, albumId)
  for (const id of picIds) {
    if (id) writeStringField(body, 2, id)
  }
  for (const vid of videoIds) {
    if (vid) writeStringField(body, 3, vid)
  }
  if (recycleNotVisible) writeVarintField(body, 4, 1)
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

// ─── 5. Space Access Right (QzoneV3Service rightaccess) ───

function spaceVisibilityToRightFlag(visibility: Exclude<QzoneSpaceVisibility, 'unknown'>): number {
  switch (visibility) {
    case 'public': return 1
    case 'friends': return 2
    case 'whitelist': return 3
    case 'blacklist': return 4
    case 'private': return 5
    case 'question': return 6
  }
}

function rightFlagToSpaceVisibility(flag: number): QzoneSpaceVisibility {
  switch (flag) {
    case 1: return 'public'
    case 2: return 'friends'
    case 3: return 'whitelist'
    case 4: return 'blacklist'
    case 5: return 'private'
    case 6: return 'question'
    default: return 'unknown'
  }
}

function decodeQzoneRight(bytes: Uint8Array | undefined): {
  flags: number[]
  visibility: QzoneSpaceVisibility
  whiteUins: string[]
  blackUins: string[]
} {
  const flags: number[] = []
  const whiteUins: string[] = []
  const blackUins: string[] = []
  if (!bytes || bytes.length === 0) {
    return { flags, visibility: 'unknown', whiteUins, blackUins }
  }
  const fields = parseProtoFields(bytes)
  if (!fields) {
    return { flags, visibility: 'unknown', whiteUins, blackUins }
  }
  for (const f of fields) {
    if (f.field === 1 && f.varint !== undefined) {
      flags.push(Number(BigInt.asIntN(64, f.varint)))
    } else if (f.field === 1 && f.bytes) {
      // Packed repeated enum
      let pos = 0
      while (pos < f.bytes.length) {
        const v = readVarintAt(f.bytes, pos)
        if (!v) break
        flags.push(Number(BigInt.asIntN(64, v.value)))
        pos = v.next
      }
    } else if (f.field === 2 && f.bytes) {
      const s = bytesToUtf8(f.bytes).trim()
      if (s) whiteUins.push(s)
    } else if (f.field === 3 && f.bytes) {
      const s = bytesToUtf8(f.bytes).trim()
      if (s) blackUins.push(s)
    }
  }
  return {
    flags,
    visibility: flags.length > 0 ? rightFlagToSpaceVisibility(flags[0]!) : 'unknown',
    whiteUins,
    blackUins,
  }
}

export function encodeGetQzoneRightMixReq(
  selfUin: string,
  hostUin: string,
  flags: number[] = [1],
  source = 3,
): Uint8Array {
  const body: number[] = []
  for (const flag of flags) {
    writeVarintField(body, 1, flag)
  }
  writeStringField(body, 2, hostUin)
  writeVarintField(body, 3, source)
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

export function decodeGetQzoneRightMixRsp(rspBytes: Uint8Array, fallbackUin: string) {
  const env = decodeQzoneV4Envelope(rspBytes)
  if (!env) return null
  if (env.retCode !== 0 && env.body.length === 0) {
    return {
      retCode: env.retCode,
      errMsg: env.errMsg,
      uin: fallbackUin,
      flags: [] as number[],
      visibility: 'unknown' as QzoneSpaceVisibility,
      whiteUins: [] as string[],
      blackUins: [] as string[],
    }
  }
  const fields = env.body.length > 0 ? parseProtoFields(env.body) : []
  const spaceRight = decodeQzoneRight(fields ? getFirstBytes(fields, 1) : undefined)
  return {
    retCode: env.retCode,
    errMsg: env.errMsg,
    uin: fallbackUin,
    ...spaceRight,
  }
}

export function encodeSetQzoneRightFlagMixReq(
  selfUin: string,
  visibility: Exclude<QzoneSpaceVisibility, 'unknown'>,
  mixType = 10, // GetQzoneRightMixEnumFlag_SPACE_FLAG
): Uint8Array {
  const body: number[] = []
  writeVarintField(body, 1, mixType)
  writeVarintField(body, 2, spaceVisibilityToRightFlag(visibility))
  return encodeQzoneV4Envelope(Uint8Array.from(body), selfUin)
}

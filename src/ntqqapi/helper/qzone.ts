import type {
  QzoneGuestbookItem,
  QzoneGuestbookListResult,
  QzoneGuestbookReply,
  QzoneLikeListResult,
  QzoneLikeUser,
  QzoneUploadedImage,
  QzoneVisitorItem,
  QzoneVisitorsResult,
} from '../types/qzone'

export const QZONE_TIMEOUT_MS = 12_000
export const QZONE_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'

export function normalizeQzoneUin(raw: string | number | undefined): string {
  if (typeof raw === 'number') {
    return Number.isSafeInteger(raw) && raw > 0 ? String(raw) : ''
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim()
    return /^\d+$/.test(trimmed) && trimmed !== '0' ? trimmed : ''
  }
  return ''
}

export function formatQzoneUinCookie(uin: string): string {
  return `o${uin.padStart(10, '0')}`
}

export function buildQzoneAvatarUrl(uin: string): string {
  const clean = normalizeQzoneUin(uin)
  return clean ? `https://q1.qlogo.cn/g?b=qq&nk=${clean}&s=100` : ''
}

/** Parses raw JSON, JSONP (`_Callback(...)`), or HTML-wrapped `frameElement.callback(...)`. */
export function parseQzoneCallback(rawText: string): Record<string, unknown> | null {
  const trimmed = rawText.trim()
  if (!trimmed) return null

  let jsonText = trimmed
  const frameMatch = trimmed.match(/frameElement\.callback\s*\(([\s\S]*?)\)\s*;?/)
  if (frameMatch?.[1]) {
    jsonText = frameMatch[1].trim()
  } else {
    const cbMatch = trimmed.match(/^[a-zA-Z0-9_$.]+\s*\(([\s\S]*)\)\s*;?$/)
    if (cbMatch?.[1]) {
      jsonText = cbMatch[1].trim()
    } else {
      const firstBrace = trimmed.indexOf('{')
      const lastBrace = trimmed.lastIndexOf('}')
      if (firstBrace >= 0 && lastBrace > firstBrace) {
        jsonText = trimmed.slice(firstBrace, lastBrace + 1)
      }
    }
  }

  try {
    const parsed: unknown = JSON.parse(jsonText)
    return typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : null
  } catch {
    return null
  }
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined
}

function asString(value: unknown): string {
  if (typeof value === 'string') return value
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  return ''
}

function asNumber(value: unknown, fallback = 0): number {
  const n = Number(value)
  return Number.isFinite(n) ? n : fallback
}

export function extractPicBo(url: string, fallback?: string): string {
  if (fallback?.trim()) return fallback.trim()
  const match = url.match(/[?&]bo=([^&\s]+)/i)
  return match?.[1] ? decodeURIComponent(match[1]) : ''
}

export function parseUploadImageResult(parsed: Record<string, unknown>): QzoneUploadedImage {
  const data = asRecord(parsed.data)
  if (!data) {
    throw new Error('图片上传响应缺少 data 字段')
  }
  const url = asString(data.url).trim()
  const albumId = asString(data.albumid).trim()
  const lloc = asString(data.lloc).trim()
  const sloc = asString(data.sloc).trim() || lloc
  const type = asNumber(data.type, 2)
  const width = asNumber(data.width, 0)
  const height = asNumber(data.height, 0)
  if (!url || !albumId || !lloc) {
    throw new Error('图片上传响应缺少 url / albumid / lloc')
  }
  const picBo = extractPicBo(url, asString(data.bo))
  const richval = `,${albumId},${lloc},${sloc},${type},${height},${width},,${height},${width}`
  return { url, albumId, lloc, sloc, type, width, height, picBo, richval }
}

export function parseLikeListResponse(parsed: Record<string, unknown>): QzoneLikeListResult {
  const code = asNumber(parsed.code ?? parsed.ret, -1)
  if (code !== 0) {
    const msg = asString(parsed.message || parsed.msg).trim() || `获取点赞列表失败 (code=${code})`
    throw new Error(msg)
  }
  const data = asRecord(parsed.data) ?? {}
  const total = asNumber(data.total_number, 0)
  const isLiked = asNumber(data.is_dolike, 0) === 1
  const rawLikes = Array.isArray(data.like_uin_info) ? data.like_uin_info : []
  const likes: QzoneLikeUser[] = []
  for (const item of rawLikes) {
    const rec = asRecord(item)
    if (!rec) continue
    const uin = normalizeQzoneUin(asString(rec.fuin || rec.uin))
    if (!uin) continue
    likes.push({
      uin,
      nickname: asString(rec.nick).trim() || uin,
      avatarUrl: asString(rec.portrait).trim() || buildQzoneAvatarUrl(uin),
      gender: asString(rec.gender).trim() || undefined,
      constellation: asString(rec.constellation).trim() || undefined,
      address: asString(rec.addr).trim() || undefined,
    })
  }
  return { total: Math.max(total, likes.length), isLiked, likes }
}

export function parseGuestbookListResponse(
  parsed: Record<string, unknown>,
  targetUin: string,
  start: number,
): QzoneGuestbookListResult {
  const code = asNumber(parsed.code ?? parsed.ret, -1)
  if (code !== 0) {
    const msg = asString(parsed.message || parsed.msg).trim() || `获取留言板失败 (code=${code})`
    throw new Error(msg)
  }
  const data = asRecord(parsed.data) ?? {}
  const total = asNumber(data.total, 0)
  const rawList = Array.isArray(data.commentList) ? data.commentList : []
  const items: QzoneGuestbookItem[] = []
  for (const raw of rawList) {
    const rec = asRecord(raw)
    if (!rec) continue
    const id = asString(rec.id).trim()
    const uin = normalizeQzoneUin(asString(rec.uin))
    const rawContent = asString(rec.ubbContent || rec.htmlContent || rec.content)
      .replace(/<[^>]+>/g, '')
      .trim()
    const rawReplies = Array.isArray(rec.replyList) ? rec.replyList : []
    const replies: QzoneGuestbookReply[] = []
    for (const r of rawReplies) {
      const rr = asRecord(r)
      if (!rr) continue
      const rUin = normalizeQzoneUin(asString(rr.uin))
      const rContent = asString(rr.content).replace(/<[^>]+>/g, '').trim()
      if (!rContent) continue
      replies.push({
        uin: rUin,
        nickname: asString(rr.nick).trim() || rUin || '匿名',
        content: rContent,
        createdAt: asNumber(rr.time, 0),
      })
    }
    const pubTime = asNumber(rec.pubtime ? Date.parse(asString(rec.pubtime)) / 1000 : rec.time, 0)
    items.push({
      id: id || `${uin}_${pubTime}`,
      uin,
      nickname: asString(rec.nickname || rec.nick).trim() || uin || '匿名',
      avatarUrl: buildQzoneAvatarUrl(uin),
      content: rawContent,
      createdAt: Number.isFinite(pubTime) ? Math.floor(pubTime) : 0,
      isPrivate: asNumber(rec.secret, 0) === 1,
      replies,
    })
  }
  return {
    uin: targetUin,
    total: Math.max(total, items.length),
    items,
    hasMore: start + items.length < total,
  }
}

export function parseVisitorListResponse(
  parsed: Record<string, unknown>,
  targetUin: string,
): QzoneVisitorsResult {
  const code = asNumber(parsed.code ?? parsed.ret, -1)
  if (code !== 0) {
    const msg = asString(parsed.message || parsed.msg).trim() || `获取访客列表失败 (code=${code})`
    throw new Error(msg)
  }
  const data = asRecord(parsed.data) ?? {}
  const todayCount = asNumber(data.todaycount ?? data.todayCount, 0)
  const totalCount = asNumber(data.totalcount ?? data.totalCount, 0)
  const rawItems = Array.isArray(data.items) ? data.items : []
  const visitors: QzoneVisitorItem[] = []
  for (const raw of rawItems) {
    const rec = asRecord(raw)
    if (!rec) continue
    const uin = normalizeQzoneUin(asString(rec.uin))
    if (!uin) continue
    visitors.push({
      uin,
      nickname: asString(rec.name || rec.nick).trim() || uin,
      avatarUrl: asString(rec.img).trim() || buildQzoneAvatarUrl(uin),
      visitedAt: asNumber(rec.time, 0),
      source: asString(rec.src).trim() || undefined,
      isYellowVip: asNumber(rec.yellow, 0) > 0,
    })
  }
  return {
    uin: targetUin,
    todayCount,
    totalCount: Math.max(totalCount, visitors.length),
    visitors,
  }
}

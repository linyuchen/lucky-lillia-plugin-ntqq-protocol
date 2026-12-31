import { hasCardToken } from './sign'

export interface MiniAppCardData {
  appId: string
  title?: string
  desc: string
  cover?: string
  url: string
  jumpPath?: string
  icon?: string
  prompt?: string
}

export interface ParsedMiniAppShare {
  appId: string
  title: string
  desc: string
  cover: string
  url: string
  jumpPath: string
  icon: string
}

export const MINI_APP_PRESETS = {
  bilibili: { appId: '1109937557', title: '哔哩哔哩', defaultPath: 'pages/index/index' },
  zhihu: { appId: '1110081493', title: '知乎', defaultPath: 'pages/index/index' },
  weibo: { appId: '1109224783', title: '微博', defaultPath: 'pages/index/index' },
} as const

/**
 * Builds an unsigned QQ MiniApp large-image share Ark (`com.tencent.miniapp_01`).
 * Any valid QQ MiniApp `appId` can be signed synchronously via `LightAppSvc.mini_app_share.AdaptShareInfo`
 * without requiring an Android package name or APK certificate MD5.
 */
export function buildMiniAppCard(data: MiniAppCardData): string {
  const appId = String(data.appId ?? '').trim()
  const desc = (data.desc ?? '').trim()
  const url = (data.url ?? '').trim()
  if (!appId) throw new Error('小程序卡片缺少 appId')
  if (!desc) throw new Error('小程序卡片缺少 desc')
  if (!url) throw new Error('小程序卡片缺少 url')

  const title = (data.title ?? '').trim() || desc
  const prompt = (data.prompt ?? '').trim() || `[QQ小程序]${desc}`
  return JSON.stringify({
    app: 'com.tencent.miniapp_01',
    view: 'view_8C8E89B49BE609866298ADDFF2DBABA4',
    ver: '1.0.0.19',
    prompt,
    config: { type: 'normal', forward: 1, autoSize: 0, width: 0, height: 0 },
    meta: {
      detail_1: {
        appid: appId,
        appType: 0,
        title,
        desc,
        icon: (data.icon ?? '').trim(),
        preview: (data.cover ?? '').trim(),
        url: (data.jumpPath ?? '').trim() || 'pages/index/index',
        qqdocurl: url,
      },
    },
  })
}

/**
 * Extracts share parameters from an unsigned `com.tencent.miniapp_01` Ark JSON.
 * Returns `null` if the card already carries a server token or is not a MiniApp share card.
 */
export function parseUnsignedMiniAppCard(json: string): ParsedMiniAppShare | null {
  if (hasCardToken(json)) return null
  let parsed: any
  try {
    parsed = JSON.parse(json)
  } catch {
    return null
  }
  if (parsed?.app !== 'com.tencent.miniapp_01') return null
  const detail = parsed?.meta?.detail_1
  if (!detail || typeof detail !== 'object') return null

  const appId = String(detail.appid ?? '').trim()
  const desc = typeof detail.desc === 'string' && detail.desc.trim()
    ? detail.desc.trim()
    : typeof detail.title === 'string'
      ? detail.title.trim()
      : ''
  const url = typeof detail.qqdocurl === 'string' ? detail.qqdocurl.trim() : ''
  if (!appId || !desc || !url) return null

  const title = typeof detail.title === 'string' && detail.title.trim() ? detail.title.trim() : desc
  const cover = typeof detail.preview === 'string' ? detail.preview.trim() : ''
  const icon = typeof detail.icon === 'string' ? detail.icon.trim() : ''
  const rawPath = typeof detail.url === 'string' ? detail.url.trim() : ''
  const jumpPath = rawPath && !rawPath.startsWith('m.q.qq.com/') ? rawPath : 'pages/index/index'

  return { appId, title, desc, cover, url, jumpPath, icon }
}

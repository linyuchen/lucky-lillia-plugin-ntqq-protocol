import { hasCardToken } from './sign'

export interface LinkCardData {
  title: string
  url: string
  desc?: string
  image?: string
  prompt?: string
  tag?: string
}

export interface LinkShareAppInfo {
  id: string
  name: string
  appId: number
  packageName: string
  signature: string
  domains: readonly string[]
  tagKeywords?: readonly string[]
}

export interface ParsedLinkShare {
  app: string
  appId: number
  packageName: string
  signature: string
  title: string
  summary: string
  brief: string
  url: string
  pictureUrl: string
  tag: string
}

/**
 * Default OpenSDK share app identity used when minting a `msgStyle=0` link card via `OidbSvc.0xb77_9`.
 * (QQ Browser Android share appid + package + cert MD5)
 */
export const LINK_SHARE_CLIENT = {
  appId: 100446242,
  packageName: 'com.tencent.mtt',
  signature: 'd8391a394d4a179e6fe7bdb8a301258b',
} as const

/**
 * Built-in QQ OpenSDK Android share identities for common apps.
 * QQ's `OidbSvc.0xb77_9` verifies `(appId, packageName, signature)` against QQ Connect and stamps
 * the app's official name (`tag`) and icon (`tagIcon`) onto the signed Ark card.
 */
export const LINK_SHARE_APPS: readonly LinkShareAppInfo[] = [
  {
    id: 'bilibili',
    name: '哔哩哔哩',
    appId: 100951776,
    packageName: 'tv.danmaku.bili',
    signature: '7194d531cbe7960a22007b9f6bdaa38b',
    domains: ['bilibili.com', 'b23.tv', 'bilibili.tv', 'biligame.com'],
    tagKeywords: ['哔哩哔哩', 'bilibili', 'b站'],
  },
  {
    id: 'zhihu',
    name: '知乎',
    appId: 100490701,
    packageName: 'com.zhihu.android',
    signature: '5c4f618536eaf9ae0e2628c5af1693bc',
    domains: ['zhihu.com'],
    tagKeywords: ['知乎', 'zhihu'],
  },
  {
    id: 'weibo',
    name: '微博',
    appId: 100736903,
    packageName: 'com.sina.weibo',
    signature: '18da2bf10352443a00a5e046d9fca6bd',
    domains: ['weibo.com', 'weibo.cn'],
    tagKeywords: ['微博', 'weibo'],
  },
  {
    id: 'xiaohongshu',
    name: '小红书',
    appId: 100507190,
    packageName: 'com.xingin.xhs',
    signature: '6cfca61d9d1eca56844806706ba18cf7',
    domains: ['xiaohongshu.com', 'xhslink.com'],
    tagKeywords: ['小红书', 'xiaohongshu', 'rednote'],
  },
  {
    id: 'yuanbao',
    name: '元宝',
    appId: 102115491,
    packageName: 'com.tencent.hunyuan.app.chat',
    signature: '088a2bd0cbccac84927c722cf374ecba',
    domains: ['yuanbao.tencent.com', 'yb.tencent.com'],
    tagKeywords: ['元宝', '腾讯元宝'],
  },
  {
    id: 'qqbrowser',
    name: 'QQ浏览器',
    appId: LINK_SHARE_CLIENT.appId,
    packageName: LINK_SHARE_CLIENT.packageName,
    signature: LINK_SHARE_CLIENT.signature,
    domains: [],
    tagKeywords: ['qq浏览器'],
  },
]

function matchesDomain(url: string, domains: readonly string[]): boolean {
  if (!url || domains.length === 0) return false
  try {
    const host = new URL(url).hostname.toLowerCase()
    return domains.some(d => host === d || host.endsWith(`.${d}`))
  } catch {
    return false
  }
}

/**
 * Resolves the OpenSDK `(appId, packageName, signature)` identity for a link-share card by matching:
 * 1. Explicit `appid` in `meta.news.appid` (unless it is the generic QQ Browser default)
 * 2. Target `jumpUrl` hostname
 * 3. `tag` keyword
 * Falls back to QQ Browser (`LINK_SHARE_CLIENT`).
 */
export function resolveLinkShareApp(input: { appId?: number; url?: string; tag?: string }): LinkShareAppInfo {
  const defaultApp = LINK_SHARE_APPS[LINK_SHARE_APPS.length - 1]
  if (input.appId && input.appId !== LINK_SHARE_CLIENT.appId) {
    const byId = LINK_SHARE_APPS.find(app => app.appId === input.appId)
    if (byId) return byId
  }
  if (input.url) {
    const byDomain = LINK_SHARE_APPS.find(app => matchesDomain(input.url!, app.domains))
    if (byDomain) return byDomain
  }
  if (input.tag) {
    const lowerTag = input.tag.trim().toLowerCase()
    if (lowerTag) {
      const byTag = LINK_SHARE_APPS.find(app =>
        app.tagKeywords?.some(kw => lowerTag.includes(kw)),
      )
      if (byTag) return byTag
    }
  }
  return defaultApp
}

/**
 * Builds an unsigned link-share Ark card (`com.tencent.tianxuan.share`, `view: "news"`).
 * Automatically selects the matching QQ OpenSDK app identity for known domains/tags
 * (e.g. Bilibili, Zhihu, Weibo, Xiaohongshu) and falls back to QQ Browser.
 */
export function buildLinkCard(data: LinkCardData): string {
  const title = data.title.trim()
  const url = data.url.trim()
  if (!title) throw new Error('链接卡片缺少 title')
  if (!url) throw new Error('链接卡片缺少 url')
  const desc = (data.desc ?? '').trim()
  const preview = (data.image ?? '').trim()
  const prompt = (data.prompt ?? '').trim() || `[分享]${title}`
  const resolved = resolveLinkShareApp({ url, tag: data.tag })
  const tag = (data.tag ?? '').trim() || resolved.name

  return JSON.stringify({
    app: 'com.tencent.tianxuan.share',
    desc: '新闻',
    view: 'news',
    ver: '0.0.0.1',
    prompt,
    config: { type: 'normal', forward: 1 },
    meta: {
      news: {
        action: '',
        android_pkg_name: '',
        app_type: 1,
        appid: resolved.appId,
        desc,
        jumpUrl: url,
        musicUrl: '',
        preview,
        source_icon: '',
        source_url: '',
        tag,
        title,
      },
    },
  })
}

const LINK_CARD_APPS = new Set([
  'com.tencent.tianxuan.share',
  'com.tencent.structmsg',
  'com.tencent.tuwen.lua',
])

/**
 * Extracts link-share parameters from an unsigned news/link Ark JSON (`com.tencent.tianxuan.share`,
 * `com.tencent.structmsg` with `view: "news"`, or any Ark containing `meta.news`).
 * Returns `null` when the card already carries a server token or is not a link-share card.
 */
export function parseUnsignedLinkCard(json: string): ParsedLinkShare | null {
  if (hasCardToken(json)) return null
  let parsed: any
  try {
    parsed = JSON.parse(json)
  } catch {
    return null
  }
  const app = typeof parsed?.app === 'string' ? parsed.app : ''
  const news = parsed?.meta?.news
  if (!news || typeof news !== 'object') return null
  if (app && !LINK_CARD_APPS.has(app) && parsed?.view !== 'news') return null

  const title = typeof news.title === 'string' ? news.title.trim() : ''
  const url = typeof news.jumpUrl === 'string' ? news.jumpUrl.trim() : ''
  if (!title || !url) return null

  const summary = typeof news.desc === 'string' ? news.desc : ''
  const brief = typeof parsed?.prompt === 'string' && parsed.prompt.trim()
    ? parsed.prompt.trim()
    : `[分享]${title}`
  const pictureUrl = typeof news.preview === 'string' ? news.preview : ''
  const rawTag = typeof news.tag === 'string' ? news.tag.trim() : ''
  const rawAppId = Number(news.appid ?? parsed?.extra?.appid) || 0
  const customPkg = typeof (news.android_pkg_name ?? parsed?.extra?.android_pkg_name ?? parsed?.extra?.packageName) === 'string'
    ? String(news.android_pkg_name ?? parsed?.extra?.android_pkg_name ?? parsed?.extra?.packageName).trim()
    : ''
  const customSig = typeof (news.android_signature ?? parsed?.extra?.android_signature ?? parsed?.extra?.signature) === 'string'
    ? String(news.android_signature ?? parsed?.extra?.android_signature ?? parsed?.extra?.signature).trim().toLowerCase()
    : ''
  const hasCustomIdentity = rawAppId > 0 && !!customPkg && /^[0-9a-f]{32}$/.test(customSig)
  const resolved = resolveLinkShareApp({ appId: rawAppId, url, tag: rawTag })

  return {
    app: app || 'com.tencent.tianxuan.share',
    appId: hasCustomIdentity ? rawAppId : resolved.appId,
    packageName: hasCustomIdentity ? customPkg : resolved.packageName,
    signature: hasCustomIdentity ? customSig : resolved.signature,
    title,
    summary,
    brief,
    url,
    pictureUrl,
    tag: rawTag || resolved.name,
  }
}

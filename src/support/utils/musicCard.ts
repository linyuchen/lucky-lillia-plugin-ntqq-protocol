import { hasCardToken } from './sign'

export type MusicPlatform = 'qq' | '163' | 'kugou' | 'kuwo' | 'migu'

export interface IdMusicCardData {
  type: MusicPlatform
  id: string | number
}

export interface CustomMusicCardData {
  type: MusicPlatform | 'custom'
  /** Jump URL */
  url: string
  audio: string
  title: string
  content?: string
  image?: string
  singer?: string
  /** Which platform a custom card shows as; QQ Music when left out. */
  subtype?: MusicPlatform
}

export type MusicCardData = IdMusicCardData | CustomMusicCardData

interface Song {
  title: string
  desc: string
  cover: string
  jumpUrl: string
  musicUrl: string
}

export interface MusicPlatformInfo {
  appid: number
  tag: string
  packageName: string
  signature: string
}

export const MUSIC_PLATFORMS: Record<MusicPlatform, MusicPlatformInfo> = {
  qq: {
    appid: 100497308,
    tag: 'QQ音乐',
    packageName: 'com.tencent.qqmusic',
    signature: 'cbd27cd7c861227d013a25b2d10f0799',
  },
  '163': {
    appid: 100495085,
    tag: '网易云音乐',
    packageName: 'com.netease.cloudmusic',
    signature: 'da6b069da1e2982db3e386233f68d76d',
  },
  kugou: {
    appid: 205141,
    tag: '酷狗音乐',
    packageName: 'com.kugou.android',
    signature: 'fe4a24d80fcf253a00676a808f62c2c6',
  },
  kuwo: {
    appid: 100243533,
    tag: '酷我音乐',
    packageName: 'cn.kuwo.player',
    signature: 'bf9ff4ffb4c558a34ee3fd52c223ebf5',
  },
  migu: {
    appid: 1101053067,
    tag: '咪咕音乐',
    packageName: 'cmccwm.mobilemusic',
    signature: '6cdc72a439cef99a3418d2a78aa28c73',
  },
}

const PLATFORMS = MUSIC_PLATFORMS

export interface ParsedMusicShare {
  platform: MusicPlatform
  appId: number
  packageName: string
  signature: string
  title: string
  summary: string
  brief: string
  url: string
  pictureUrl: string
  musicUrl: string
}

/**
 * Extracts `OidbSvc.0xb77_9` share parameters from an unsigned music card Ark JSON.
 * Returns `null` for non-music cards or cards that already carry a server signature token.
 */
export function parseUnsignedMusicCard(json: string): ParsedMusicShare | null {
  if (hasCardToken(json)) return null
  let parsed: any
  try {
    parsed = JSON.parse(json)
  } catch {
    return null
  }
  const music = parsed?.meta?.music
  if (!music || typeof music !== 'object') return null
  if (parsed?.app && parsed.app !== 'com.tencent.music.lua' && parsed?.view !== 'music') return null

  const rawAppId = Number(music.appid ?? parsed?.extra?.appid)
  const customPkg = typeof (music.android_pkg_name ?? parsed?.extra?.android_pkg_name ?? parsed?.extra?.packageName) === 'string'
    ? String(music.android_pkg_name ?? parsed?.extra?.android_pkg_name ?? parsed?.extra?.packageName).trim()
    : ''
  const customSig = typeof (music.android_signature ?? parsed?.extra?.android_signature ?? parsed?.extra?.signature) === 'string'
    ? String(music.android_signature ?? parsed?.extra?.android_signature ?? parsed?.extra?.signature).trim().toLowerCase()
    : ''
  const hasCustomIdentity = rawAppId > 0 && !!customPkg && /^[0-9a-f]{32}$/.test(customSig)
  const matched = (Object.entries(MUSIC_PLATFORMS) as [MusicPlatform, MusicPlatformInfo][])
    .find(([, info]) => info.appid === rawAppId)
  const [platform, info] = matched ?? (['qq', MUSIC_PLATFORMS.qq] as const)

  const title = typeof music.title === 'string' ? music.title.trim() : ''
  const url = typeof music.jumpUrl === 'string' ? music.jumpUrl.trim() : ''
  if (!title || !url) return null

  const summary = typeof music.desc === 'string' ? music.desc : ''
  const brief = typeof parsed?.prompt === 'string' && parsed.prompt.trim()
    ? parsed.prompt.trim()
    : `[分享]${title}`
  const pictureUrl = typeof music.preview === 'string' ? music.preview : ''
  const musicUrl = typeof music.musicUrl === 'string' ? music.musicUrl : ''

  return {
    platform,
    appId: hasCustomIdentity ? rawAppId : info.appid,
    packageName: hasCustomIdentity ? customPkg : info.packageName,
    signature: hasCustomIdentity ? customSig : info.signature,
    title,
    summary,
    brief,
    url,
    pictureUrl,
    musicUrl,
  }
}

const HEADERS = { 'User-Agent': 'Mozilla/5.0' }

/**
 * An unsigned music card (ark). Core.sendMessage has it signed with every other card; the sign service reads
 * meta.music and extra.appid (docs/card-message-sign.md).
 */
export async function buildMusicCard(data: MusicCardData): Promise<string> {
  const platform = 'id' in data ? data.type : data.subtype ?? (data.type === 'custom' ? 'qq' : data.type)
  const target = PLATFORMS[platform]
  if (!target) throw new Error(`不支持的音乐平台 ${platform}`)
  const { appid, tag } = target
  const song: Song = 'id' in data
    ? await lookupSong(data.type, String(data.id))
    : { title: data.title, desc: data.content ?? data.singer ?? '', cover: data.image ?? '', jumpUrl: data.url, musicUrl: data.audio }
  return JSON.stringify({
    app: 'com.tencent.music.lua',
    bizsrc: 'qqconnect.sdkshare_music',
    view: 'music',
    ver: '0.0.0.1',
    prompt: `[分享]${song.title}`,
    config: { type: 'normal', forward: 1 },
    extra: { app_type: 1, appid },
    meta: {
      music: {
        app_type: 1,
        appid,
        title: song.title,
        desc: song.desc,
        jumpUrl: song.jumpUrl,
        musicUrl: song.musicUrl,
        preview: song.cover,
        tag,
      },
    },
  })
}

/**
 * A signed music card from a music card service such as ss.xingzhige.com: song parameters in, the signed card out.
 * That service no longer looks QQ Music ids up, so those are looked up here and sent the custom way.
 */
export async function requestMusicCard(url: string, data: MusicCardData): Promise<string> {
  let body: object = data
  if ('id' in data && data.type === 'qq') {
    const song = await lookupSong('qq', String(data.id))
    body = { type: 'custom', url: song.jumpUrl, audio: song.musicUrl, title: song.title, singer: song.desc, image: song.cover }
  } else if (!('id' in data)) {
    // Services differ on which of the two they read
    body = { ...data, singer: data.singer ?? data.content, content: data.content ?? data.singer }
  }
  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  })
  const text = await resp.text()
  // A refusal can come back as HTTP 200 with a plain-text reason, which must not go out as a card
  if (!resp.ok || !hasCardToken(text)) throw new Error(text.trim() || `HTTP ${resp.status}`)
  return text
}

async function lookupSong(platform: MusicPlatform, id: string): Promise<Song> {
  if (platform === '163') return lookupNetease(id)
  if (platform === 'qq') return lookupQQ(id)
  throw new Error(`${PLATFORMS[platform].tag}只给 id 时查不到歌曲信息，请用 custom 写法给出标题、链接和音频地址`)
}

async function getJson(url: string): Promise<any> {
  const resp = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(10_000) })
  if (!resp.ok) throw new Error(`查询歌曲信息失败：HTTP ${resp.status}`)
  return resp.json()
}

async function lookupNetease(id: string): Promise<Song> {
  const res = await getJson(`https://music.163.com/api/song/detail/?ids=${encodeURIComponent(`[${id}]`)}`)
  const song = res?.songs?.[0]
  if (!song) throw new Error(`网易云音乐查不到歌曲 ${id}`)
  return {
    title: song.name,
    desc: (song.artists ?? []).map((artist: { name: string }) => artist.name).join('/'),
    cover: song.album?.picUrl ?? '',
    jumpUrl: `https://music.163.com/#/song?id=${id}`,
    musicUrl: `https://music.163.com/song/media/outer/url?id=${id}.mp3`,
  }
}

function musicu(data: object): Promise<any> {
  return getJson(`https://u.y.qq.com/cgi-bin/musicu.fcg?data=${encodeURIComponent(JSON.stringify(data))}`)
}

/** `id` is a numeric song id or a songmid. */
async function lookupQQ(id: string): Promise<Song> {
  const param = /^\d+$/.test(id) ? { song_id: Number(id) } : { song_mid: id }
  const res = await musicu({ songinfo: { module: 'music.pf_song_detail_svr', method: 'get_song_detail_yqq', param } })
  const track = res?.songinfo?.data?.track_info
  if (!track?.mid) throw new Error(`QQ音乐查不到歌曲 ${id}`)
  const jumpUrl = `https://i.y.qq.com/v8/playsong.html?songmid=${track.mid}`
  return {
    title: track.name,
    desc: (track.singer ?? []).map((singer: { name: string }) => singer.name).join('/'),
    cover: track.album?.mid ? `https://y.qq.com/music/photo_new/T002R300x300M000${track.album.mid}.jpg` : '',
    jumpUrl,
    // Without a logged-in vkey most songs get no stream URL: the card then opens the song page instead
    musicUrl: await qqStreamUrl(track.mid).catch(() => '') || jumpUrl,
  }
}

async function qqStreamUrl(mid: string): Promise<string> {
  const res = await musicu({
    req_0: {
      module: 'vkey.GetVkeyServer',
      method: 'CgiGetVkey',
      param: { guid: '10000', songmid: [mid], songtype: [0], uin: '0', loginflag: 1, platform: '20' },
    },
    comm: { uin: 0, format: 'json', ct: 24, cv: 0 },
  })
  const purl = res?.req_0?.data?.midurlinfo?.[0]?.purl
  const host = res?.req_0?.data?.sip?.[0]
  return purl && host ? host + purl : ''
}

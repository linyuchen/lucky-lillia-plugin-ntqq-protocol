import { Context } from 'cordis'
import { describe, expect, it, vi } from 'vitest'
import { Oidb } from '../../src/ntqqapi/proto'
import { ChatType, ElementType, type RawMessage } from '../../src/ntqqapi/types'
import { NTMsgApi } from '../../src/ntqqapi/api/msg'
import { buildMusicCard, MUSIC_PLATFORMS, parseUnsignedMusicCard } from '../../src/support/utils/musicCard'
import { buildLinkCard, LINK_SHARE_CLIENT, parseUnsignedLinkCard } from '../../src/support/utils/linkCard'
import { buildMiniAppCard, MINI_APP_PRESETS, parseUnsignedMiniAppCard } from '../../src/support/utils/miniAppCard'

function makeSignedMusicArk(title: string, url: string, token = 'abcdef0123456789abcdef0123456789') {
  return JSON.stringify({
    app: 'com.tencent.music.lua',
    view: 'music',
    ver: '0.0.0.1',
    prompt: `[分享]${title}`,
    config: { type: 'normal', forward: 1, ctime: 1798000000, token },
    meta: {
      music: {
        appid: MUSIC_PLATFORMS['163'].appid,
        title,
        desc: '周杰伦',
        jumpUrl: url,
        musicUrl: 'https://music.163.com/song/media/outer/url?id=186016.mp3',
        preview: 'https://example.com/cover.jpg',
        tag: '网易云音乐',
      },
    },
  })
}

async function createTestMsgApi(overrides: {
  shareMusic0xb77: ReturnType<typeof vi.fn>
  adaptMiniAppShare?: ReturnType<typeof vi.fn>
  getPSkey?: ReturnType<typeof vi.fn>
}) {
  const ctx = new Context()
  ctx.provide('qqProtocol' as never, {
    selfInfo: { uin: '10001', uid: 'u_self_10001', nick: 'Bot', online: true },
    shareMusic0xb77: overrides.shareMusic0xb77,
    adaptMiniAppShare: overrides.adaptMiniAppShare ?? vi.fn(async () => ({ retCode: -1, errMsg: 'mock', jsonData: '' })),
    getC2CRoamMessages: vi.fn(async () => ({ messages: [] })),
  } as never)
  ctx.provide('ntUserApi' as never, {
    getPSkey: overrides.getPSkey ?? vi.fn(async () => new Map()),
  } as never)
  ctx.provide('store' as never, {} as never)
  ctx.provide('ntFileApi' as never, {} as never)
  await ctx.use(NTMsgApi)
  return { ctx, api: ctx.ntMsgApi }
}

describe('built-in music card self-signing (OidbSvc.0xb77_9)', () => {
  it('parses unsigned music Ark JSON across supported platforms and ignores signed or non-music cards', async () => {
    const unsigned = await buildMusicCard({
      type: '163',
      title: '晴天',
      singer: '周杰伦',
      url: 'https://music.163.com/#/song?id=186016',
      audio: 'https://music.163.com/song/media/outer/url?id=186016.mp3',
      image: 'https://example.com/cover.jpg',
    })
    const parsed = parseUnsignedMusicCard(unsigned)
    expect(parsed).toEqual({
      platform: '163',
      appId: MUSIC_PLATFORMS['163'].appid,
      packageName: MUSIC_PLATFORMS['163'].packageName,
      signature: MUSIC_PLATFORMS['163'].signature,
      title: '晴天',
      summary: '周杰伦',
      brief: '[分享]晴天',
      url: 'https://music.163.com/#/song?id=186016',
      pictureUrl: 'https://example.com/cover.jpg',
      musicUrl: 'https://music.163.com/song/media/outer/url?id=186016.mp3',
    })

    expect(parseUnsignedMusicCard(makeSignedMusicArk('晴天', 'https://music.163.com/#/song?id=186016'))).toBeNull()
    expect(parseUnsignedMusicCard(JSON.stringify({ app: 'com.tencent.multimsg', meta: { detail: {} } }))).toBeNull()
  })

  it('encodes Oidb.ShareMusic0xb77Req with exact protobuf tags', () => {
    const encoded = Oidb.ShareMusic0xb77Req.encode({
      appId: 100495085n,
      appType: 1,
      msgStyle: 4,
      clientInfo: {
        platform: 1,
        sdkVersion: '0.0.0',
        androidPackageName: 'com.netease.cloudmusic',
        androidSignature: 'da6b069da1e2982db3e386233f68d76d',
      },
      extInfo: { customFeatureId: [], msgSeq: 12345n },
      sendType: 0,
      recvUin: 10001n,
      richMsgBody: {
        title: '晴天',
        summary: '周杰伦',
        brief: '[分享]晴天',
        url: 'https://music.163.com/#/song?id=186016',
        pictureUrl: 'https://example.com/cover.jpg',
        musicUrl: 'https://music.163.com/song/media/outer/url?id=186016.mp3',
      },
    })
    const decoded = Oidb.ShareMusic0xb77Req.decode(encoded)
    expect(decoded.appId).toBe(100495085n)
    expect(decoded.msgStyle).toBe(4)
    expect(decoded.sendType).toBe(0)
    expect(decoded.recvUin).toBe(10001n)
    expect(decoded.clientInfo.androidPackageName).toBe('com.netease.cloudmusic')
    expect(decoded.clientInfo.androidSignature).toBe('da6b069da1e2982db3e386233f68d76d')
    expect(decoded.richMsgBody.title).toBe('晴天')
    expect(decoded.richMsgBody.musicUrl).toContain('186016.mp3')
  })

  it('mints a signed music card via OidbSvc.0xb77_9 push echo and caches repeated requests', async () => {
    const unsigned = await buildMusicCard({
      type: '163',
      title: '晴天',
      singer: '周杰伦',
      url: 'https://music.163.com/#/song?id=186016',
      audio: 'https://music.163.com/song/media/outer/url?id=186016.mp3',
      image: 'https://example.com/cover.jpg',
    })
    const signedArk = makeSignedMusicArk('晴天', 'https://music.163.com/#/song?id=186016')

    let hostCtx!: Context
    const shareMusic0xb77 = vi.fn(async () => {
      queueMicrotask(() => {
        const echo = {
          chatType: ChatType.C2C,
          peerUin: 10001,
          senderUin: 10001,
          msgTime: Math.floor(Date.now() / 1000),
          elements: [{ elementType: ElementType.Ark, arkElement: { bytesData: signedArk } }],
        } as unknown as RawMessage
        void hostCtx.parallel('nt/message-sent', { message: echo })
      })
      return { errorCode: 0, errorMsg: '', wording: '', developMsg: '', msgSeq: 1n }
    })

    const { ctx, api } = await createTestMsgApi({ shareMusic0xb77 })
    hostCtx = ctx
    try {
      const first = await api.signCard(unsigned)
      expect(first).toBe(signedArk)
      expect(shareMusic0xb77).toHaveBeenCalledTimes(1)
      expect(shareMusic0xb77).toHaveBeenCalledWith(expect.objectContaining({
        appId: MUSIC_PLATFORMS['163'].appid,
        sendType: 0,
        recvUin: 10001,
        title: '晴天',
      }))

      // Second call with the same card hits the 30-minute memory cache without another 0xb77_9 RPC.
      const second = await api.signCard(unsigned)
      expect(second).toBe(signedArk)
      expect(shareMusic0xb77).toHaveBeenCalledTimes(1)
    } finally {
      await ctx.fiber.dispose()
    }
  })

  it('surfaces a clear error when desktop protocol rejects 0xb77_9 with errorCode 319 and web fallback is unavailable', async () => {
    const unsigned = await buildMusicCard({
      type: 'qq',
      title: '夜曲',
      singer: '周杰伦',
      url: 'https://i.y.qq.com/v8/playsong.html?songmid=001',
      audio: 'https://i.y.qq.com/v8/playsong.html?songmid=001',
    })
    const shareMusic0xb77 = vi.fn(async () => ({
      errorCode: 319,
      errorMsg: '[oidb] rule type not match appid',
      wording: '',
      developMsg: '',
      msgSeq: 2n,
    }))
    const { ctx, api } = await createTestMsgApi({ shareMusic0xb77 })
    try {
      await expect(api.signCard(unsigned)).rejects.toThrow(/错误码 319.*musicCardSignUrl/)
    } finally {
      await ctx.fiber.dispose()
    }
  })

  it('signs unsigned link-share cards via GenSignedArk (falling back from vip to qzone) without 0xb77_9', async () => {
    const unsigned = buildLinkCard({
      title: 'LuckyLilliaBot',
      url: 'https://github.com/LuckyLilliaDev/LuckyLilliaBot',
      desc: 'NTQQ Bot Framework',
      image: 'https://example.com/logo.png',
    })
    expect(parseUnsignedLinkCard(unsigned)).toMatchObject({
      app: 'com.tencent.tianxuan.share',
      title: 'LuckyLilliaBot',
      url: 'https://github.com/LuckyLilliaDev/LuckyLilliaBot',
    })

    const signedLinkArk = JSON.stringify({
      ...JSON.parse(unsigned),
      config: { type: 'normal', forward: 1, ctime: 1798000000, token: '11223344556677889900aabbccddeeff' },
    })

    const originalFetch = globalThis.fetch
    const fetchMock = vi.fn(async (input: string | URL | Request) => {
      const url = String(input)
      if (url.includes('zb.vip.qq.com')) {
        return new Response(JSON.stringify({ code: -1 }), { status: 200 })
      }
      if (url.includes('act.qzone.qq.com')) {
        return new Response(JSON.stringify({ data: { signed_ark: signedLinkArk } }), { status: 200 })
      }
      return new Response('not found', { status: 404 })
    })
    globalThis.fetch = fetchMock as typeof fetch

    const shareMusic0xb77 = vi.fn()
    const getPSkey = vi.fn(async () => new Map([
      ['vip.qq.com', 'vip_pskey_test'],
      ['qzone.qq.com', 'qzone_pskey_test'],
    ]))
    const { ctx, api } = await createTestMsgApi({ shareMusic0xb77, getPSkey })
    try {
      const peer = { chatType: ChatType.Group, peerUid: '545402644' }
      const signed = await api.signCard(unsigned, peer)
      expect(signed).toBe(signedLinkArk)
      expect(shareMusic0xb77).not.toHaveBeenCalled()
      expect(fetchMock).toHaveBeenCalledTimes(2)

      // Same card + same peer hits cache
      const cached = await api.signCard(unsigned, peer)
      expect(cached).toBe(signedLinkArk)
      expect(fetchMock).toHaveBeenCalledTimes(2)
    } finally {
      globalThis.fetch = originalFetch
      await ctx.fiber.dispose()
    }
  })

  it('resolves known app identities (Bilibili, Zhihu, Weibo, Xiaohongshu) from URL or tag', () => {
    const bili = parseUnsignedLinkCard(buildLinkCard({
      title: 'B站测试视频',
      url: 'https://www.bilibili.com/video/BV1xx411c7mD',
    }))
    expect(bili).toMatchObject({
      appId: 100951776,
      packageName: 'tv.danmaku.bili',
      signature: '7194d531cbe7960a22007b9f6bdaa38b',
      tag: '哔哩哔哩',
    })

    const zhihu = parseUnsignedLinkCard(buildLinkCard({
      title: '知乎回答',
      url: 'https://www.zhihu.com/question/123456',
    }))
    expect(zhihu).toMatchObject({ appId: 100490701, packageName: 'com.zhihu.android', tag: '知乎' })

    const weibo = parseUnsignedLinkCard(buildLinkCard({
      title: '微博动态',
      url: 'https://weibo.com/123456/AbCdEf',
    }))
    expect(weibo).toMatchObject({ appId: 100736903, packageName: 'com.sina.weibo', tag: '微博' })

    const xhs = parseUnsignedLinkCard(buildLinkCard({
      title: '小红书笔记',
      url: 'https://www.xiaohongshu.com/explore/123',
    }))
    expect(xhs).toMatchObject({ appId: 100507190, packageName: 'com.xingin.xhs', tag: '小红书' })
  })

  it('falls back to OidbSvc.0xb77_9 (msgStyle=0) for link cards when GenSignedArk is unavailable', async () => {
    const structMsgCard = JSON.stringify({
      app: 'com.tencent.structmsg',
      view: 'news',
      prompt: '[分享]GitHub',
      meta: {
        news: {
          title: 'GitHub',
          desc: 'Where the world builds software',
          jumpUrl: 'https://github.com',
          preview: 'https://example.com/gh.png',
        },
      },
    })
    const signedNewsArk = JSON.stringify({
      app: 'com.tencent.structmsg',
      view: 'news',
      prompt: '[分享]GitHub',
      config: { type: 'normal', forward: 1, ctime: 1798000000, token: 'ffeeddccbbaa00998877665544332211' },
      meta: { news: { title: 'GitHub', jumpUrl: 'https://github.com' } },
    })

    let hostCtx!: Context
    const shareMusic0xb77 = vi.fn(async () => {
      queueMicrotask(() => {
        const echo = {
          chatType: ChatType.C2C,
          peerUin: 10001,
          senderUin: 10001,
          msgTime: Math.floor(Date.now() / 1000),
          elements: [{ elementType: ElementType.Ark, arkElement: { bytesData: signedNewsArk } }],
        } as unknown as RawMessage
        void hostCtx.parallel('nt/message-sent', { message: echo })
      })
      return { errorCode: 0, errorMsg: '', wording: '', developMsg: '', msgSeq: 3n }
    })

    const { ctx, api } = await createTestMsgApi({ shareMusic0xb77 })
    hostCtx = ctx
    try {
      const signed = await api.signCard(structMsgCard)
      expect(signed).toBe(signedNewsArk)
      expect(shareMusic0xb77).toHaveBeenCalledWith(expect.objectContaining({
        appId: LINK_SHARE_CLIENT.appId,
        packageName: LINK_SHARE_CLIENT.packageName,
        musicUrl: '',
        title: 'GitHub',
        url: 'https://github.com',
      }))
    } finally {
      await ctx.fiber.dispose()
    }
  })

  it('supports custom OpenSDK (appid, android_pkg_name, android_signature) passthrough for arbitrary apps', () => {
    const customCard = JSON.stringify({
      app: 'com.tencent.tuwen.lua',
      view: 'news',
      prompt: '[分享]任意App',
      meta: {
        news: {
          appid: 1101234567,
          android_pkg_name: 'com.example.customapp',
          android_signature: '0123456789abcdef0123456789abcdef',
          title: '任意App测试',
          desc: '自定义三元组透传',
          jumpUrl: 'https://example.com/post/1',
        },
      },
    })
    expect(parseUnsignedLinkCard(customCard)).toMatchObject({
      appId: 1101234567,
      packageName: 'com.example.customapp',
      signature: '0123456789abcdef0123456789abcdef',
    })
  })

  it('signs arbitrary QQ MiniApp large-image cards synchronously via LightAppSvc.mini_app_share.AdaptShareInfo', async () => {
    const unsigned = buildMiniAppCard({
      appId: MINI_APP_PRESETS.bilibili.appId,
      title: '哔哩哔哩',
      desc: 'B站大图卡片单测',
      cover: 'https://example.com/bili.jpg',
      url: 'https://www.bilibili.com/video/BV1GJ411x7h7',
      jumpPath: 'pages/video/video?bvid=BV1GJ411x7h7',
    })
    expect(parseUnsignedMiniAppCard(unsigned)).toMatchObject({
      appId: '1109937557',
      desc: 'B站大图卡片单测',
      url: 'https://www.bilibili.com/video/BV1GJ411x7h7',
    })

    const adaptMiniAppShare = vi.fn(async () => ({
      retCode: 0,
      errMsg: '',
      jsonData: JSON.stringify({
        appName: 'com.tencent.miniapp_01',
        appView: 'view_8C8E89B49BE609866298ADDFF2DBABA4',
        ver: '1.0.0.19',
        prompt: '[QQ小程序]B站大图卡片单测',
        config: { type: 'normal', forward: 1, ctime: 1798447363, token: 'cc0e21a68acc791a608d4c55bf7a509e' },
        metaData: {
          detail_1: {
            appid: '1109937557',
            title: '哔哩哔哩',
            desc: 'B站大图卡片单测',
            qqdocurl: 'https://www.bilibili.com/video/BV1GJ411x7h7',
          },
        },
      }),
    }))
    const shareMusic0xb77 = vi.fn()
    const { ctx, api } = await createTestMsgApi({ shareMusic0xb77, adaptMiniAppShare })
    try {
      const signed = await api.signCard(unsigned)
      const parsed = JSON.parse(signed)
      expect(parsed.app).toBe('com.tencent.miniapp_01')
      expect(parsed.config.token).toBe('cc0e21a68acc791a608d4c55bf7a509e')
      expect(parsed.meta.detail_1.title).toBe('哔哩哔哩')
      expect(shareMusic0xb77).not.toHaveBeenCalled()
      expect(adaptMiniAppShare).toHaveBeenCalledTimes(1)

      // Cache hit on second call
      const cached = await api.signCard(unsigned)
      expect(cached).toBe(signed)
      expect(adaptMiniAppShare).toHaveBeenCalledTimes(1)
    } finally {
      await ctx.fiber.dispose()
    }
  })
})

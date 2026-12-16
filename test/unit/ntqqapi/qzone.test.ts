import { Context } from 'cordis'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { NTWebApi } from '../../../src/ntqqapi/api/webapi'
import {
  decodeGetFeedDetailRsp,
  decodeGetPublicRecomFeedsRsp,
  decodeQzoneV4Envelope,
  encodeGetFeedDetailReq,
  encodeGetPublicRecomFeedsReq,
  QZONE_V4_CMDS,
} from '../../../src/ntqqapi/proto/qzone'

function encodeVarint(v: number | bigint): number[] {
  let n = typeof v === 'bigint' ? v : BigInt(v)
  if (n < 0n) n = BigInt.asUintN(64, n)
  const out: number[] = []
  while (n >= 0x80n) {
    out.push(Number((n & 0x7fn) | 0x80n))
    n >>= 7n
  }
  out.push(Number(n))
  return out
}

function pbVarint(field: number, value: number | bigint): number[] {
  return [...encodeVarint((field << 3) | 0), ...encodeVarint(value)]
}

function pbBytes(field: number, bytes: Uint8Array | number[]): number[] {
  const arr = Array.isArray(bytes) ? bytes : [...bytes]
  return [...encodeVarint((field << 3) | 2), ...encodeVarint(arr.length), ...arr]
}

function pbString(field: number, value: string): number[] {
  return pbBytes(field, Buffer.from(value, 'utf8'))
}

function buildEnvelope(body: number[], retCode = 0, errMsg = ''): Uint8Array {
  return Uint8Array.from([
    ...pbVarint(1, 1),
    ...pbVarint(2, retCode),
    ...(errMsg ? pbString(3, errMsg) : []),
    ...(body.length > 0 ? pbBytes(4, body) : []),
  ])
}

function buildMockStFeedRaw(options: { feedId: string; uin: string; nickname: string; content: string; isAd?: boolean }) {
  const common = [
    ...pbVarint(1, 311),
    ...pbVarint(3, 1730000000),
    ...pbString(4, options.feedId),
    ...pbBytes(15, Buffer.from('union-' + options.feedId)),
  ]
  const user = [...pbString(2, options.nickname), ...pbString(13, options.uin)]
  const cellUser = pbBytes(1, user)
  const cellSummary = pbBytes(1, pbString(2, options.content))
  const photoSpec = [
    ...pbString(1, 'https://example.com/origin.jpg'),
    ...pbVarint(2, 1080),
    ...pbVarint(3, 720),
  ]
  const stImage = [...pbString(3, 'lloc-1'), ...pbBytes(4, [...pbVarint(1, 1), ...pbBytes(2, photoSpec)])]
  const mediaItem = [...pbVarint(1, 0), ...pbBytes(2, stImage)]
  const cellMedia = pbBytes(1, mediaItem)
  const reply = [
    ...pbString(1, 'r1'),
    ...pbBytes(2, [...pbString(2, 'Replier'), ...pbString(13, '20002')]),
    ...pbBytes(3, pbString(2, 'hello reply')),
    ...pbVarint(4, 1730000200),
    ...pbBytes(6, [...pbString(2, 'Commenter'), ...pbString(13, '20001')]),
    ...pbBytes(7, [...pbVarint(2, 3), ...pbVarint(3, 1)]),
  ]
  const comment = [
    ...pbString(1, 'c1'),
    ...pbBytes(2, [...pbString(2, 'Commenter'), ...pbString(13, '20001')]),
    ...pbBytes(3, pbString(2, 'nice post')),
    ...pbVarint(4, 1730000100),
    ...pbBytes(5, reply),
    ...pbBytes(9, [...pbVarint(2, 5), ...pbVarint(3, 0)]),
  ]
  const cellComment = [...pbVarint(1, 12), ...pbBytes(2, comment)]
  const likeMan = pbBytes(1, [...pbString(2, 'Liker'), ...pbString(13, '50001')])
  const cellLike = [...pbVarint(1, 99), ...pbVarint(2, 1), ...pbBytes(3, likeMan), ...pbString(4, 'like-key-1')]
  const cellVisitor = pbVarint(1, 1234)
  const cellTail = pbString(1, 'Xiaomi 14')
  const cellOrigin = [
    ...pbBytes(1, pbString(4, 'orig-f0')),
    ...pbBytes(2, pbBytes(1, [...pbString(2, 'OrigUser'), ...pbString(13, '40001')])),
    ...pbBytes(4, pbBytes(1, pbString(2, 'Original content'))),
  ]
  const cellForward = pbVarint(1, 7)
  const archiveInfo = [...pbVarint(1, 2), ...pbString(2, 'ARCHIVED'), ...pbBytes(4, pbString(2, '好友爱看'))]
  const cellPublic = [
    ...pbBytes(4, pbBytes(2, archiveInfo)),
    ...pbString(10, JSON.stringify({ content_category_lv1: '生活', content_category_lv2: '日常' })),
  ]

  return [
    ...pbBytes(1, common),
    ...pbBytes(2, cellUser),
    ...pbBytes(4, cellSummary),
    ...pbBytes(5, cellMedia),
    ...pbBytes(7, cellComment),
    ...pbBytes(8, cellLike),
    ...pbBytes(11, cellVisitor),
    ...pbBytes(13, cellTail),
    ...pbBytes(15, cellOrigin),
    ...pbBytes(20, cellForward),
    ...(options.isAd ? pbBytes(24, [1]) : []),
    ...pbBytes(32, Buffer.from('recom-bytes')),
    ...pbBytes(33, cellPublic),
  ]
}

function buildMockClientFeed(options: { feedId: string; uin: string; nickname: string; content: string; isAd?: boolean }) {
  return pbBytes(1, buildMockStFeedRaw(options))
}

function buildMockAlbum(id: string, name: string) {
  const coverImg = pbBytes(5, [...pbString(1, 'https://example.com/cover.jpg'), ...pbVarint(2, 400), ...pbVarint(3, 300)])
  const cover = [...pbVarint(1, 0), ...pbBytes(2, coverImg)]
  return [
    ...pbString(1, id),
    ...pbString(2, '10001'),
    ...pbString(3, name),
    ...pbString(4, 'Album description'),
    ...pbVarint(5, 1730000001),
    ...pbVarint(6, 1730000002),
    ...pbVarint(7, 1730000003),
    ...pbVarint(8, 12),
    ...pbBytes(9, cover),
    ...pbBytes(10, [...pbString(2, 'Me'), ...pbString(13, '10001')]),
  ]
}

describe('Qzone V4 tRPC proto & NTWebApi methods', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('encodes and decodes GetPublicRecomFeeds with ad filtering, likeKey, origin feed, media, and comments', () => {
    const { packet, refreshId } = encodeGetPublicRecomFeedsReq('10001', { attachInfo: 'cursor-1', refreshId: 'ref-1' })
    expect(refreshId).toBe('ref-1')
    expect(decodeQzoneV4Envelope(packet)?.body.length).toBeGreaterThan(0)

    const normalFeed = buildMockClientFeed({ feedId: 'f1', uin: '30001', nickname: 'Alice', content: 'Hello Qzone' })
    const adFeed = buildMockClientFeed({ feedId: 'ad1', uin: '30002', nickname: 'AdBot', content: 'Buy now', isAd: true })
    const header = [
      ...pbString(1, '好友爱看'),
      ...pbString(5, '精选推荐'),
      ...pbString(9, JSON.stringify({ contribute_guide_text: '快来投稿' })),
    ]
    const footer = pbString(1, '到底啦')
    const rspBytes = buildEnvelope([
      ...pbBytes(2, normalFeed),
      ...pbBytes(2, adFeed),
      ...pbString(3, 'next-cursor'),
      ...pbVarint(4, 1),
      ...pbBytes(8, header),
      ...pbBytes(9, footer),
    ])

    const filtered = decodeGetPublicRecomFeedsRsp(rspBytes, true)!
    expect(filtered.feeds).toHaveLength(1)
    expect(filtered.feeds[0]).toMatchObject({
      feedId: 'f1',
      uin: '30001',
      nickname: 'Alice',
      content: 'Hello Qzone',
      likeKey: 'like-key-1',
      likeCount: 99,
      isLiked: true,
      commentCount: 12,
      shareCount: 7,
      badgeKind: 'recom',
      category: '日常',
      forwarded: { feedId: 'orig-f0', uin: '40001', nickname: 'OrigUser', content: 'Original content', media: [] },
    })
    expect(filtered.feeds[0].likeUsers[0]).toMatchObject({ uin: '50001', nickname: 'Liker' })
    expect(filtered.feeds[0].media[0]).toMatchObject({ type: 'image', lloc: 'lloc-1', width: 1080, height: 720 })
    expect(decodeGetPublicRecomFeedsRsp(rspBytes, false)!.feeds).toHaveLength(2)
  })

  it('routes all feed reader, writer, interaction, and personal album APIs through QzoneV4Service tRPC', async () => {
    const ctx = new Context()
    const seenCmds: string[] = []
    const clientFeed = buildMockClientFeed({ feedId: 'f9', uin: '30009', nickname: 'Bob', content: 'Live feed' })
    const rawStFeed = buildMockStFeedRaw({ feedId: 'pub1', uin: '10001', nickname: 'Me', content: 'Published via tRPC' })
    const albumBytes = buildMockAlbum('alb-1', 'Travel')
    const commentBytes = [
      ...pbString(1, 'cmt-88'),
      ...pbBytes(2, [...pbString(2, 'Me'), ...pbString(13, '10001')]),
      ...pbBytes(3, pbString(2, 'nice')),
      ...pbVarint(4, 1730000500),
    ]
    const replyBytes = [
      ...pbString(1, 'rep-99'),
      ...pbBytes(2, [...pbString(2, 'Me'), ...pbString(13, '10001')]),
      ...pbBytes(3, pbString(2, 'agreed')),
      ...pbVarint(4, 1730000600),
      ...pbBytes(6, [...pbString(2, 'Bob'), ...pbString(13, '30009')]),
    ]

    const sendPB = vi.fn(async (cmd: string) => {
      seenCmds.push(cmd)
      const ok = (body: number[]) => ({ cmd, pb: Buffer.from(buildEnvelope(body)).toString('hex') })
      switch (cmd) {
        case QZONE_V4_CMDS.GetPublicRecomFeeds:
        case QZONE_V4_CMDS.GetFriendFeeds:
        case QZONE_V4_CMDS.GetMainPageFeeds:
          return ok([...pbBytes(2, clientFeed), ...pbString(3, 'cur2'), ...pbVarint(4, 1)])
        case QZONE_V4_CMDS.GetShuoshuoList:
          return ok([...pbBytes(2, clientFeed), ...pbString(3, 'cur3'), ...pbVarint(4, 1), ...pbVarint(5, 42)])
        case QZONE_V4_CMDS.GetMainPageHead:
          return ok([
            ...pbBytes(3, [...pbString(1, '30009'), ...pbString(2, 'https://a.example/av.jpg'), ...pbString(3, 'Bob'), ...pbString(4, 'BobSpace'), ...pbString(5, 'Bio')]),
            ...pbBytes(4, [...pbVarint(1, 10), ...pbVarint(2, 0), ...pbVarint(3, 20), ...pbVarint(4, 30), ...pbVarint(5, 400), ...pbVarint(6, 5)]),
            ...pbBytes(9, [...pbVarint(1, 1), ...pbVarint(2, 1)]),
          ])
        case QZONE_V4_CMDS.GetFeedDetail:
          return ok([...pbBytes(2, clientFeed), ...pbVarint(4, 0)])
        case QZONE_V4_CMDS.GetComment:
          return ok([...pbBytes(2, [...pbVarint(1, 5), ...pbBytes(2, commentBytes)]), ...pbVarint(3, 1), ...pbString(4, 'c-next')])
        case QZONE_V4_CMDS.GetReplies:
          return ok([...pbVarint(2, 3), ...pbBytes(3, replyBytes), ...pbVarint(4, 0), ...pbString(5, '')])
        case QZONE_V4_CMDS.DoLike:
        case QZONE_V4_CMDS.UnLike:
          return ok(pbBytes(2, [...pbString(1, 'like-key-1'), ...pbVarint(2, 100), ...pbVarint(3, cmd === QZONE_V4_CMDS.DoLike ? 1 : 0)]))
        case QZONE_V4_CMDS.AddComment:
          return ok(pbBytes(2, commentBytes))
        case QZONE_V4_CMDS.AddReply:
          return ok(pbBytes(2, replyBytes))
        case QZONE_V4_CMDS.PublishFeed:
          return ok([...pbBytes(2, rawStFeed), ...pbVarint(3, 1730009999)])
        case QZONE_V4_CMDS.ForwardFeed:
          return ok(pbBytes(2, Buffer.from('fwd-union')))
        case QZONE_V4_CMDS.GetAlbumList:
          return ok([...pbBytes(1, albumBytes), ...pbString(2, 'alb-next'), ...pbVarint(3, 1)])
        case QZONE_V4_CMDS.GetAlbumMediaList: {
          const img = pbBytes(5, [...pbString(1, 'https://example.com/p1.jpg'), ...pbVarint(2, 800), ...pbVarint(3, 600)])
          const media = [...pbVarint(1, 0), ...pbBytes(2, [...pbString(3, 'pic-1'), ...img])]
          return ok([...pbBytes(1, albumBytes), ...pbBytes(3, media), ...pbString(6, 'm-next'), ...pbVarint(7, 1)])
        }
        case QZONE_V4_CMDS.CreateAlbum:
          return ok(pbBytes(1, albumBytes))
        case QZONE_V4_CMDS.GetQzoneRightMix:
          return ok(pbBytes(1, [...pbVarint(1, 5), ...pbString(2, '20001')]))
        default:
          return ok([])
      }
    })

    ctx.provide('qqProtocol', { selfInfo: { uin: '10001', uid: 'u_1', nick: 'Me', online: true }, sendPB })
    ctx.provide('ntUserApi', {
      getPSkey: vi.fn(async () => new Map([['qzone.qq.com', 'pskey_1']])),
      getClientKey: vi.fn(),
    })
    await ctx.plugin(NTWebApi)

    // Readers
    const friendFeeds = await ctx.ntWebApi.getQzoneFriendFeeds()
    expect(friendFeeds.feeds[0].feedId).toBe('f9')
    expect(friendFeeds.hasMore).toBe(true)

    const userFeeds = await ctx.ntWebApi.getQzoneUserFeeds({ uin: 30009, count: 10 })
    expect(userFeeds.total).toBe(42)

    const mainFeeds = await ctx.ntWebApi.getQzoneMainPageFeeds({ uin: 30009 })
    expect(mainFeeds.feeds).toHaveLength(1)

    const head = await ctx.ntWebApi.getQzoneMainPageHead({ uin: 30009 })
    expect(head).toMatchObject({
      uin: '30009',
      nickname: 'Bob',
      signature: 'Bio',
      isSpecialCare: true,
      counts: { feeds: 10, photos: 20, messages: 30, visitors: 400, todayVisitors: 5 },
    })

    const unionIdBase64 = friendFeeds.feeds[0].unionIdBase64
    const detail = await ctx.ntWebApi.getQzoneFeedDetail({ unionIdBase64 })
    expect(detail.feed?.feedId).toBe('f9')

    const comments = await ctx.ntWebApi.getQzoneFeedComments({ unionIdBase64 })
    expect(comments).toMatchObject({ total: 5, attachInfo: 'c-next', hasMore: true })
    expect(comments.comments[0].id).toBe('cmt-88')

    const replies = await ctx.ntWebApi.getQzoneCommentReplies({ unionIdBase64, commentId: 'cmt-88' })
    expect(replies).toMatchObject({ total: 3, hasMore: false })
    expect(replies.replies[0].id).toBe('rep-99')

    // Interactions
    const likeRes = await ctx.ntWebApi.likeQzoneFeed({ unionIdBase64, likeKey: 'like-key-1', like: true })
    expect(likeRes).toMatchObject({ ok: true, isLiked: true, likeCount: 100 })
    const unlikeRes = await ctx.ntWebApi.likeQzoneFeed({ unionIdBase64, like: false })
    expect(unlikeRes).toMatchObject({ ok: true, isLiked: false })

    const addCmt = await ctx.ntWebApi.commentQzoneFeed({ unionIdBase64, content: 'nice' })
    expect(addCmt).toMatchObject({ ok: true, commentId: 'cmt-88' })
    const addRep = await ctx.ntWebApi.commentQzoneFeed({ unionIdBase64, content: 'agreed', replyCommentId: 'cmt-88', replyTargetUin: 30009 })
    expect(addRep).toMatchObject({ ok: true, commentId: 'rep-99' })
    expect(await ctx.ntWebApi.deleteQzoneComment({ unionIdBase64, commentId: 'cmt-88' })).toMatchObject({ ok: true })
    expect(await ctx.ntWebApi.deleteQzoneComment({ unionIdBase64, commentId: 'cmt-88', replyId: 'rep-99' })).toMatchObject({ ok: true })
    expect(await ctx.ntWebApi.setQzoneSpecialCare({ uins: [30009], enable: true })).toMatchObject({ ok: true })
    expect(await ctx.ntWebApi.setQzoneSpecialCare({ uins: [30009], enable: false })).toMatchObject({ ok: true })

    // FeedsWriter
    const pub = await ctx.ntWebApi.publishQzoneMood({ content: 'Published via tRPC', visibility: 'private' })
    expect(pub).toMatchObject({ ok: true, feedId: 'pub1', createdAt: 1730009999 })
    const fwd = await ctx.ntWebApi.forwardQzoneFeed({ unionIdBase64, content: 'repost' })
    expect(fwd).toMatchObject({ ok: true, unionIdBase64: Buffer.from('fwd-union').toString('base64') })
    expect(await ctx.ntWebApi.setQzoneFeedTop({ unionIdBase64, top: true })).toMatchObject({ ok: true })
    expect(await ctx.ntWebApi.setQzoneFeedTop({ unionIdBase64, top: false })).toMatchObject({ ok: true })
    expect(await ctx.ntWebApi.setQzoneFeedPrivate({ unionIdBase64 })).toMatchObject({ ok: true })
    expect(await ctx.ntWebApi.setQzoneFeedRight({ unionIdBase64, visibility: 'friends' })).toMatchObject({ ok: true })
    expect(await ctx.ntWebApi.deleteQzoneMood({ unionIdBase64 })).toMatchObject({ ok: true })

    // Personal albums
    const albums = await ctx.ntWebApi.getQzoneAlbumList()
    expect(albums.albums[0]).toMatchObject({ albumId: 'alb-1', name: 'Travel', mediaCount: 12, coverUrl: 'https://example.com/cover.jpg' })
    const albumMedia = await ctx.ntWebApi.getQzoneAlbumMediaList({ albumId: 'alb-1' })
    expect(albumMedia.media[0]).toMatchObject({ lloc: 'pic-1', originUrl: 'https://example.com/p1.jpg' })
    const createdAlb = await ctx.ntWebApi.createQzoneAlbum({ name: 'Travel', desc: 'Album description' })
    expect(createdAlb).toMatchObject({ ok: true, album: { albumId: 'alb-1' } })
    expect(await ctx.ntWebApi.editQzoneAlbum({ albumId: 'alb-1', name: 'Travel 2' })).toMatchObject({ ok: true })
    expect(await ctx.ntWebApi.deleteQzoneAlbumMedia({ albumId: 'alb-1', picIds: ['pic-1'] })).toMatchObject({ ok: true })
    expect(await ctx.ntWebApi.deleteQzoneAlbum({ albumId: 'alb-1' })).toMatchObject({ ok: true })

    // Space access right
    const sr = await ctx.ntWebApi.getQzoneSpaceRight()
    expect(sr).toMatchObject({ uin: '10001', visibility: 'private', flags: [5], whiteUins: ['20001'] })
    expect(await ctx.ntWebApi.setQzoneSpaceRight({ visibility: 'public' })).toMatchObject({ ok: true })

    expect(seenCmds).toContain(QZONE_V4_CMDS.GetFriendFeeds)
    expect(seenCmds).toContain(QZONE_V4_CMDS.PublishFeed)
    expect(seenCmds).toContain(QZONE_V4_CMDS.DoLike)
    expect(seenCmds).toContain(QZONE_V4_CMDS.AddComment)
    expect(seenCmds).toContain(QZONE_V4_CMDS.GetAlbumList)
    expect(seenCmds).toContain(QZONE_V4_CMDS.CreateAlbum)

    await ctx.fiber.dispose()
  })

  it('uploads images before tRPC PublishFeed and fetches like lists via QZone CGI', async () => {
    const ctx = new Context()
    const sendPB = vi.fn(async (cmd: string) => {
      if (cmd === QZONE_V4_CMDS.AddComment) {
        return { cmd, pb: Buffer.from(buildEnvelope(pbBytes(2, pbString(1, 'img-cmt-1')))).toString('hex') }
      }
      return {
        cmd,
        pb: Buffer.from(buildEnvelope([...pbBytes(2, buildMockStFeedRaw({ feedId: 'img-f1', uin: '10001', nickname: 'Me', content: 'with pic' })), ...pbVarint(3, 1730010000)])).toString('hex'),
      }
    })
    ctx.provide('qqProtocol', { selfInfo: { uin: '10001', uid: 'u_1', nick: 'Me', online: true }, sendPB })
    ctx.provide('ntUserApi', {
      getPSkey: vi.fn(async () => new Map([['qzone.qq.com', 'pskey_xyz']])),
      getClientKey: vi.fn(async () => ({ clientKey: 'ck', expireTime: 0, clientKeyIndex: 0 })),
    })
    await ctx.plugin(NTWebApi)
    vi.spyOn(ctx.ntWebApi, 'getCookies').mockResolvedValue({ skey: '@skey123', p_skey: 'pskey_xyz' })

    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes('cgi_upload_image')) {
        return new Response(
          '<script>frameElement.callback({"ret":0,"data":{"url":"https://a.photo.store.qq.com/img?bo=ABC123","albumid":"alb1","lloc":"lloc1","sloc":"sloc1","type":2,"width":640,"height":480}});</script>',
          { status: 200 },
        )
      }
      if (url.includes('get_like_list_app')) {
        return new Response('_Callback({"code":0,"data":{"total_number":2,"is_dolike":1,"like_uin_info":[{"fuin":20001,"nick":"Bob","portrait":"https://q.example/bob.jpg","gender":"男"}]}});', { status: 200 })
      }
      throw new Error('unexpected url: ' + url)
    })
    vi.stubGlobal('fetch', fetchMock)

    const pub = await ctx.ntWebApi.publishQzoneMood({
      content: 'with pic',
      images: [Buffer.from('fake-png')],
      visibility: 'public',
    })
    expect(pub).toMatchObject({ ok: true, feedId: 'img-f1' })
    expect(sendPB).toHaveBeenCalledWith(QZONE_V4_CMDS.PublishFeed, expect.any(Buffer), expect.any(Number))

    const imgCmt = await ctx.ntWebApi.commentQzoneFeed({
      unionIdBase64: Buffer.from('union-f1').toString('base64'),
      images: [Buffer.from('fake-png')],
    })
    expect(imgCmt).toMatchObject({ ok: true, commentId: 'img-cmt-1' })
    expect(sendPB).toHaveBeenCalledWith(QZONE_V4_CMDS.AddComment, expect.any(Buffer), expect.any(Number))

    const likeList = await ctx.ntWebApi.getQzoneLikeList({ uin: 30001, feedId: 'f1' })
    expect(likeList).toMatchObject({ total: 2, isLiked: true })
    expect(likeList.likes[0].uin).toBe('20001')

    // Direct proto round-trip check
    const req = encodeGetFeedDetailReq('10001', Buffer.from('union-f1'), Buffer.from('recom-bytes'), 'p2')
    expect(decodeQzoneV4Envelope(req)?.body.length).toBeGreaterThan(0)
    const rsp = decodeGetFeedDetailRsp(buildEnvelope([...pbBytes(2, buildMockClientFeed({ feedId: 'f1', uin: '30001', nickname: 'Alice', content: 'detail' })), ...pbVarint(4, 0)]))
    expect(rsp?.feed?.content).toBe('detail')

    await ctx.fiber.dispose()
  })

  it('covers extended tRPC relationship, memory, album media, and Web CGI guestbook/visitor APIs', async () => {
    const ctx = new Context()
    const rawFeed = buildMockStFeedRaw({ feedId: 'tag-f1', uin: '30001', nickname: 'Alice', content: 'Tagged post' })
    const photoMedia = [...pbVarint(1, 0), ...pbBytes(2, [...pbString(3, 'p-lloc-1'), ...pbBytes(5, [...pbString(1, 'https://example.com/photo.jpg'), ...pbVarint(2, 640), ...pbVarint(3, 480)])])]
    const videoMedia = [...pbVarint(1, 1), ...pbBytes(3, [...pbString(2, 'https://example.com/vid.mp4'), ...pbVarint(6, 15)])]
    const commentBytes = [
      ...pbString(1, 'mc-1'),
      ...pbBytes(2, [...pbString(2, 'Alice'), ...pbString(13, '30001')]),
      ...pbBytes(3, pbString(2, 'great photo')),
      ...pbVarint(4, 1730000700),
    ]

    const sendPB = vi.fn(async (cmd: string) => {
      const ok = (body: number[]) => ({ cmd, pb: Buffer.from(buildEnvelope(body)).toString('hex') })
      switch (cmd) {
        case QZONE_V4_CMDS.GetTagFeedList:
          return ok([...pbString(2, 'tag-next'), ...pbBytes(3, rawFeed), ...pbVarint(4, 0)])
        case QZONE_V4_CMDS.GetFriendFeedPageHead:
          return ok([
            ...pbBytes(2, [...pbVarint(1, 500), ...pbVarint(2, 12), ...pbBytes(3, [...pbString(2, 'VisitorA'), ...pbString(13, '60001')])]),
            ...pbString(5, 'head-cur'),
          ])
        case QZONE_V4_CMDS.GetMemoryMoments:
          return ok([...pbBytes(2, pbBytes(1, rawFeed)), ...pbString(3, 'mem-next'), ...pbVarint(4, 1)])
        case QZONE_V4_CMDS.GetPhotoTab:
          return ok([...pbBytes(1, photoMedia), ...pbString(2, 'pt-next'), ...pbVarint(3, 1), ...pbVarint(5, 88), ...pbVarint(6, 3)])
        case QZONE_V4_CMDS.GetVideoTab:
          return ok([...pbVarint(1, 4), ...pbBytes(2, videoMedia), ...pbVarint(3, 0), ...pbString(4, '')])
        case QZONE_V4_CMDS.GetUserDiskQuota:
          return ok([...pbVarint(1, 102400), ...pbVarint(2, 1), ...pbString(3, '100MB / 100GB'), ...pbVarint(6, 1)])
        case QZONE_V4_CMDS.GetAlbumMediaComments:
          return ok([...pbBytes(1, [...pbVarint(1, 2), ...pbBytes(2, commentBytes)]), ...pbVarint(2, 0), ...pbString(3, '')])
        default:
          return ok([])
      }
    })

    ctx.provide('qqProtocol', { selfInfo: { uin: '10001', uid: 'u_1', nick: 'Me', online: true }, sendPB })
    ctx.provide('ntUserApi', {
      getPSkey: vi.fn(async () => new Map([['qzone.qq.com', 'pskey_1']])),
      getClientKey: vi.fn(),
    })
    await ctx.plugin(NTWebApi)

    const unionIdBase64 = Buffer.from('union-ext').toString('base64')
    expect(await ctx.ntWebApi.setQzoneSpaceRightList({ listType: 'whitelist', op: 'add', uins: [20001] })).toMatchObject({ ok: true })
    expect(await ctx.ntWebApi.setQzoneUncare({ uins: [20001] })).toMatchObject({ ok: true })
    expect(await ctx.ntWebApi.hideQzoneFeed({ unionIdBase64 })).toMatchObject({ ok: true })
    expect(await ctx.ntWebApi.blockQzoneUser({ targetUin: 20001, unionIdBase64 })).toMatchObject({ ok: true })
    expect(await ctx.ntWebApi.followQzoneFamous({ uin: 20001, follow: true })).toMatchObject({ ok: true })
    expect(await ctx.ntWebApi.followQzoneFamous({ uin: 20001, follow: false })).toMatchObject({ ok: true })
    expect(await ctx.ntWebApi.favQzoneFeed({ unionIdBase64 })).toMatchObject({ ok: true })
    expect(await ctx.ntWebApi.applyQzoneVisit({ uin: 20001, reason: 'hello' })).toMatchObject({ ok: true })
    expect(await ctx.ntWebApi.deleteQzoneVisit({ uin: 20001, visitTime: 1730000000 })).toMatchObject({ ok: true })
    expect(await ctx.ntWebApi.validateQzoneQA({ uin: 20001, question: 'q', answer: 'a' })).toMatchObject({ ok: true })
    expect(await ctx.ntWebApi.openQzone()).toMatchObject({ ok: true })

    const tagFeeds = await ctx.ntWebApi.getQzoneTagFeeds({ tagId: 't1' })
    expect(tagFeeds.feeds[0].feedId).toBe('tag-f1')
    expect(tagFeeds.hasMore).toBe(true)

    const pageHead = await ctx.ntWebApi.getQzoneFriendFeedPageHead()
    expect(pageHead).toMatchObject({ visitorCount: 500, todayVisitorCount: 12 })
    expect(pageHead.todayVisitors[0].uin).toBe('60001')

    const memories = await ctx.ntWebApi.getQzoneMemoryMoments()
    expect(memories.feeds[0].feedId).toBe('tag-f1')

    expect(await ctx.ntWebApi.setQzoneAlbumTop({ albumId: 'alb-1' })).toMatchObject({ ok: true })
    expect(await ctx.ntWebApi.moveQzoneAlbumMedia({ srcAlbumId: 'alb-1', dstAlbumId: 'alb-2', picIds: ['p1'] })).toMatchObject({ ok: true })
    expect(await ctx.ntWebApi.cloneQzoneAlbumMedia({ srcAlbumId: 'alb-1', dstAlbumId: 'alb-2', mediaIds: ['p1'] })).toMatchObject({ ok: true })
    expect(await ctx.ntWebApi.editQzoneAlbumMedia({ albumId: 'alb-1', items: [{ lloc: 'p1', desc: 'edited' }] })).toMatchObject({ ok: true })
    expect(await ctx.ntWebApi.forwardQzoneAlbum({ albumId: 'alb-1', reason: 'check it out' })).toMatchObject({ ok: true })
    expect(await ctx.ntWebApi.verifyQzoneAlbumQuestion({ albumId: 'alb-1', ownerUin: 20001, question: 'q', answer: 'a' })).toMatchObject({ ok: true })

    const photoTab = await ctx.ntWebApi.getQzonePhotoTab()
    expect(photoTab).toMatchObject({ photoCount: 88, videoCount: 3, hasMore: true })
    expect(photoTab.photos[0].lloc).toBe('p-lloc-1')

    const videoTab = await ctx.ntWebApi.getQzoneVideoTab()
    expect(videoTab).toMatchObject({ videoCount: 4, hasMore: false })
    expect(videoTab.videos[0].videoUrl).toBe('https://example.com/vid.mp4')

    const quota = await ctx.ntWebApi.getQzoneDiskQuota()
    expect(quota).toMatchObject({ diskUsed: 102400, usedStatus: 1, topBarText: '100MB / 100GB', recycleHasData: true })

    const mediaCmts = await ctx.ntWebApi.getQzoneAlbumMediaComments({ albumId: 'alb-1', mediaId: 'p-lloc-1' })
    expect(mediaCmts.comments[0]).toMatchObject({ id: 'mc-1', content: 'great photo' })
    expect(await ctx.ntWebApi.likeQzoneAlbumMedia({ albumId: 'alb-1', mediaId: 'p-lloc-1', like: true })).toMatchObject({ ok: true })
    expect(await ctx.ntWebApi.likeQzoneAlbumMedia({ albumId: 'alb-1', mediaId: 'p-lloc-1', like: false })).toMatchObject({ ok: true })
    expect(await ctx.ntWebApi.commentQzoneAlbumMedia({ albumId: 'alb-1', mediaId: 'p-lloc-1', content: 'nice' })).toMatchObject({ ok: true })
    expect(await ctx.ntWebApi.commentQzoneAlbumMedia({ albumId: 'alb-1', mediaId: 'p-lloc-1', content: 'reply', replyCommentId: 'mc-1', replyTargetUin: 30001 })).toMatchObject({ ok: true })
    expect(await ctx.ntWebApi.deleteQzoneAlbumMediaComment({ albumId: 'alb-1', mediaId: 'p-lloc-1', commentId: 'mc-1', replyId: 'r-1' })).toMatchObject({ ok: true })
    expect(await ctx.ntWebApi.deleteQzoneAlbumMediaComment({ albumId: 'alb-1', mediaId: 'p-lloc-1', commentId: 'mc-1' })).toMatchObject({ ok: true })

    vi.spyOn(ctx.ntWebApi, 'getCookies').mockResolvedValue({ skey: '@skey123', p_skey: 'pskey_1' })
    // Guestbook & Visitors (Web CGI)
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.includes('get_msgb')) {
        return new Response('_Callback({"code":0,"data":{"total":1,"commentList":[{"id":"101","uin":20001,"nickname":"Bob","ubbContent":"Hi guestbook","pubtime":"2026-01-01 12:00:00","secret":0,"replyList":[{"uin":10001,"nick":"Me","content":"Welcome","time":1767268900}]}]}});', { status: 200 })
      }
      if (url.includes('add_msgb')) {
        return new Response('<script>frameElement.callback({"code":0,"data":{"id":102}});</script>', { status: 200 })
      }
      if (url.includes('add_reply') || url.includes('del_msgb')) {
        return new Response('<script>frameElement.callback({"code":0});</script>', { status: 200 })
      }
      if (url.includes('cgi_get_visitor_more')) {
        return new Response('_Callback({"code":0,"data":{"todaycount":3,"totalcount":120,"items":[{"uin":20001,"name":"Bob","img":"https://q.example/bob.jpg","time":1767269000,"yellow":1}]}});', { status: 200 })
      }
      throw new Error('unexpected url: ' + url)
    }))

    const gb = await ctx.ntWebApi.getQzoneGuestbook()
    expect(gb).toMatchObject({ uin: '10001', total: 1, hasMore: false })
    expect(gb.items[0]).toMatchObject({ id: '101', uin: '20001', content: 'Hi guestbook' })
    expect(gb.items[0].replies[0]).toMatchObject({ uin: '10001', content: 'Welcome' })
    expect(await ctx.ntWebApi.postQzoneGuestbook({ content: 'New note' })).toMatchObject({ ok: true, id: '102' })
    expect(await ctx.ntWebApi.replyQzoneGuestbook({ msgId: '102', content: 'Reply' })).toMatchObject({ ok: true })
    expect(await ctx.ntWebApi.deleteQzoneGuestbook({ msgId: '102' })).toMatchObject({ ok: true })

    const visitors = await ctx.ntWebApi.getQzoneVisitors()
    expect(visitors).toMatchObject({ uin: '10001', todayCount: 3, totalCount: 120 })
    expect(visitors.visitors[0]).toMatchObject({ uin: '20001', nickname: 'Bob', isYellowVip: true })

    await ctx.fiber.dispose()
  })
})

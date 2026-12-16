import { internalOf, type Bot } from '@luckylillia-dev/plugin-sdk'
import type { RawMessage } from '../../src/api'
import type {} from '../../src/account'

// Compile-only consumer: no casts or untyped parameter bags are needed for native account operations.
export async function nativeConsumer(bot: Bot) {
  const account = internalOf(bot, 'ntqq')
  if (!account) return
  // @ts-expect-error Native groups live directly on internal, without a second platform namespace.
  account.ntqq
  const result = await account.messages.getForwardedMsgs('resource-id')
  const messages: RawMessage[] = result.msgList
  const qzoneFeeds = await account.web.getQzoneRecomFeeds({ filterAds: true })
  if (qzoneFeeds.feeds[0]) {
    const unionIdBase64 = qzoneFeeds.feeds[0].unionIdBase64
    await account.web.getQzoneFeedDetail({ unionIdBase64 })
    await account.web.getQzoneFeedComments({ unionIdBase64 })
    await account.web.getQzoneCommentReplies({ unionIdBase64, commentId: 'c1' })
    await account.web.likeQzoneFeed({ unionIdBase64, likeKey: qzoneFeeds.feeds[0].likeKey, like: true })
    await account.web.getQzoneLikeList({ uin: qzoneFeeds.feeds[0].uin, feedId: qzoneFeeds.feeds[0].feedId })
    const cmt = await account.web.commentQzoneFeed({ unionIdBase64, content: 'hi', images: [Buffer.from('img')] })
    if (cmt.commentId) {
      await account.web.deleteQzoneComment({ unionIdBase64, commentId: cmt.commentId })
    }
    await account.web.setQzoneFeedTop({ unionIdBase64, top: true })
    await account.web.setQzoneFeedPrivate({ unionIdBase64 })
    await account.web.setQzoneFeedRight({ unionIdBase64, visibility: 'friends' })
  }
  await account.web.getQzoneFriendFeeds({ isRefresh: true })
  await account.web.getQzoneUserFeeds({ count: 10 })
  await account.web.getQzoneMainPageFeeds({ uin: '10001' })
  await account.web.getQzoneMainPageHead({ uin: '10001' })
  await account.web.setQzoneSpecialCare({ uins: ['10001'], enable: true })
  const spaceRight = await account.web.getQzoneSpaceRight()
  if (spaceRight.visibility !== 'public') {
    await account.web.setQzoneSpaceRight({ visibility: 'public' })
  }
  await account.web.setQzoneSpaceRightList({ listType: 'whitelist', op: 'add', uins: ['10001'] })
  await account.web.setQzoneUncare({ uins: ['10001'] })
  await account.web.followQzoneFamous({ uin: '10001', follow: true })
  await account.web.applyQzoneVisit({ uin: '10001', reason: 'hi' })
  await account.web.deleteQzoneVisit({ uin: '10001' })
  await account.web.validateQzoneQA({ uin: '10001', question: 'q', answer: 'a' })
  await account.web.openQzone()
  await account.web.getQzoneTagFeeds({ tagId: 'tag1' })
  await account.web.getQzoneFriendFeedPageHead()
  await account.web.getQzoneMemoryMoments()
  await account.web.setQzoneAlbumTop({ albumId: 'a1' })
  await account.web.moveQzoneAlbumMedia({ srcAlbumId: 'a1', dstAlbumId: 'a2', picIds: ['p1'] })
  await account.web.cloneQzoneAlbumMedia({ srcAlbumId: 'a1', dstAlbumId: 'a2', mediaIds: ['p1'] })
  await account.web.editQzoneAlbumMedia({ albumId: 'a1', items: [{ lloc: 'p1', desc: 'd' }] })
  await account.web.forwardQzoneAlbum({ albumId: 'a1', reason: 'r' })
  await account.web.verifyQzoneAlbumQuestion({ albumId: 'a1', ownerUin: '10001', question: 'q', answer: 'a' })
  await account.web.getQzonePhotoTab()
  await account.web.getQzoneVideoTab()
  await account.web.getQzoneDiskQuota()
  await account.web.getQzoneAlbumMediaComments({ albumId: 'a1', mediaId: 'p1' })
  await account.web.likeQzoneAlbumMedia({ albumId: 'a1', mediaId: 'p1', like: true })
  await account.web.commentQzoneAlbumMedia({ albumId: 'a1', mediaId: 'p1', content: 'nice' })
  await account.web.deleteQzoneAlbumMediaComment({ albumId: 'a1', mediaId: 'p1', commentId: 'c1' })
  await account.web.getQzoneGuestbook()
  await account.web.postQzoneGuestbook({ content: 'hello' })
  await account.web.replyQzoneGuestbook({ msgId: '1', content: 'thanks' })
  await account.web.deleteQzoneGuestbook({ msgId: '1' })
  await account.web.getQzoneVisitors()
  const albums = await account.web.getQzoneAlbumList()
  if (albums.albums[0]) {
    await account.web.getQzoneAlbumMediaList({ albumId: albums.albums[0].albumId })
    await account.web.editQzoneAlbum({ albumId: albums.albums[0].albumId, name: 'Updated' })
    await account.web.deleteQzoneAlbumMedia({ albumId: albums.albums[0].albumId, picIds: ['p1'] })
    await account.web.deleteQzoneAlbum({ albumId: albums.albums[0].albumId })
  }
  await account.web.createQzoneAlbum({ name: 'New Album' })
  const published = await account.web.publishQzoneMood({ content: 'test', visibility: 'private' })
  if (published.unionIdBase64) {
    await account.web.forwardQzoneFeed({ unionIdBase64: published.unionIdBase64, content: 'fwd' })
    await account.web.deleteQzoneMood({ unionIdBase64: published.unionIdBase64 })
  }
  await account.groups.muteGroupMember(123, [{ uid: 'u_member', duration: 60 }])
  // @ts-expect-error Native group codes are numbers, not OneBot's string-or-number parameters.
  await account.groups.muteGroupMember('123', [{ uid: 'u_member', duration: 60 }])
  // @ts-expect-error Missing duration must be caught in the editor.
  await account.groups.muteGroupMember(123, [{ uid: 'u_member' }])
  // @ts-expect-error Native results are RawMessage objects, not OneBot response wrappers.
  result.messages
  // @ts-expect-error Service lifecycle methods are not part of the public account API.
  account.messages.dispose()
  // @ts-expect-error Misspelled native methods must not silently become any.
  account.groups.getGruop(123)
  return messages
}

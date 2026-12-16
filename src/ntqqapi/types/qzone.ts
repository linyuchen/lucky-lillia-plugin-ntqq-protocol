export interface QzoneMediaItem {
  type: 'image' | 'video'
  thumbUrl: string
  originUrl: string
  width: number
  height: number
  lloc?: string
  videoUrl?: string
  duration?: number
}

export interface QzoneReplyItem {
  id: string
  uin: string
  nickname: string
  avatarUrl: string
  targetUin?: string
  targetNickname?: string
  content: string
  createdAt: number
  likeCount: number
  isLiked: boolean
}

export interface QzoneCommentItem {
  id: string
  uin: string
  nickname: string
  avatarUrl: string
  content: string
  createdAt: number
  likeCount: number
  isLiked: boolean
  images: string[]
  replies: QzoneReplyItem[]
}

export interface QzoneLikeUser {
  uin: string
  nickname: string
  avatarUrl: string
  gender?: string
  constellation?: string
  address?: string
}

export interface QzoneFeedOrigin {
  feedId: string
  uin: string
  nickname: string
  content: string
  media: QzoneMediaItem[]
}

export interface QzoneFeedItem {
  feedId: string
  appid: number
  uin: string
  nickname: string
  avatarUrl: string
  createdAt: number
  feedUrl: string
  deviceName: string
  content: string
  media: QzoneMediaItem[]
  viewCount: number
  likeCount: number
  isLiked: boolean
  likeKey: string
  likeUsers: QzoneLikeUser[]
  commentCount: number
  shareCount: number
  badgeText: string
  badgeKind: 'recom' | 'contrib' | 'none'
  category: string
  comments: QzoneCommentItem[]
  forwarded?: QzoneFeedOrigin
  unionIdBase64: string
  recomInfoBase64: string
}

/** Identifies a QZone feed for tRPC operations; `unionIdBase64` is preferred when available. */
export interface QzoneFeedTarget {
  unionIdBase64?: string
  feedId?: string
  uin?: string | number
  recomInfoBase64?: string
}

export type QzoneMoodVisibility = 'public' | 'friends' | 'private'

export interface QzoneRecomFeedsOptions {
  attachInfo?: string
  refreshId?: string
  filterAds?: boolean
}

export interface QzoneRecomFeedsResult {
  title: string
  subtitle: string
  guideText: string
  footerText: string
  feeds: QzoneFeedItem[]
  attachInfo: string
  refreshId: string
  hasMore: boolean
}

export interface QzoneFriendFeedsOptions {
  attachInfo?: string
  /** Whether this is a refresh request (defaults to true when `attachInfo` is empty). */
  isRefresh?: boolean
  lastUnionIdBase64?: string
  filterAds?: boolean
}

export interface QzoneFriendFeedsResult {
  title: string
  subtitle: string
  footerText: string
  feeds: QzoneFeedItem[]
  attachInfo: string
  hasMore: boolean
}

export interface QzoneUserFeedsOptions {
  /** Target QQ number; defaults to the logged-in account. */
  uin?: string | number
  attachInfo?: string
  count?: number
  filterAds?: boolean
}

export interface QzoneUserFeedsResult {
  uin: string
  total: number
  feeds: QzoneFeedItem[]
  attachInfo: string
  hasMore: boolean
}

export interface QzoneMainPageFeedsOptions {
  /** Target QQ number; defaults to the logged-in account. */
  uin?: string | number
  attachInfo?: string
  beginTime?: number
  filterAds?: boolean
}

export interface QzoneMainPageFeedsResult {
  uin: string
  feeds: QzoneFeedItem[]
  attachInfo: string
  hasMore: boolean
}

export interface QzoneMainPageHeadOptions {
  /** Target QQ number; defaults to the logged-in account. */
  uin?: string | number
  uid?: string
}

export interface QzoneMainPageHeadResult {
  uin: string
  nickname: string
  signature: string
  avatarUrl: string
  counts: {
    feeds: number
    photos: number
    messages: number
    visitors: number
    todayVisitors: number
  }
  isSpecialCare: boolean
}

export interface QzoneFeedDetailOptions extends QzoneFeedTarget {
  attachInfo?: string
}

export interface QzoneFeedDetailResult {
  feed: QzoneFeedItem | null
  attachInfo: string
  hasMore: boolean
}

export interface QzoneFeedCommentsOptions extends QzoneFeedTarget {
  attachInfo?: string
}

export interface QzoneFeedCommentsResult {
  total: number
  comments: QzoneCommentItem[]
  attachInfo: string
  hasMore: boolean
}

export interface QzoneCommentRepliesOptions extends QzoneFeedTarget {
  commentId: string
  commentAttachInfo?: string
  replyAttachInfo?: string
  pageSize?: number
}

export interface QzoneCommentRepliesResult {
  total: number
  replies: QzoneReplyItem[]
  attachInfo: string
  hasMore: boolean
}

export interface QzoneLikeFeedOptions extends QzoneFeedTarget {
  like: boolean
  /** Like key from `feed.likeKey` or `feed.feedUrl`; derived automatically if omitted. */
  likeKey?: string
  /** 1 = feed (default), 2 = comment, 3 = reply */
  likeType?: number
}

export interface QzoneLikeFeedResult {
  ok: boolean
  isLiked: boolean
  likeCount: number
  likeKey: string
  code: number
  message?: string
}

export interface QzoneLikeListOptions {
  uin: string | number
  feedId: string
  feedUrl?: string
  beginUin?: string | number
  count?: number
}

export interface QzoneLikeListResult {
  total: number
  isLiked: boolean
  likes: QzoneLikeUser[]
}

export interface QzoneCommentFeedOptions extends QzoneFeedTarget {
  /** Feed owner QQ number (alias for `uin`). */
  hostUin?: string | number
  /** Comment text (optional for top-level comments when `images` is provided). */
  content?: string
  /** Optional images for top-level comments (not supported on replies). */
  images?: Array<string | Buffer | Uint8Array | QzoneUploadImageOptions | QzoneUploadedImage>
  isPrivate?: boolean
  replyCommentId?: string
  replyTargetUin?: string | number
}

export interface QzoneCommentFeedResult {
  ok: boolean
  commentId?: string
  code: number
  message?: string
}

export interface QzoneDeleteCommentOptions extends QzoneFeedTarget {
  hostUin?: string | number
  commentId: string
  commentUin?: string | number
  replyId?: string
  replyUin?: string | number
}

export interface QzoneDeleteCommentResult {
  ok: boolean
  code: number
  message?: string
}

export interface QzoneUploadImageOptions {
  /** Local file path on disk. */
  filePath?: string
  /** Raw image bytes. */
  data?: Buffer | Uint8Array
  /** Base64-encoded image string (with or without `data:...;base64,` prefix). */
  base64?: string
}

export interface QzoneUploadedImage {
  url: string
  albumId: string
  lloc: string
  sloc: string
  type: number
  width: number
  height: number
  picBo: string
  richval: string
}

export interface QzonePublishMoodOptions {
  content: string
  /** Local file paths, raw buffers, upload inputs, or already-uploaded image descriptors. */
  images?: (string | Buffer | Uint8Array | QzoneUploadImageOptions | QzoneUploadedImage)[]
  /** Visibility: 'public' (default), 'friends', or 'private' (self only). */
  visibility?: QzoneMoodVisibility
  /** Optional allow/deny UIN list when setting custom rights. */
  rightUins?: (string | number)[]
  /** Optional custom device tail label. */
  deviceName?: string
}

export interface QzonePublishMoodResult {
  ok: boolean
  feedId?: string
  unionIdBase64?: string
  feedUrl?: string
  createdAt?: number
  feed?: QzoneFeedItem | null
  code: number
  message?: string
}

export interface QzoneDeleteMoodOptions extends QzoneFeedTarget {
  /** Alias for `feedId`. */
  tid?: string
}

export interface QzoneDeleteMoodResult {
  ok: boolean
  code: number
  message?: string
}

export interface QzoneForwardFeedOptions extends QzoneFeedTarget {
  /** Alias for `feedId`. */
  tid?: string
  content?: string
  isSync?: boolean
  forwardType?: number
}

export interface QzoneForwardFeedResult {
  ok: boolean
  feedId?: string
  unionIdBase64?: string
  code: number
  message?: string
}

export interface QzoneSetFeedTopOptions extends QzoneFeedTarget {
  top: boolean
}

export interface QzoneSetFeedRightOptions extends QzoneFeedTarget {
  visibility: QzoneMoodVisibility
  uins?: (string | number)[]
}

export interface QzoneOpResult {
  ok: boolean
  code: number
  message?: string
}

export interface QzoneSpecialCareOptions {
  uins: (string | number)[]
  enable: boolean
}

export type QzoneSpaceVisibility =
  | 'public'
  | 'friends'
  | 'whitelist'
  | 'blacklist'
  | 'private'
  | 'question'
  | 'unknown'

export interface QzoneSpaceRightOptions {
  /** Target QQ number (defaults to current logged-in account). */
  uin?: string | number
}

export interface QzoneSpaceRightResult {
  uin: string
  /** Raw QzoneRightFlagEnum values (1=public, 2=friends, 3=whitelist, 4=blacklist, 5=private, 6=question). */
  flags: number[]
  visibility: QzoneSpaceVisibility
  whiteUins: string[]
  blackUins: string[]
}

export interface QzoneSetSpaceRightOptions {
  visibility: Exclude<QzoneSpaceVisibility, 'unknown'>
}

export interface QzoneAlbumInfo {
  albumId: string
  ownerUin: string
  name: string
  desc: string
  createTime: number
  modifyTime: number
  lastUploadTime: number
  mediaCount: number
  coverUrl: string
  creatorUin: string
  creatorNickname: string
}

export interface QzoneAlbumListOptions {
  /** Target QQ number; defaults to the logged-in account. */
  uin?: string | number
  count?: number
  attachInfo?: string
  scene?: number
}

export interface QzoneAlbumListResult {
  uin: string
  albums: QzoneAlbumInfo[]
  attachInfo: string
  hasMore: boolean
}

export interface QzoneAlbumMediaListOptions {
  /** Target QQ number; defaults to the logged-in account. */
  uin?: string | number
  albumId: string
  attachInfo?: string
  sortType?: number
}

export interface QzoneAlbumMediaListResult {
  album: QzoneAlbumInfo | null
  media: QzoneMediaItem[]
  attachInfo: string
  hasMore: boolean
}

export interface QzoneCreateAlbumOptions {
  name: string
  desc?: string
  visibility?: QzoneMoodVisibility
  rightUins?: (string | number)[]
}

export interface QzoneCreateAlbumResult {
  ok: boolean
  album: QzoneAlbumInfo | null
  code: number
  message?: string
}

export interface QzoneEditAlbumOptions {
  albumId: string
  name?: string
  desc?: string
  visibility?: QzoneMoodVisibility
  rightUins?: (string | number)[]
}

export interface QzoneDeleteAlbumOptions {
  albumId: string
  recycleNotVisible?: boolean
}

export interface QzoneDeleteAlbumMediaOptions {
  albumId: string
  picIds?: string[]
  videoIds?: string[]
  recycleNotVisible?: boolean
}

// ─── Extended Space Right & Relationship ───

export interface QzoneSetSpaceRightListOptions {
  /** 'whitelist' (1) or 'blacklist' (2). */
  listType: 'whitelist' | 'blacklist'
  /** 'add' (1) or 'remove' (2). */
  op: 'add' | 'remove'
  uins: (string | number)[]
  /** Right mix type; defaults to 1 (SPACE). */
  mixType?: number
}

export interface QzoneUncareOptions {
  uins: (string | number)[]
}

export interface QzoneBlockUserOptions extends QzoneFeedTarget {
  /** Target QQ number to block. */
  targetUin: string | number
}

export interface QzoneFollowFamousOptions {
  uin: string | number
  follow: boolean
}

export interface QzoneApplyVisitOptions {
  /** Target space owner QQ number. */
  uin: string | number
  /** Optional apply message. */
  reason?: string
}

export interface QzoneDeleteVisitOptions {
  /** Target space owner QQ number. */
  uin: string | number
  /** Visit timestamp in seconds (optional). */
  visitTime?: number
  /** Visit type (optional, default 0). */
  visitType?: number
}

export interface QzoneValidateQAOptions {
  /** Target space owner QQ number. */
  uin: string | number
  question: string
  answer: string
}

export interface QzoneFavFeedOptions extends QzoneFeedTarget {
  /** Optional category / note. */
  category?: string
}

// ─── Extended Feed Readers & Memory ───

export interface QzoneTagFeedsOptions {
  tagId: string
  attachInfo?: string
  filterAds?: boolean
}

export interface QzoneTagFeedsResult {
  tagId: string
  feeds: QzoneFeedItem[]
  attachInfo: string
  hasMore: boolean
}

export interface QzoneFriendFeedPageHeadResult {
  visitorCount: number
  todayVisitorCount: number
  todayVisitors: QzoneLikeUser[]
  attachInfo: string
}

export interface QzoneMemoryMomentsOptions {
  attachInfo?: string
  /** Optional date string or filter. */
  date?: string
}

export interface QzoneMemoryMomentsResult {
  feeds: QzoneFeedItem[]
  attachInfo: string
  hasMore: boolean
}

// ─── Extended Personal Album & Media Interactions ───

export interface QzoneSetAlbumTopOptions {
  albumId: string
}

export interface QzoneMoveAlbumMediaOptions {
  srcAlbumId: string
  dstAlbumId: string
  picIds: string[]
}

export interface QzoneCloneAlbumMediaOptions {
  srcAlbumId: string
  dstAlbumId: string
  mediaIds: string[]
  /** Owner QQ number of source album (defaults to current account). */
  ownerUin?: string | number
}

export interface QzoneEditAlbumMediaItem {
  lloc: string
  name?: string
  desc?: string
  shootTime?: number
}

export interface QzoneEditAlbumMediaOptions {
  albumId: string
  items: QzoneEditAlbumMediaItem[]
  /** Operation enum list (defaults to [2] = edit desc). */
  operations?: number[]
}

export interface QzoneForwardAlbumOptions {
  albumId: string
  ownerUin?: string | number
  coverUrl?: string
  reason?: string
}

export interface QzoneVerifyAlbumQuestionOptions {
  albumId: string
  ownerUin: string | number
  question: string
  answer: string
}

export interface QzonePhotoTabOptions {
  uin?: string | number
  attachInfo?: string
}

export interface QzonePhotoTabResult {
  uin: string
  photos: QzoneMediaItem[]
  photoCount: number
  videoCount: number
  attachInfo: string
  hasMore: boolean
}

export interface QzoneVideoTabOptions {
  uin?: string | number
  attachInfo?: string
}

export interface QzoneVideoTabResult {
  uin: string
  videos: QzoneMediaItem[]
  videoCount: number
  attachInfo: string
  hasMore: boolean
}

export interface QzoneDiskQuotaResult {
  diskUsed: number
  usedStatus: number
  topBarText: string
  recycleHasData: boolean
}

export interface QzoneAlbumMediaTarget {
  albumId: string
  /** Photo lloc or media ID. */
  mediaId: string
  /** Album owner QQ number (defaults to logged-in account). */
  ownerUin?: string | number
  batchId?: number
}

export interface QzoneAlbumMediaCommentsOptions extends QzoneAlbumMediaTarget {
  attachInfo?: string
}

export interface QzoneLikeAlbumMediaOptions extends QzoneAlbumMediaTarget {
  like: boolean
  likeKey?: string
}

export interface QzoneCommentAlbumMediaOptions extends QzoneAlbumMediaTarget {
  content: string
  replyCommentId?: string
  replyTargetUin?: string | number
}

export interface QzoneDeleteAlbumMediaCommentOptions extends QzoneAlbumMediaTarget {
  commentId: string
  replyId?: string
}

// ─── Guestbook & Visitors (QZone Web CGI) ───

export interface QzoneGuestbookReply {
  uin: string
  nickname: string
  content: string
  createdAt: number
}

export interface QzoneGuestbookItem {
  id: string
  uin: string
  nickname: string
  avatarUrl: string
  content: string
  createdAt: number
  isPrivate: boolean
  replies: QzoneGuestbookReply[]
}

export interface QzoneGuestbookListOptions {
  uin?: string | number
  start?: number
  num?: number
}

export interface QzoneGuestbookListResult {
  uin: string
  total: number
  items: QzoneGuestbookItem[]
  hasMore: boolean
}

export interface QzonePostGuestbookOptions {
  uin?: string | number
  content: string
  isPrivate?: boolean
}

export interface QzonePostGuestbookResult {
  ok: boolean
  id?: string
  code: number
  message?: string
}

export interface QzoneReplyGuestbookOptions {
  uin?: string | number
  msgId: string
  content: string
}

export interface QzoneDeleteGuestbookOptions {
  uin?: string | number
  msgId: string
  /** Author QQ number of the guestbook entry (defaults to target uin). */
  authorUin?: string | number
}

export interface QzoneVisitorItem {
  uin: string
  nickname: string
  avatarUrl: string
  visitedAt: number
  source?: string
  isYellowVip?: boolean
}

export interface QzoneVisitorsOptions {
  uin?: string | number
  /** 'incoming' (who visited me, default) or 'outgoing' (whom I visited). */
  direction?: 'incoming' | 'outgoing'
  page?: number
}

export interface QzoneVisitorsResult {
  uin: string
  todayCount: number
  totalCount: number
  visitors: QzoneVisitorItem[]
}

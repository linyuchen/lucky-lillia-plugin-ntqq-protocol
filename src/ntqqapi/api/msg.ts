import { ChatType, ElementType, GroupMemberRole, GroupMsgMask, MessageElement, Peer, RawMessage, SendMessageElement } from '../types'
import { Context, Service } from 'cordis'
import { Msg } from '../proto'
import { convertToRawMessage } from '../dispatcher'
import { createReadStream, promises as fsp } from 'node:fs'
import { createHash, randomBytes } from 'node:crypto'
import { getMd5BufferFromFile } from '../../support/utils/file'
import { filterNullable, uint32ToIPV4Addr } from '../../support/utils'
import { isDebugEnabled } from '../../support/logger'
import { parseUnsignedMusicCard, type ParsedMusicShare } from '../../support/utils/musicCard'
import { buildLinkCard, LINK_SHARE_CLIENT, parseUnsignedLinkCard, type ParsedLinkShare } from '../../support/utils/linkCard'
import { parseUnsignedMiniAppCard, type ParsedMiniAppShare } from '../../support/utils/miniAppCard'
import { hasCardToken } from '../../support/utils/sign'
import { HighwayHttpSession } from '../helper/highway'
import { MessageBuilding } from '../helper/messageBuilding'
import { parseElements } from '../helper/messageParsing'
import { decodeForwardReference, encodeForwardReference } from '../helper/forwardReference'
import { InferProtoModel, InferProtoModelInput } from '@saltify/typeproto'

declare module 'cordis' {
  interface Context {
    ntMsgApi: NTMsgApi
  }
}

export class NTMsgApi extends Service {
  static inject = ['ntUserApi', 'qqProtocol', 'store', 'ntFileApi']

  private readonly signedCardCache = new Map<string, { ark: string; expiresAt: number }>()
  private signCardQueue: Promise<unknown> = Promise.resolve()

  constructor(protected ctx: Context) {
    super(ctx, 'ntMsgApi')
  }

  async setGroupMsgReaction(groupCode: number, msgSeq: number, emojiId: string, setEmoji: boolean, emojiType?: number) {
    return await this.ctx.qqProtocol.setGroupReaction(groupCode, msgSeq, emojiId, setEmoji, emojiType)
  }

  async getMsgReactionList(peer: Peer, msgSeq: number, emojiId: string, count: number, cookie: string) {
    return await this.ctx.qqProtocol.fetchMsgEmojiLikes(+peer.peerUid, msgSeq, emojiId, count, cookie)
  }

  async recallMsg(peer: Peer, msgSeq: number, clientSeq?: number, msgRandom?: number, msgTime?: number) {
    if (peer.chatType === ChatType.Group) {
      await this.ctx.qqProtocol.recallGroupMessage(+peer.peerUid, msgSeq)
    } else {
      // clientSequence 是发送时自己生成的临时号, c2cMsgSeq 来自 PbSendMsgResp (调用方经 msgSeq 传入);
      // 两个都得是发送时的真值, server 才找得到要撤回的消息
      await this.ctx.qqProtocol.recallC2CMessage(
        peer.peerUid,
        clientSeq!,
        msgRandom!,
        msgTime!,
        msgSeq!,
      )
    }
  }

  /** 按 (peerUid, msgRandom) 匹配: random 是两端唯一可靠对得上的字段, msgSeq 偶尔会差几个 */
  private waitForSelfEcho(peer: Peer, random: number, timeoutMs: number): Promise<RawMessage> {
    return new Promise((resolve, reject) => {
      const dispose = this.ctx.on('nt/message-sent', (data) => {
        const msg = data.message
        // 调用方可能传 number 群号, 回声里是 string
        if (String(msg.peerUid) !== String(peer.peerUid)) return
        if (+msg.msgRandom !== random) return
        clearTimeout(timer)
        dispose()
        resolve(msg)
      })
      const timer = setTimeout(() => {
        dispose()
        reject(new Error('waitForSelfEcho timeout'))
      }, timeoutMs)
    })
  }

  async sendMsg(peer: Peer, msgElements: SendMessageElement[], groupMsgMask?: GroupMsgMask): Promise<RawMessage> {
    let chatType = peer.chatType
    let groupCode
    if (peer.chatType === ChatType.Group) {
      groupCode = +peer.peerUid
    } else if (peer.chatType === ChatType.TempC2CFromGroup) {
      const tempChatInfo = await this.ctx.store.getTempChatInfo(peer.peerUid)
      if (tempChatInfo) {
        groupCode = tempChatInfo.groupCode
      } else {
        chatType = ChatType.C2C
      }
    }

    const building = new MessageBuilding(this.ctx, msgElements, chatType, peer.peerUid)
    const tBuild0 = Date.now()
    const { elems, content } = await building.build()
    const tBuildDone = Date.now()

    // 群: server 会把消息回声 (OlPush 82) 给发送方, 先挂 listener 等回声拿真实的 groupMsgSeq + msgUid, 收发两端算出的
    // shortId 才一致。C2C 没有回声, 但 msgUid = (0x01000000 << 32) | random, 本地直接算
    const random = randomBytes(4).readUInt32BE(0)
    const isGroup = chatType === ChatType.Group
    const echoP = isGroup && groupMsgMask !== GroupMsgMask.NotAllow ? this.waitForSelfEcho(peer, random, 10000) : null
    // 发送失败会在 await echoP 之前 throw, 不挂 catch 的话 timer 之后的 reject 就成了 unhandledRejection
    echoP?.catch(() => { })

    const fileElem = elems.find(e => e.transElemInfo?.elemType === 24)
    if (fileElem) {
      const buf = fileElem.transElemInfo!.elemValue!.subarray(3)
      const extra = Msg.GroupFileExtra.decode(buf)
      const ret = await this.ctx.qqProtocol.feedGroupFile(groupCode!, extra.inner.info.fileId, random, extra.inner.info.busId)
      if (ret.feedsInfoRsp.retCode !== 0n) {
        throw new Error(`发送文件失败 (code=${ret.feedsInfoRsp.retCode}): ${ret.feedsInfoRsp.clientWording}`)
      }
      return await echoP!
    }

    const ret = await this.ctx.qqProtocol.sendMessage({
      chatType,
      groupCode,
      toUid: chatType !== ChatType.Group ? peer.peerUid : undefined,
      elems,
      random,
      content,
    })
    const tPbSendDone = Date.now()

    if (ret.resultCode !== 0) {
      throw new Error(`发送消息失败 (code=${ret.resultCode}): ${ret.errMsg}`)
    }
    if (ret.sequence === 0) {
      throw new Error('发送消息失败 (sequence=0)')
    }

    const echoed = echoP ? await echoP : undefined
    const tEchoDone = Date.now()
    if (isDebugEnabled()) {
      this.ctx.logger('ntMsgApi').debug(
        `[timing] sendMsg: build=${tBuildDone - tBuild0}ms PbSendMsg=${tPbSendDone - tBuildDone}ms waitEcho=${tEchoDone - tPbSendDone}ms (isGroup=${isGroup}) total=${tEchoDone - tBuild0}ms`
      )
    }

    const result: RawMessage = echoed ?? {
      msgId: ((0x01000000n << 32n) | BigInt(ret.random)).toString(),
      msgTime: ret.timestamp!,
      // 群是 groupMsgSeq, C2C 是 c2cMsgSeq, 都双端一致; 撤回 C2C 要用它
      msgSeq: ret.sequence,
      msgRandom: ret.random,
      senderUid: this.ctx.qqProtocol.selfInfo.uid,
      senderUin: +this.ctx.qqProtocol.selfInfo.uin,
      peerUid: peer.peerUid,
      // 群的 peerUid 就是群号, 当 uid 查会得到 0
      peerUin: chatType === ChatType.Group
        ? +peer.peerUid
        : await this.ctx.ntUserApi.getUinByUid(peer.peerUid),
      sendNickName: this.ctx.qqProtocol.selfInfo.nick || '',
      sendMemberName: '',
      chatType,
      elements: parseElements(elems as InferProtoModel<typeof Msg.Elem>[], chatType === ChatType.Group),
      peerName: '',
      tempFromGroupCode: chatType === ChatType.TempC2CFromGroup ? groupCode! : 0,
      clientSeq: ret.clientSequence,
      forwardAvatar: '',
      memberRole: GroupMemberRole.NotApplicable
    }
    return result
  }

  // 历史消息只有单条 Msg.Message, 实时 OlPush 的 rawPb 是整个 PushMsg 包, 两者语义不同
  private rawPbHex(bytes: Buffer): string {
    return bytes.toString('hex')
  }

  async getSingleMsg(peer: Peer, msgSeq: number) {
    let retcode, errorMsg, messages
    if (peer.chatType === ChatType.Group) {
      const res = await this.ctx.qqProtocol.getGroupMessages(+peer.peerUid, msgSeq, msgSeq)
      retcode = res.retcode
      errorMsg = res.errorMsg
      messages = res.body.messages
    } else {
      const res = await this.ctx.qqProtocol.getC2CMessages(peer.peerUid, msgSeq, msgSeq)
      retcode = res.retcode
      errorMsg = res.errorMsg
      messages = res.messages
    }
    return {
      retcode,
      errorMsg,
      msgList: filterNullable(messages.map(e => convertToRawMessage(Msg.Message.decode(e), this.rawPbHex(e), this.ctx.qqProtocol.selfInfo.uid)))
    }
  }

  /** 一次最多拉取 30 条消息 */
  async getMsgsBySeqAndCount(peer: Peer, msgSeq: number, cnt: number, queryOrder: boolean) {
    const startSeq = queryOrder ? Math.max(1, msgSeq - cnt + 1) : msgSeq
    const endSeq = queryOrder ? msgSeq : msgSeq + cnt - 1
    let retcode, errorMsg, messages
    if (peer.chatType === ChatType.Group) {
      const res = await this.ctx.qqProtocol.getGroupMessages(+peer.peerUid, startSeq, endSeq)
      retcode = res.retcode
      errorMsg = res.errorMsg
      messages = res.body.messages
    } else {
      const res = await this.ctx.qqProtocol.getC2CMessages(peer.peerUid, startSeq, endSeq)
      retcode = res.retcode
      errorMsg = res.errorMsg
      messages = res.messages
    }
    return {
      retcode,
      errorMsg,
      msgList: filterNullable(messages.map(e => convertToRawMessage(Msg.Message.decode(e), this.rawPbHex(e), this.ctx.qqProtocol.selfInfo.uid)))
    }
  }

  async getC2CMsgsByTimeAndCount(peer: Peer, msgTime: number, cnt: number, queryOrder: boolean) {
    const res = await this.ctx.qqProtocol.getC2CRoamMessages(
      peer.peerUid,
      msgTime,
      cnt,
      queryOrder ? 1 : 2
    )
    return {
      msgList: filterNullable(res.messages.map(e => convertToRawMessage(Msg.Message.decode(e), this.rawPbHex(e), this.ctx.qqProtocol.selfInfo.uid)))
    }
  }

  async setMsgRead(peer: Peer, startSeq: number) {
    return await this.ctx.qqProtocol.reportMessageRead(peer.chatType, peer.peerUid, startSeq)
  }

  async getCustomFaceList() {
    const resp = await this.ctx.qqProtocol.listFavEmojis()
    const ui = resp.userInfo
    const bid = ui.bid || 'qq_expression'
    const uin = this.ctx.qqProtocol.selfInfo.uin
    // https://p.qpic.cn/{bid}/{uin}/{emoji_id}/0
    const emojiInfoList = ui.fileName.map(emojiId => ({
      emojiId,
      url: `https://p.qpic.cn/${bid}/${uin}/${emojiId}/0`,
    }))
    return { retCode: resp.retCode, errMsg: resp.errMsg, emojiInfoList }
  }

  async addCustomFace(emojiPath: string) {
    const stat = await fsp.stat(emojiPath)
    const md5 = await getMd5BufferFromFile(emojiPath)
    const prep = await this.ctx.qqProtocol.addFavEmojiPrep({ md5, fileSize: stat.size })
    const body = prep.body
    if (!body || body.retCode !== 0) {
      return { retCode: body?.retCode ?? -1, errMsg: '', emojiId: '' }
    }
    const emojiId = body.ext?.emojiId || ''
    // 没给 uKey 就是秒传命中
    if (!body.uKey || body.uKey.length === 0) {
      return { retCode: 0, errMsg: '', emojiId }
    }
    const ips = body.uploadIps
    const ports = body.uploadPorts // 全部为 80 端口
    if (ips.length === 0) return { retCode: -1, errMsg: 'no upload server returned', emojiId }
    const server = []
    for (const [index, ip] of ips.entries()) {
      // uploadPorts 都是 80, 实际用 15000
      server.push(`${uint32ToIPV4Addr(ip)}:15000`)
      //server.push(`${uint32ToIPV4Addr(ip)}:${ports[index]}`)
    }
    await new HighwayHttpSession({
      uin: this.ctx.qqProtocol.selfInfo.uin,
      cmd: 9,
      readable: createReadStream(emojiPath, { highWaterMark: 1024 * 1024 }),
      sum: md5,
      size: stat.size,
      ticket: body.uKey,
      ext: Buffer.alloc(0),
      server,
    }).upload()
    return { retCode: 0, errMsg: '', emojiId }
  }

  async deleteCustomFace(emojiIds: string[]) {
    return await this.ctx.qqProtocol.deleteFavEmojis(emojiIds)
  }

  async translatePtt2Text(msgId: string, peer: Peer, senderUin: number, voiceMsgElement: MessageElement) {
    const ptt = voiceMsgElement.pttElement!

    const result = new Promise<string>((resolve, reject) => {
      const dispose = this.ctx.on('nt/ptt-trans-result', (input) => {
        if (input.msgId !== msgId) return
        clearTimeout(timer)
        dispose()
        resolve(input.text)
      })
      const timer = setTimeout(() => {
        dispose()
        reject(new Error('translatePtt2Text 超时（30s 未收到转写结果）'))
      }, 30_000)
    })

    if (peer.chatType === ChatType.Group) {
      await this.ctx.qqProtocol.pttTransGroupReq({
        msgUid: BigInt(msgId),
        senderUin,
        groupUin: +peer.peerUid,
        voiceMd5Hex: ptt.md5HexStr,
        voiceFileId: ptt.fileUuid,
      })
    } else {
      // C2C: receiverUin 是 query 发起者自己（即 bot）
      await this.ctx.qqProtocol.pttTransC2CReq({
        msgUid: BigInt(msgId),
        senderUin,
        receiverUin: +this.ctx.qqProtocol.selfInfo.uin,
        voiceMd5Hex: ptt.md5HexStr,
        voiceFileId: ptt.fileUuid,
      })
    }

    return result
  }

  async setPrivateInputStatus(toUid: string, eventType: number) {
    const { body } = await this.ctx.qqProtocol.setInputStatus(toUid, eventType)
    return body
  }

  async getPins() {
    return await this.ctx.qqProtocol.fetchPins()
  }

  async sendPrivateFileMessage(opts: {
    toUin: number
    toUid: string
    fileUuid: string
    fileName: string
    fileSize: number
    file10MMd5: Buffer
    crcMedia: string
  }) {
    const ret = await this.ctx.qqProtocol.sendC2CFileMessage(opts)
    if (ret.resultCode !== 0) return { ...ret, message: undefined }
    // 文件不走 sendMessage, 没人发 nt/message-sent: 这里补一条, 不然 WebQQ 和各协议端都收不到自己发的文件
    const message: RawMessage = {
      msgId: ((0x01000000n << 32n) | BigInt(ret.random)).toString(),
      // 缺了也得渲染出来, seq 为 0 只影响撤回
      msgTime: ret.timestamp ?? Math.floor(Date.now() / 1000),
      msgSeq: ret.sequence ?? 0,
      msgRandom: ret.random,
      senderUid: this.ctx.qqProtocol.selfInfo.uid,
      senderUin: +this.ctx.qqProtocol.selfInfo.uin,
      peerUid: opts.toUid,
      peerUin: opts.toUin,
      sendNickName: this.ctx.qqProtocol.selfInfo.nick || '',
      sendMemberName: '',
      chatType: ChatType.C2C,
      // 跟接收端 convertToRawMessage 的 PrivateFile 分支对齐
      elements: [{
        elementType: ElementType.File,
        fileElement: {
          fileName: opts.fileName,
          fileSize: opts.fileSize,
          // 接收端的 fileMd5 来自 FileExtra.file.fileMd5, 而那个字段填的就是 file10MMd5
          fileMd5: opts.file10MMd5.toString('hex'),
          expireTime: ret.expireTime,
          fileUuid: opts.fileUuid,
          fileBizId: 0,
          filePath: '',
          folderId: ''
        }
      }],
      peerName: '',
      tempFromGroupCode: 0,
      clientSeq: ret.clientSequence,
      forwardAvatar: '',
      memberRole: GroupMemberRole.NotApplicable
    }
    this.ctx.parallel('nt/message-sent', { message })
    return { ...ret, message }
  }

  async sendGroupFileMessage(groupCode: number, fileId: string, busId: number) {
    const random = Math.floor(Math.random() * 0xffffffff)
    const res = await this.ctx.qqProtocol.feedGroupFile(groupCode, fileId, random, busId)
    return {
      ...res.feedsInfoRsp,
      retCode: Number(res.feedsInfoRsp.retCode),
      feedsResultList: res.feedsInfoRsp.feedsResultList.map(e => ({
        ...e,
        retCode: Number(e.retCode)
      }))
    }
  }

  async getLatestMsgSeq(peer: Peer) {
    if (peer.chatType === ChatType.Group) {
      const { info } = await this.ctx.qqProtocol.fetchGroupExtra(+peer.peerUid)
      return info.results.latestMessageSeq
    } else {
      const { seq1, seq2 } = await this.ctx.qqProtocol.getFriendLatestSequence(peer.peerUid)
      return Math.max(seq1, seq2)
    }
  }

  async getForwardedMsgs(resId: string) {
    return this.createForwardMsgReader()(resId)
  }

  /** One reader per recursive query: all items in the same archive share its download. */
  createForwardMsgReader() {
    const archives = new Map<string, ReturnType<typeof this.ctx.qqProtocol.getMultiMsg>>()
    return async (resId: string) => {
      const reference = decodeForwardReference(resId)
      let archive = archives.get(reference.resId)
      if (!archive) {
        archive = this.ctx.qqProtocol.getMultiMsg(reference.resId)
        archives.set(reference.resId, archive)
      }
      const { pbItemList } = await archive
      const item = reference.fileName === undefined
        ? pbItemList.find(x => x.fileName === 'MultiMsg') ?? pbItemList[0]
        : pbItemList.find(x => x.fileName === reference.fileName)
      if (!item) throw new Error(reference.fileName === undefined ? '合并转发消息包为空' : '合并转发消息包中找不到指定的内层消息')
      const files = new Set(pbItemList.map(x => x.fileName))
      const msgList = filterNullable(item.buffer.msg.map(e => convertToRawMessage(Msg.Message.decode(e), this.rawPbHex(e), this.ctx.qqProtocol.selfInfo.uid)))
      for (const msg of msgList) {
        for (const element of msg.elements) {
          const forward = element.multiForwardMsgElement
          if (forward && !forward.resId && forward.fileName && files.has(forward.fileName)) {
            forward.resId = encodeForwardReference(reference.resId, forward.fileName)
          }
        }
      }
      return { msgList }
    }
  }

  async uploadForwardMsgs(
    peerUid: string,
    isGroup: boolean,
    items: InferProtoModelInput<typeof Msg.PbMultiMsgItem>[]
  ) {
    const res = await this.ctx.qqProtocol.uploadForward(peerUid, isGroup, items)
    return res.result.resId
  }

  async getRecommendFace(word: string) {
    return await this.ctx.qqProtocol.pullPics(word)
  }

  /**
   * Self-signs an unsigned Ark card using the current logged-in session:
   * - MiniApp large-image cards (`com.tencent.miniapp_01`): mint synchronously via
   *   `LightAppSvc.mini_app_share.AdaptShareInfo` (supports any registered QQ MiniApp `appId`,
   *   no self-chat echoes).
   * - Music cards (`com.tencent.music.lua`): mint via `OidbSvc.0xb77_9` (`msgStyle = 4`) and fall back
   *   to `ark-share/GenSignedArk` when `0xb77_9` returns code 319 (desktop PC appid restriction).
   * - Link/news share cards (`com.tencent.tianxuan.share` / `com.tencent.structmsg` `news`): prefer
   *   `ark-share/GenSignedArk`, falling back to `OidbSvc.0xb77_9` (`msgStyle = 0`).
   * - Other unsigned Ark cards: attempt `ark-share/GenSignedArk` directly.
   */
  async signCard(json: string, peer?: Peer): Promise<string> {
    if (hasCardToken(json)) return json

    const miniApp = parseUnsignedMiniAppCard(json)
    const music = miniApp ? null : parseUnsignedMusicCard(json)
    const link = (miniApp || music) ? null : parseUnsignedLinkCard(json)
    const keySource = miniApp
      ? JSON.stringify(['miniapp', miniApp.appId, miniApp.title, miniApp.desc, miniApp.cover, miniApp.url, miniApp.jumpPath, miniApp.icon])
      : music
        ? JSON.stringify(['music', music.appId, music.packageName, music.title, music.summary, music.brief, music.url, music.pictureUrl, music.musicUrl])
        : link
          ? JSON.stringify(['link', link.appId, link.packageName, link.title, link.summary, link.brief, link.url, link.pictureUrl, link.tag, peer?.chatType ?? 0, peer?.peerUid ?? ''])
          : `${json}|${peer?.chatType ?? 0}:${peer?.peerUid ?? ''}`
    const cacheKey = createHash('sha256').update(keySource).digest('hex')
    const now = Date.now()
    const cached = this.signedCardCache.get(cacheKey)
    if (cached && cached.expiresAt > now) return cached.ark

    const run = this.signCardQueue.catch(() => {}).then(async () => {
      const rechecked = this.signedCardCache.get(cacheKey)
      if (rechecked && rechecked.expiresAt > Date.now()) return rechecked.ark

      const signed = await this.performSelfSignCard(json, peer)
      this.rememberSignedCard(cacheKey, signed)
      return signed
    })
    this.signCardQueue = run.catch(() => {})
    return run
  }

  private rememberSignedCard(key: string, ark: string): void {
    const ttlMs = 30 * 60_000
    this.signedCardCache.delete(key)
    this.signedCardCache.set(key, { ark, expiresAt: Date.now() + ttlMs })
    while (this.signedCardCache.size > 200) {
      const oldest = this.signedCardCache.keys().next().value
      if (oldest === undefined) break
      this.signedCardCache.delete(oldest)
    }
  }

  private async performSelfSignCard(json: string, peer?: Peer): Promise<string> {
    const miniApp = parseUnsignedMiniAppCard(json)
    if (miniApp) {
      return await this.selfSignMiniAppCard(miniApp)
    }

    const music = parseUnsignedMusicCard(json)
    if (music) {
      return await this.selfSignMusicCard(json, music, peer)
    }

    const link = parseUnsignedLinkCard(json)
    if (link) {
      return await this.selfSignLinkCard(json, link, peer)
    }

    const webSigned = await this.tryGenSignedArk(json, peer)
    if (webSigned) return webSigned
    throw new Error('卡片自签失败：当前卡片类型不支持内置自签')
  }

  private async selfSignMiniAppCard(miniApp: ParsedMiniAppShare): Promise<string> {
    const resp = await this.ctx.qqProtocol.adaptMiniAppShare({
      appId: miniApp.appId,
      title: miniApp.title,
      desc: miniApp.desc,
      coverUrl: miniApp.cover,
      jumpPath: miniApp.jumpPath,
      iconUrl: miniApp.icon,
      webUrl: miniApp.url,
    })
    if (resp.retCode !== 0 || !resp.jsonData) {
      throw new Error(`小程序卡片自签失败（AdaptShareInfo 错误码 ${resp.retCode}：${resp.errMsg || '未返回有效卡片'}）`)
    }
    let raw: Record<string, any>
    try {
      raw = JSON.parse(resp.jsonData)
    } catch {
      throw new Error('小程序卡片自签失败：服务端返回的 Ark JSON 无法解析')
    }
    if (raw?.appName !== 'com.tencent.miniapp_01' || !raw?.config?.token) {
      throw new Error('小程序卡片自签失败：服务端未返回带有效签名的 com.tencent.miniapp_01 卡片')
    }
    return JSON.stringify({
      ver: raw.ver,
      prompt: raw.prompt,
      config: raw.config,
      app: raw.appName,
      view: raw.appView,
      meta: raw.metaData,
      miniappShareOrigin: 3,
      miniappOpenRefer: '10002',
    })
  }

  private async selfSignMusicCard(json: string, music: ParsedMusicShare, peer?: Peer): Promise<string> {
    const result = await this.mintVia0xb77(
      {
        appId: music.appId,
        packageName: music.packageName,
        signature: music.signature,
        title: music.title,
        summary: music.summary,
        brief: music.brief,
        url: music.url,
        pictureUrl: music.pictureUrl,
        musicUrl: music.musicUrl,
      },
      ark => this.matchesMusicArk(ark, music),
    )
    if (result.ok) return result.ark
    if (result.errorCode === 319) {
      const webSigned = await this.tryGenSignedArk(json, peer)
      if (webSigned) return webSigned
      throw new Error(
        '当前登录协议不支持内置 OidbSvc.0xb77_9 自签音乐卡片（错误码 319，仅手表/移动端协议可用），请切换移动端协议或配置外置音乐卡片签名地址（musicCardSignUrl）',
      )
    }
    throw new Error(result.message)
  }

  private async selfSignLinkCard(json: string, link: ParsedLinkShare, peer?: Peer): Promise<string> {
    // 1. Prefer GenSignedArk: works on PC (Linux/Windows/macOS) and mobile protocols without self-chat echoes.
    const directWeb = await this.tryGenSignedArk(json, peer)
    if (directWeb) return directWeb

    // GenSignedArk specifically authorizes `com.tencent.tianxuan.share`; normalize structmsg/news cards and retry.
    if (link.app !== 'com.tencent.tianxuan.share') {
      const normalized = buildLinkCard({
        title: link.title,
        url: link.url,
        desc: link.summary,
        image: link.pictureUrl,
        prompt: link.brief,
        tag: link.tag,
      })
      const normalizedWeb = await this.tryGenSignedArk(normalized, peer)
      if (normalizedWeb) return normalizedWeb
    }

    // 2. Fallback to OidbSvc.0xb77_9 (msgStyle = 0) on mobile/watch protocols.
    const via0xb77 = await this.mintVia0xb77(
      {
        appId: link.appId,
        packageName: link.packageName,
        signature: link.signature,
        title: link.title,
        summary: link.summary,
        brief: link.brief,
        url: link.url,
        pictureUrl: link.pictureUrl,
        musicUrl: '',
      },
      ark => this.matchesLinkArk(ark, link),
    )
    if (via0xb77.ok) return via0xb77.ark

    // If a matched third-party app identity is rejected (e.g. signature rotated), retry with QQ Browser.
    if (link.appId !== LINK_SHARE_CLIENT.appId && via0xb77.errorCode !== 319) {
      const retryDefault = await this.mintVia0xb77(
        {
          appId: LINK_SHARE_CLIENT.appId,
          packageName: LINK_SHARE_CLIENT.packageName,
          signature: LINK_SHARE_CLIENT.signature,
          title: link.title,
          summary: link.summary,
          brief: link.brief,
          url: link.url,
          pictureUrl: link.pictureUrl,
          musicUrl: '',
        },
        ark => this.matchesLinkArk(ark, link),
      )
      if (retryDefault.ok) return retryDefault.ark
    }

    throw new Error(`链接卡片自签失败：GenSignedArk 未返回有效签名，且 ${via0xb77.message}`)
  }

  private async mintVia0xb77(
    share: {
      appId: number
      packageName: string
      signature: string
      title: string
      summary: string
      brief: string
      url: string
      pictureUrl: string
      musicUrl: string
    },
    matches: (arkJson: string) => boolean,
  ): Promise<{ ok: true; ark: string } | { ok: false; errorCode?: number; message: string }> {
    const selfUin = +this.ctx.qqProtocol.selfInfo.uin
    const selfUid = this.ctx.qqProtocol.selfInfo.uid
    if (!selfUin || !selfUid) {
      return { ok: false, message: '卡片自签失败：当前账号尚未登录' }
    }

    const startedSec = Math.floor(Date.now() / 1000) - 2
    let resolvePush!: (ark: string) => void
    const pushPromise = new Promise<string>((resolve) => { resolvePush = resolve })
    let resolved = false

    const extractMatchingArk = (msg: RawMessage): string | null => {
      if (msg.chatType !== ChatType.C2C || +msg.peerUin !== selfUin) return null
      for (const el of msg.elements) {
        const raw = el.arkElement?.bytesData
        if (!raw || !hasCardToken(raw)) continue
        if (matches(raw)) return raw
      }
      return null
    }

    // Register before sending 0xb77_9 so an early push echo is never missed.
    const dispose = this.ctx.on('nt/message-sent', (data) => {
      if (resolved) return
      const matched = extractMatchingArk(data.message)
      if (matched) {
        resolved = true
        dispose()
        resolvePush(matched)
      }
    })

    try {
      const resp = await this.ctx.qqProtocol.shareMusic0xb77({
        appId: share.appId,
        packageName: share.packageName,
        signature: share.signature,
        sendType: 0,
        recvUin: selfUin,
        title: share.title,
        summary: share.summary,
        brief: share.brief,
        url: share.url,
        pictureUrl: share.pictureUrl,
        musicUrl: share.musicUrl,
      })

      if (resp.errorCode !== 0) {
        dispose()
        return {
          ok: false,
          errorCode: resp.errorCode,
          message: `0xb77_9 返回错误码 ${resp.errorCode}：${resp.errorMsg || '未知错误'}`,
        }
      }

      const fromPush = await Promise.race([
        pushPromise,
        new Promise<null>(resolve => setTimeout(() => resolve(null), 4_000)),
      ])
      if (fromPush) return { ok: true, ark: fromPush }

      // Fallback: pull latest self-C2C history when the server skips pushing self-sent C2C echoes.
      const history = await this.getC2CMsgsByTimeAndCount(
        { chatType: ChatType.C2C, peerUid: selfUid },
        Math.floor(Date.now() / 1000) + 10,
        5,
        true,
      ).catch(() => ({ msgList: [] as RawMessage[] }))

      for (const msg of [...history.msgList].reverse()) {
        if (+msg.msgTime < startedSec) continue
        const matched = extractMatchingArk(msg)
        if (matched) return { ok: true, ark: matched }
      }

      return { ok: false, message: '0xb77_9 已成功提交，但未收到服务端回推的已签名卡片' }
    } finally {
      dispose()
    }
  }

  private matchesMusicArk(arkJson: string, expected: ParsedMusicShare): boolean {
    try {
      const parsed = JSON.parse(arkJson)
      const music = parsed?.meta?.music
      if (!music || typeof music !== 'object') return false
      if (music.title && expected.title && music.title === expected.title) return true
      if (music.jumpUrl && expected.url && music.jumpUrl === expected.url) return true
      return parsed?.app === 'com.tencent.music.lua'
    } catch {
      return false
    }
  }

  private matchesLinkArk(arkJson: string, expected: ParsedLinkShare): boolean {
    try {
      const parsed = JSON.parse(arkJson)
      const news = parsed?.meta?.news
      if (!news || typeof news !== 'object') return false
      if (news.title && expected.title && news.title === expected.title) return true
      if (news.jumpUrl && expected.url && news.jumpUrl === expected.url) return true
      return parsed?.view === 'news'
    } catch {
      return false
    }
  }

  private async tryGenSignedArk(json: string, peer?: Peer): Promise<string | null> {
    const selfUin = this.ctx.qqProtocol.selfInfo.uin
    if (!selfUin) return null

    const endpoints = [
      {
        domain: 'vip.qq.com',
        url: 'https://zb.vip.qq.com/tx/trpc/ark-share/GenSignedArk',
        origin: 'https://zb.vip.qq.com',
      },
      {
        domain: 'qzone.qq.com',
        url: 'https://act.qzone.qq.com/v2/vip/tx/trpc/ark-share/GenSignedArk',
        origin: 'https://act.qzone.qq.com',
      },
    ] as const

    let pSkeyMap: Map<string, string>
    try {
      pSkeyMap = await this.ctx.ntUserApi.getPSkey(endpoints.map(ep => ep.domain))
    } catch {
      return null
    }

    const isGroup = peer?.chatType === ChatType.Group
    const toUin = isGroup ? String(peer.peerUid) : String(selfUin)
    const body = JSON.stringify({
      ark: json,
      config: { forward: 1, type: 'normal' },
      uinType: isGroup ? 1 : 0,
      toUin,
    })

    for (const ep of endpoints) {
      const pSkey = pSkeyMap.get(ep.domain)
      if (!pSkey) continue
      try {
        let bkn = 5381
        for (let i = 0; i < pSkey.length; i++) {
          bkn += (bkn << 5) + pSkey.charCodeAt(i)
        }
        const gtk = bkn & 0x7fffffff
        const resp = await fetch(`${ep.url}?g_tk=${gtk}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Cookie': `uin=o${selfUin}; p_uin=o${selfUin}; p_skey=${pSkey}`,
            'Origin': ep.origin,
            'Referer': `${ep.origin}/`,
          },
          body,
          signal: AbortSignal.timeout(10_000),
        })
        if (!resp.ok) continue
        const data = await resp.json() as Record<string, any>
        const candidate =
          typeof data?.signed_ark === 'string' ? data.signed_ark
            : typeof data?.data?.signed_ark === 'string' ? data.data.signed_ark
              : typeof data?.ark === 'string' ? data.ark
                : typeof data?.data?.ark === 'string' ? data.data.ark
                  : null
        if (candidate && hasCardToken(candidate)) return candidate
      } catch {
        // Try next GenSignedArk endpoint
      }
    }
    return null
  }
}

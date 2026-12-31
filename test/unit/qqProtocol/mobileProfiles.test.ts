import { describe, it, expect, afterEach, vi } from 'vitest'
import { IPAD_PROFILE, IPHONE_PROFILE } from '../../../src/qqProtocol/direct-lib/profiles/ios'
import { HARMONY_PAD_PROFILE, HARMONY_PHONE_PROFILE } from '../../../src/qqProtocol/direct-lib/profiles/harmony'
import { HARMONY_SIGN_CMDS, IOS_SIGN_CMDS } from '../../../src/qqProtocol/direct-lib/mobile/whitelists'
import { PROFILES, _resetActiveProfileForTest, isMobileFamily, isMobileProtocol } from '../../../src/qqProtocol/direct-lib/profiles'
import { cmdNeedsSign } from '../../../src/qqProtocol/direct-lib/cmd'
import { buildIosReservedField, buildHarmonyReservedField } from '../../../src/qqProtocol/direct-lib/ssoReserved'
import { buildServicePacket, EncryptType } from '../../../src/qqProtocol/direct-lib/packet'
import { teaDecrypt } from '../../../src/qqProtocol/direct-lib/tea'
import { buildSsoInfoSync } from '../../../src/qqProtocol/direct-lib/online'
import { pbFirstBytes, pbFirstU64, pbIter } from '../../../src/qqProtocol/direct-lib/mobile/crypto'
import { getProtocol } from '../../../src/support/utils/environment'
import { NTProtocolSchema } from '../../../src/settings'

describe('iOS & HarmonyOS 协议常量表与白名单', () => {
  afterEach(() => {
    vi.mocked(getProtocol).mockReturnValue('linux')
    _resetActiveProfileForTest()
  })

  it('四端移动端 profile 常量与逆向 PoC 逐项一致', () => {
    expect(IPAD_PROFILE).toMatchObject({
      name: 'ipad',
      family: 'ios',
      loginMethod: 'password',
      appId: 16,
      subAppId: 537412130,
      qua: 'V1_IPH_SQ_9.5.0_1_APP_A',
      packageName: 'com.tencent.mqq',
      ptVersion: '9.5.0',
      currentVersion: '9.5.0.606',
      buildVer: '9.5.0.606',
      ssoHeadField12: 0x20027635,
      ssoHeadVersion: '',
      reserveVariant: 'ios',
    })
    expect(IPHONE_PROFILE.subAppId).toBe(537412119)
    expect(IPHONE_PROFILE.qua).toBe('V1_IPH_SQ_9.5.0_1_APP_A')
    expect(IPHONE_PROFILE.ptVersion).toBe('9.5.0')
    expect(IPHONE_PROFILE.buildVer).toBe('9.5.0.606')
    expect(IPHONE_PROFILE.mobile?.isPhone).toBe(true)
    expect(IPHONE_PROFILE.mobile?.defaultOsVer).toBe('18.5')

    expect(HARMONY_PAD_PROFILE).toMatchObject({
      name: 'harmonypad',
      family: 'harmony',
      loginMethod: 'password',
      appId: 16,
      subAppId: 537405222,
      appClientVersion: 3696,
      qua: 'V1_HAR_SQ_9.2.90_3696_APP_D',
      packageName: 'com.tencent.mqq',
      ptVersion: '9.2.90',
      currentVersion: '7735',
      buildVer: '7735',
      ssoHeadField12: 0x20027635,
      ssoHeadVersion: '',
      reserveVariant: 'harmony',
    })
    expect(HARMONY_PHONE_PROFILE.subAppId).toBe(537405211)
    expect(HARMONY_PHONE_PROFILE.appClientVersion).toBe(3696)
    expect(HARMONY_PHONE_PROFILE.qua).toBe('V1_HAR_SQ_9.2.90_3696_APP_D')
    expect(HARMONY_PHONE_PROFILE.ptVersion).toBe('9.2.90')
    expect(HARMONY_PHONE_PROFILE.buildVer).toBe('7735')
    expect(HARMONY_PHONE_PROFILE.mobile?.ntPlatform).toBe(8)
    expect(HARMONY_PHONE_PROFILE.mobile?.ntAppName).toBe('com.tencent.qq')

    for (const id of ['ipad', 'iphone', 'harmonypad', 'harmony'] as const) {
      expect(PROFILES[id]).toBeDefined()
      expect(isMobileProtocol(id)).toBe(true)
      expect(isMobileFamily(PROFILES[id]!.family)).toBe(true)
      expect(NTProtocolSchema({ mode: 'direct', protocol: id }).protocol).toBe(id)
    }
  })

  it('iOS 与 HarmonyOS 签名白名单包含登录 / O3 / 业务命令与 iOS TrpcProxy 前缀', () => {
    expect(IOS_SIGN_CMDS.size).toBe(585)
    for (const ios of ['ipad', 'iphone'] as const) {
      expect(cmdNeedsSign('trpc.o3.ecdh_access.EcdhAccess.SsoEstablishShareKey', ios)).toBe(true)
      expect(cmdNeedsSign('trpc.o3.ecdh_access.EcdhAccess.SsoSecureA2Access', ios)).toBe(true)
      expect(cmdNeedsSign('trpc.login.ecdh.EcdhService.SsoKeyExchange', ios)).toBe(true)
      expect(cmdNeedsSign('trpc.login.ecdh.EcdhService.SsoNTLoginPasswordLogin', ios)).toBe(true)
      expect(cmdNeedsSign('trpc.login.ecdh.EcdhService.SsoNTLoginPasswordLoginNewDevice', ios)).toBe(true)
      expect(cmdNeedsSign('trpc.login.ecdh.EcdhService.SsoNTLoginEasyLoginUnusualDevice', ios)).toBe(true)
      expect(cmdNeedsSign('trpc.login.ecdh.EcdhService.SsoNTLoginTGTExchangeFastLogin', ios)).toBe(true)
      expect(cmdNeedsSign('trpc.login.ecdh.EcdhService.SsoOIDB0x913a', ios)).toBe(true)
      expect(cmdNeedsSign('MessageSvc.PbSendMsg', ios)).toBe(true)
      // 9.5.0 newly added ShortSign / LongSign commands
      expect(cmdNeedsSign('OidbSvcTrpcTcp.0x90a5_1', ios)).toBe(true)
      expect(cmdNeedsSign('OidbSvcTrpcTcp.0x9b87_0', ios)).toBe(true)
      expect(cmdNeedsSign('OidbSvcTrpcTcp.0x9f4f_0', ios)).toBe(true)
      expect(cmdNeedsSign('trpc.qlive.qlive_proxy_svr.TrpcProxy.CustomCall', ios)).toBe(true)
      expect(cmdNeedsSign('Client.CorrectTime', ios)).toBe(false)
    }
    expect(HARMONY_SIGN_CMDS.size).toBe(414)
    for (const har of ['harmonypad', 'harmony'] as const) {
      expect(cmdNeedsSign('trpc.o3.ecdh_access.EcdhAccess.SsoEstablishShareKey', har)).toBe(true)
      expect(cmdNeedsSign('trpc.o3.ecdh_access.EcdhAccess.SsoSecureA2Establish', har)).toBe(true)
      expect(cmdNeedsSign('trpc.login.ecdh.EcdhService.SsoNTLoginPasswordLogin', har)).toBe(true)
      expect(cmdNeedsSign('trpc.login.ecdh.EcdhService.SsoNTLoginEasyLogin', har)).toBe(true)
      expect(cmdNeedsSign('OidbSvcTrpcTcp.0xfd4_1', har)).toBe(true) // ShortSign cmd
      expect(cmdNeedsSign('MessageSvc.PbSendMsg', har)).toBe(true) // LongSign cmd
      // 9.2.90 newly added LongSign / ShortSign commands
      expect(cmdNeedsSign('OidbSvcTrpcTcp.0x955f_1', har)).toBe(true)
      expect(cmdNeedsSign('OidbSvcTrpcTcp.0x9e06_0', har)).toBe(true)
      expect(cmdNeedsSign('OidbSvcTrpcTcp.0x985d_0', har)).toBe(true)
      expect(cmdNeedsSign('OidbSvcTrpcTcp.0x9ae6_0', har)).toBe(true)
      expect(cmdNeedsSign('OidbSvcTrpcTcp.0x9b87_0', har)).toBe(true)
      expect(cmdNeedsSign('Client.CorrectTime', har)).toBe(false)
    }
  })

  it('iOS 与 HarmonyOS reserve 字段布局精确对齐 PoC', () => {
    const sec = { sign: Buffer.alloc(96, 0xaa), token: Buffer.from('tok123456789'), extra: Buffer.alloc(32, 0xbb) }

    // iOS O3 packet: no f14, no f15, no f16, f21=0
    const iosO3 = buildIosReservedField('trpc.o3.ecdh_access.EcdhAccess.SsoEstablishShareKey', 'q36_demo', 'u_1', 1700000000, sec)
    expect(pbFirstU64(iosO3, 9)).toBe(1n)
    expect(pbFirstBytes(iosO3, 12)?.toString('utf-8')).toBe('q36_demo')
    expect(pbFirstU64(iosO3, 14)).toBeNull()
    expect(pbFirstBytes(iosO3, 15)).toBeNull()
    expect(pbFirstBytes(iosO3, 16)).toBeNull()
    expect(pbFirstU64(iosO3, 21)).toBe(0n)
    expect(pbFirstU64(iosO3, 26)).toBe(100n)
    expect(pbFirstU64(iosO3, 28)).toBe(3n)
    expect(pbFirstU64(iosO3, 34)).toBe(1n)
    expect(pbFirstBytes(iosO3, 24)).not.toBeNull()

    // HarmonyOS 9.2.90 signed business packet vs O3 vs unsigned: f21 = 34 / 32 / 2, empty qimei36 omits f12
    const harBiz = buildHarmonyReservedField('MessageSvc.PbSendMsg', 'har_qimei36', 'u_har', 1700000000, sec)
    expect(pbFirstBytes(harBiz, 12)?.toString('utf-8')).toBe('har_qimei36')
    expect(pbFirstU64(harBiz, 14)).toBe(1n)
    expect(pbFirstBytes(harBiz, 15)?.toString('utf-8')).toMatch(/^00-[0-9a-f]{32}-[0-9a-f]{16}-01$/)
    expect(pbFirstBytes(harBiz, 16)?.toString('utf-8')).toBe('u_har')
    expect(pbFirstU64(harBiz, 21)).toBe(34n)

    // Pre-login ESK omits uid (cleared by enc=2 PacketContext)
    const harEsk = buildHarmonyReservedField('trpc.o3.ecdh_access.EcdhAccess.SsoEstablishShareKey', '', '', 1700000000, sec)
    expect(pbFirstBytes(harEsk, 12)).toBeNull()
    expect(pbFirstBytes(harEsk, 16)).toBeNull()
    expect(pbFirstU64(harEsk, 21)).toBe(32n)

    // Post-login SA2 (enc=1) emits f16 (uid) matching libmsf_kit.so 9.2.90 sub_5231B8
    for (const sa2Cmd of [
      'trpc.o3.ecdh_access.EcdhAccess.SsoSecureA2Establish',
      'trpc.o3.ecdh_access.EcdhAccess.SsoSecureA2Access',
    ]) {
      const harSa2 = buildHarmonyReservedField(sa2Cmd, 'har_qimei36', 'u_har', 1700000000, sec)
      expect(pbFirstBytes(harSa2, 14)).toBeNull()
      expect(pbFirstBytes(harSa2, 15)).toBeNull()
      expect(pbFirstBytes(harSa2, 16)?.toString('utf-8')).toBe('u_har')
      expect(pbFirstU64(harSa2, 21)).toBe(32n)
    }

    // Verify 96B LongSign + SA2 uid roundtrip inside full proto12 packet
    vi.mocked(getProtocol).mockReturnValue('harmonypad')
    _resetActiveProfileForTest()
    const d2Key = Buffer.alloc(16, 0x22)
    const sa2Pkt = buildServicePacket(
      10,
      'trpc.o3.ecdh_access.EcdhAccess.SsoSecureA2Access',
      {
        uin: '123456',
        uid: 'u_test_uid_9290',
        d2: Buffer.alloc(88, 0x11),
        d2Key,
        tgt: Buffer.alloc(72, 0x33),
        guid: Buffer.alloc(16, 0x44),
        appId: 16,
        subAppId: HARMONY_PAD_PROFILE.subAppId,
        buildVer: HARMONY_PAD_PROFILE.buildVer,
        qimei36: 'har_qimei36',
        connTs: 1700000000,
      },
      Buffer.from('body'),
      EncryptType.EncryptD2Key,
      sec,
    )
    expect(sa2Pkt[8]).toBe(EncryptType.EncryptD2Key)
    const d2Len = sa2Pkt.readInt32BE(9)
    const uinOff = 9 + d2Len + 1
    const uinLen = sa2Pkt.readInt32BE(uinOff)
    const ssoPlain = Buffer.from(teaDecrypt(sa2Pkt.subarray(uinOff + uinLen), d2Key))
    expect(ssoPlain.includes(Buffer.from('u_test_uid_9290'))).toBe(true)
    expect(ssoPlain.includes(sec.sign)).toBe(true)

    const harUnsigned = buildHarmonyReservedField('Client.CorrectTime', '', '', 1700000000, null)
    expect(pbFirstU64(harUnsigned, 21)).toBe(2n)

    // iOS 9.5.0 146B Business LongSign & 256B RSA Login LongSign roundtrip inside proto12 packet
    vi.mocked(getProtocol).mockReturnValue('ipad')
    _resetActiveProfileForTest()
    const iosBizSec = { sign: Buffer.alloc(146, 0xab), token: Buffer.from('tok123456789'), extra: Buffer.alloc(32, 0xcd) }
    const iosBizPkt = buildServicePacket(
      11,
      'MessageSvc.PbSendMsg',
      {
        uin: '123456',
        uid: 'u_ios_950',
        d2: Buffer.alloc(88, 0x11),
        d2Key,
        tgt: Buffer.alloc(72, 0x33),
        guid: Buffer.alloc(16, 0x44),
        appId: 16,
        subAppId: IPAD_PROFILE.subAppId,
        buildVer: IPAD_PROFILE.buildVer,
        qimei36: 'q36_demo',
        connTs: 1700000000,
      },
      Buffer.from('body'),
      EncryptType.EncryptD2Key,
      iosBizSec,
    )
    const iosD2Len = iosBizPkt.readInt32BE(9)
    const iosUinOff = 9 + iosD2Len + 1
    const iosUinLen = iosBizPkt.readInt32BE(iosUinOff)
    const iosSsoPlain = Buffer.from(teaDecrypt(iosBizPkt.subarray(iosUinOff + iosUinLen), d2Key))
    expect(iosSsoPlain.includes(iosBizSec.sign)).toBe(true)

    const iosLoginSec = { sign: Buffer.alloc(256, 0xef), token: Buffer.from('tok123456789'), extra: Buffer.alloc(32, 0xcd) }
    const iosLoginRsv = buildIosReservedField('trpc.login.ecdh.EcdhService.SsoNTLoginPasswordLogin', 'q36_demo', '', 1700000000, iosLoginSec)
    expect(pbFirstBytes(pbFirstBytes(iosLoginRsv, 24)!, 1)?.length).toBe(256)

    // iOS & HarmonyOS NT kernel OIDBs carry bit 5 (32) -> f21=34 so UID-based responses (0xfd4_1, 0x12b3_0) return UIDs
    const iosOidb = buildIosReservedField('OidbSvcTrpcTcp.0xfd4_1', 'q36_demo', 'u_1', 1700000000, sec)
    expect(pbFirstU64(iosOidb, 21)).toBe(34n)
    const iosLogin = buildIosReservedField('trpc.login.ecdh.EcdhService.SsoNTLoginPasswordLogin', 'q36_demo', '', 1700000000, sec)
    expect(pbFirstU64(iosLogin, 21)).toBe(2n)
    const harUnsignedOidb = buildHarmonyReservedField('OidbSvcTrpcTcp.0x12b3_0', '', 'u_har', 1700000000, null)
    expect(pbFirstU64(harUnsignedOidb, 21)).toBe(34n)
  })

  it('SsoInfoSync 对 iOS 与 HarmonyOS 产出移动端 RegisterDeviceInfo 与扩展字段', () => {
    const guid = Buffer.alloc(16, 0x07)

    vi.mocked(getProtocol).mockReturnValue('ipad')
    _resetActiveProfileForTest()
    const iosSync = buildSsoInfoSync(guid)
    expect(pbIter(iosSync).map(f => f.field)).toEqual([1, 2, 4, 5, 6, 8, 9, 10, 11, 13])
    const iosRi = pbFirstBytes(iosSync, 9)!
    expect(pbFirstBytes(iosRi, 3)?.toString('utf-8')).toBe('9.5.0.606')
    expect(pbFirstU64(iosRi, 16)).toBe(7n)
    const iosRdi = pbFirstBytes(iosRi, 6)!
    expect(pbFirstBytes(iosRdi, 2)?.toString('utf-8')).toBe('Darwin')
    expect(pbFirstBytes(iosRdi, 3)?.toString('utf-8')).toBe('iPadOS 18.5')
    expect(pbFirstBytes(iosRdi, 5)?.toString('utf-8')).toBe('ios')

    vi.mocked(getProtocol).mockReturnValue('harmony')
    _resetActiveProfileForTest()
    const harSync = buildSsoInfoSync(guid)
    const harRi = pbFirstBytes(harSync, 9)!
    expect(pbFirstBytes(harRi, 3)?.toString('utf-8')).toBe('7735')
    const harRdi = pbFirstBytes(harRi, 6)!
    expect(pbFirstBytes(harRdi, 2)?.toString('utf-8')).toBe('OpenHarmony')
    expect(pbFirstBytes(harRdi, 3)?.toString('utf-8')).toBe('HarmonyOS 5.0.0')
    expect(pbFirstBytes(harRdi, 4)?.toString('utf-8')).toBe('HUAWEI')
    expect(pbFirstBytes(harRdi, 5)?.toString('utf-8')).toBe('ohos')

    // Mobile with a saved cursor uses the cursor timestamps instead of `now` so offline messages are synced
    const harWithCursor = buildSsoInfoSync(guid, true, {
      groupLastMsgTime: 1700000100,
      c2cLastMsgTime: 1700000200,
    })
    expect(pbFirstU64(harWithCursor, 5)).toBe(1700000100n)
    const harC2c = pbFirstBytes(harWithCursor, 6)!
    expect(pbFirstU64(harC2c, 2)).toBe(1700000200n)
    expect(pbFirstU64(pbFirstBytes(harC2c, 1)!, 1)).toBe(1700000200n)
  })
})

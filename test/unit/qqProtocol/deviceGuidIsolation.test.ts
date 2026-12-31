import { promises as fs } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ProtocolId } from '../../../src/support/utils/environment'
import { IPAD_PROFILE } from '../../../src/qqProtocol/direct-lib/profiles/ios'

const dirs = vi.hoisted(() => ({
  hostDir: '',
  instanceDir: '',
}))

const nativeMock = vi.hoisted(() => ({
  getMacosQimei: vi.fn(async ({ seedHex }: { seedHex: string }) => ({
    qimei36: (`mac${seedHex}`).slice(0, 36),
  })),
  buildMacosDevicePb: vi.fn(({ seedHex, q36 }: { seedHex: string; q36: string }) =>
    Buffer.from(`${seedHex}:${q36}`).toString('hex'),
  ),
  getWatchQimei: vi.fn(async ({ guidHex }: { guidHex: string }) => ({
    qimei16: guidHex.slice(0, 16),
    qimei36: (`wat${guidHex}`).slice(0, 36),
  })),
  setWatchDeviceState: vi.fn(),
  getHarmonyQimei: vi.fn(),
  setHarmonyQimei: vi.fn(),
  buildMobileDevicePb: vi.fn(({ seedHex, q36 }: { seedHex: string; q36?: string }) => ({
    devicePbHex: Buffer.from(`mob:${seedHex}`).toString('hex'),
    qimei36: q36 || (`ios${seedHex}`).slice(0, 36),
  })),
}))

vi.mock('../../../src/support/globalVars', () => ({
  DATA_DIR: '/nonexistent-legacy-data',
  getHostDataDir: () => dirs.hostDir,
  getInstanceDataDir: () => dirs.instanceDir,
  getDbDir: () => join(dirs.hostDir, 'database'),
  getTempDir: () => join(dirs.instanceDir, 'temp'),
}))

vi.mock('../../../src/native', () => ({
  getNativeAddon: () => nativeMock,
}))

import {
  _resetMachineGuidCacheForTest,
  getAccountGuidPath,
  getProtocolGuidPath,
  loadAccountGuidSync,
  loadMachineGuidSync,
  loadProtocolGuidSync,
  resolveInitialGuidSync,
  saveAccountGuidSync,
} from '../../../src/qqProtocol/direct-lib/machineGuid'
import { _resetMacosDeviceCacheForTest, getMacosDevice } from '../../../src/qqProtocol/direct-lib/macosDevice'
import { clearWatchDeviceCache, loadWatchDevice } from '../../../src/qqProtocol/direct-lib/watch/qimei'
import { _resetMobileDeviceCacheForTest, getMobileDevice } from '../../../src/qqProtocol/direct-lib/mobile/device'
import { getDeviceNameForGuid } from '../../../src/qqProtocol/direct-lib/appInfo'

describe('per-protocol and per-account device GUID & identity isolation', () => {
  let rootTmp = ''

  beforeEach(async () => {
    rootTmp = await fs.mkdtemp(join(tmpdir(), 'll-guid-iso-'))
    dirs.hostDir = join(rootTmp, 'host')
    dirs.instanceDir = join(rootTmp, 'instance-a')
    await fs.mkdir(dirs.hostDir, { recursive: true })
    await fs.mkdir(dirs.instanceDir, { recursive: true })
    _resetMachineGuidCacheForTest()
    _resetMacosDeviceCacheForTest()
    clearWatchDeviceCache()
    _resetMobileDeviceCacheForTest()
    vi.clearAllMocks()
  })

  afterEach(async () => {
    _resetMachineGuidCacheForTest()
    _resetMacosDeviceCacheForTest()
    clearWatchDeviceCache()
    _resetMobileDeviceCacheForTest()
    await fs.rm(rootTmp, { recursive: true, force: true })
  })

  it('gives every protocol a distinct, persistent GUID without touching legacy machine_guid.bin', () => {
    const legacy = Buffer.alloc(16, 0xaa)
    const legacyPath = join(dirs.hostDir, 'machine_guid.bin')
    const protocols: ProtocolId[] = ['linux', 'windows', 'macos', 'watch', 'ipad', 'iphone', 'harmonypad', 'harmony']
    // Seed legacy root machine_guid.bin (Docker/Android session key compatibility)
    loadMachineGuidSync(legacyPath)
    const rootBefore = loadMachineGuidSync(legacyPath)

    const seen = new Set<string>([rootBefore.toString('hex')])
    const firstPass = new Map<ProtocolId, string>()
    for (const p of protocols) {
      const g = loadProtocolGuidSync(p)
      expect(g.length).toBe(16)
      const hex = g.toString('hex')
      expect(seen.has(hex)).toBe(false)
      seen.add(hex)
      firstPass.set(p, hex)
    }

    // Reloading after clearing memory cache must return the exact same GUIDs (never a new device)
    _resetMachineGuidCacheForTest()
    for (const p of protocols) {
      expect(loadProtocolGuidSync(p).toString('hex')).toBe(firstPass.get(p))
    }
    expect(loadMachineGuidSync(legacyPath).equals(rootBefore)).toBe(true)
    expect(legacy.length).toBe(16)
  })

  it('isolates GUIDs per (protocol, uin) and keeps repeated logins on the same device', () => {
    const ipadA = loadAccountGuidSync('ipad', '100001')
    const ipadB = loadAccountGuidSync('ipad', '100002')
    const harmonyA = loadAccountGuidSync('harmony', '100001')
    const linuxA = loadAccountGuidSync('linux', '100001')

    const hexes = new Set([ipadA, ipadB, harmonyA, linuxA].map(b => b.toString('hex')))
    expect(hexes.size).toBe(4)

    // Repeated logins / restarts reuse the exact same GUID for each account
    _resetMachineGuidCacheForTest()
    expect(resolveInitialGuidSync('ipad', '100001').equals(ipadA)).toBe(true)
    expect(resolveInitialGuidSync('ipad', '100002').equals(ipadB)).toBe(true)
    expect(resolveInitialGuidSync('harmony', '100001').equals(harmonyA)).toBe(true)
    expect(resolveInitialGuidSync('linux', '100001').equals(linuxA)).toBe(true)

    // Device names follow each account's GUID instead of a single global file
    expect(getDeviceNameForGuid(ipadA)).toBe(`LuckyLillia-${ipadA.toString('hex').slice(0, 6)}`)
    expect(getDeviceNameForGuid(ipadB)).toBe(`LuckyLillia-${ipadB.toString('hex').slice(0, 6)}`)
    expect(getDeviceNameForGuid(ipadA)).not.toBe(getDeviceNameForGuid(ipadB))
  })

  it('separates per-instance protocol GUIDs across instances and does not rotate on saveAccountGuidSync', async () => {
    const instALinux = loadProtocolGuidSync('linux')
    // Binding account 200001 must persist the account file without rotating the instance GUID
    saveAccountGuidSync('linux', '200001', instALinux)
    _resetMachineGuidCacheForTest()
    expect(loadProtocolGuidSync('linux').equals(instALinux)).toBe(true)
    expect(loadAccountGuidSync('linux', '200001').equals(instALinux)).toBe(true)

    // Second instance gets its own distinct, stable Linux GUID
    dirs.instanceDir = join(rootTmp, 'instance-b')
    await fs.mkdir(dirs.instanceDir, { recursive: true })
    _resetMachineGuidCacheForTest()
    const instBLinux = loadProtocolGuidSync('linux')
    expect(instBLinux.equals(instALinux)).toBe(false)
    expect(getProtocolGuidPath('linux')).toContain('instance-b')
    expect(getAccountGuidPath('linux', '200001')).toContain('host')
  })

  it('migrates legacy qq-session GUIDs seamlessly so existing accounts never trigger new-device checks', async () => {
    const legacyLinuxGuid = '11223344556677889900aabbccddeeff'
    const legacyIpadGuid = 'ffeeddccbbaa00998877665544332211'
    await fs.writeFile(
      join(dirs.hostDir, 'qq-session-721011692.json'),
      JSON.stringify({ uin: '721011692', uid: 'u_1', guid: legacyLinuxGuid, savedAt: 1, enc: 'x' }),
    )
    await fs.writeFile(
      join(dirs.hostDir, 'qq-session-721011692-ipad.json'),
      JSON.stringify({ uin: '721011692', uid: 'u_1', guid: legacyIpadGuid, savedAt: 1, enc: 'x' }),
    )

    expect(loadAccountGuidSync('linux', '721011692').toString('hex')).toBe(legacyLinuxGuid)
    expect(loadAccountGuidSync('ipad', '721011692').toString('hex')).toBe(legacyIpadGuid)
  })

  it('isolates macOS, Watch, and Mobile device files per GUID and migrates matching legacy single files', async () => {
    const guidA = Buffer.alloc(16, 0x1a)
    const guidB = Buffer.alloc(16, 0x2b)
    const hexA = guidA.toString('hex')
    const hexB = guidB.toString('hex')

    // Legacy root machine_guid.bin == guidA + legacy macos_device.json -> migrated only for guidA
    await fs.writeFile(join(dirs.hostDir, 'machine_guid.bin'), guidA)
    await fs.writeFile(
      join(dirs.hostDir, 'macos_device.json'),
      JSON.stringify({ qimei36: 'legacy_mac_qimei_36_chars_0000000001', qua: 'V1_MAC_OLD', devicePbHex: 'dead' }),
    )
    const macA = await getMacosDevice('V1_MAC_NEW', guidA)
    const macB = await getMacosDevice('V1_MAC_NEW', guidB)
    expect(macA.qimei36).toBe('legacy_mac_qimei_36_chars_0000000001')
    expect(macB.qimei36).toBe(`mac${hexB}`.slice(0, 36))
    expect(nativeMock.getMacosQimei).toHaveBeenCalledTimes(1)

    // Legacy watch_device.json matching guidA -> migrated only for guidA, guidB registers separately
    await fs.writeFile(
      join(dirs.hostDir, 'watch_device.json'),
      JSON.stringify({
        guid: hexA,
        deviceName: 'LuckyLillia-legacy',
        qimei16: '0123456789abcdef',
        qimei36: 'legacy_watch_qimei_36_chars_00000001',
        deviceBlobClockNs: '1700000000000000123',
      }),
    )
    const watchA = await loadWatchDevice(guidA)
    const watchB = await loadWatchDevice(guidB)
    expect(watchA.qimei36).toBe('legacy_watch_qimei_36_chars_00000001')
    expect(watchB.qimei36).toBe(`wat${hexB}`.slice(0, 36))
    expect(nativeMock.getWatchQimei).toHaveBeenCalledTimes(1)

    // Legacy ipad_device.json matching guidA -> migrated only for guidA, guidB gets its own file
    await fs.writeFile(
      join(dirs.hostDir, 'ipad_device.json'),
      JSON.stringify({
        guid: hexA,
        qua: IPAD_PROFILE.qua,
        qimei36: 'legacy_ipad_qimei_36_chars_000000001',
        xwid: '',
        devicePbHex: '0a03120132',
        deviceName: 'LuckyLillia-oldipad',
        osVer: '18.5',
        model: 'iPad14,5',
      }),
    )
    const mobA = await getMobileDevice(IPAD_PROFILE, guidA)
    const mobB = await getMobileDevice(IPAD_PROFILE, guidB)
    expect(mobA.qimei36).toBe('legacy_ipad_qimei_36_chars_000000001')
    expect(mobB.qimei36).toBe(`ios${hexB}`.slice(0, 36))
    expect(mobA.devicePbHex).toBe('0a03120132')
    expect(mobB.devicePbHex).not.toBe(mobA.devicePbHex)
  })
})

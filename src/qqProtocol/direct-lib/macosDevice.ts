// Per-GUID macOS device identity (qimei36 + device_pb) stored under `<hostDataDir>/macos-devices/<guidHex>.json`.
// ESK / A2Establish / SA2 share the same device_pb derived from the session's GUID so QQ sees one consistent device.

import { promises as fs, existsSync, readFileSync } from 'node:fs'
import * as path from 'node:path'
import { getHostDataDir, DATA_DIR } from '../../support/globalVars'
import { getLogger } from '../../support/logger'
import { getNativeAddon } from '../../native'
import { loadProtocolGuidSync } from './machineGuid'

const logger = getLogger('macos-device')

interface MacosDeviceFile {
  guid?: string
  qimei36: string
  qua: string
  devicePbHex: string
}

export interface MacosDevice {
  qimei36: string
  devicePbHex: string
}

const cache = new Map<string, MacosDevice>()
const inflight = new Map<string, Promise<MacosDevice>>()

function defaultDeviceFile(seedHex: string): string {
  return path.join(getHostDataDir(), 'macos-devices', `${seedHex}.json`)
}

function readLegacyRootGuidHex(): string | null {
  try {
    const legacy = path.join(getHostDataDir(), 'machine_guid.bin')
    if (!existsSync(legacy)) return null
    const buf = readFileSync(legacy)
    return buf.length === 16 ? buf.toString('hex') : null
  } catch {
    return null
  }
}

async function readLegacyMacosDeviceIfMatching(seedHex: string): Promise<Partial<MacosDeviceFile> | null> {
  const candidates = [
    path.join(getHostDataDir(), 'macos_device.json'),
    path.join(DATA_DIR, 'macos_device.json'),
  ]
  const legacyGuidHex = readLegacyRootGuidHex()
  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(await fs.readFile(candidate, 'utf-8')) as Partial<MacosDeviceFile>
      if (!parsed.qimei36) continue
      const matchesGuid = parsed.guid
        ? parsed.guid.toLowerCase() === seedHex
        : (legacyGuidHex !== null && legacyGuidHex === seedHex)
      if (matchesGuid) return parsed
    } catch {
      // ignore missing/unreadable legacy files
    }
  }
  return null
}

async function readFileIfUsable(file: string, qua: string, seedHex: string): Promise<MacosDevice | null> {
  let raw: string
  try {
    raw = await fs.readFile(file, 'utf-8')
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e
    return null
  }
  let parsed: Partial<MacosDeviceFile>
  try {
    parsed = JSON.parse(raw)
  } catch {
    logger.warn(`[MacosDevice] ${file} 不是合法 JSON, 重新取号`)
    return null
  }
  if (!parsed.qimei36 || !parsed.devicePbHex) return null
  if (parsed.guid && parsed.guid.toLowerCase() !== seedHex) return null
  if (parsed.qua !== qua) {
    logger.info(`[MacosDevice] QUA 变了 (${parsed.qua} -> ${qua}), 重组 device_pb (qimei 复用)`)
    return null
  }
  return { qimei36: parsed.qimei36, devicePbHex: parsed.devicePbHex }
}

async function build(file: string, qua: string, seedHex: string, allowLegacyFallback: boolean): Promise<MacosDevice> {
  const proxy = getNativeAddon()
  if (typeof proxy.getMacosQimei !== 'function' || typeof proxy.buildMacosDevicePb !== 'function') {
    throw new Error('LuckyLillia.NTQQ.node 过旧 (缺 getMacosQimei / buildMacosDevicePb), 请重新 build 并 sync:plugin')
  }

  const cached = await readFileIfUsable(file, qua, seedHex)
  if (cached) return cached

  let qimei36 = ''
  try {
    const prev = JSON.parse(await fs.readFile(file, 'utf-8')) as Partial<MacosDeviceFile>
    if (prev.qimei36 && (!prev.guid || prev.guid.toLowerCase() === seedHex)) {
      qimei36 = prev.qimei36
    }
  } catch {
    // file missing or unreadable
  }
  if (!qimei36 && allowLegacyFallback) {
    const legacy = await readLegacyMacosDeviceIfMatching(seedHex)
    if (legacy?.qimei36) {
      qimei36 = legacy.qimei36
      logger.info(`[MacosDevice] migrated legacy qimei36 for ${seedHex.slice(0, 8)}`)
    }
  }
  if (!qimei36) {
    qimei36 = (await proxy.getMacosQimei({ seedHex, qua })).qimei36
    logger.info(`[MacosDevice] qimei 取号完成 (${qimei36})`)
  }

  const devicePbHex = proxy.buildMacosDevicePb({ seedHex, qua, q36: qimei36 })

  const out: MacosDeviceFile = { guid: seedHex, qimei36, qua, devicePbHex }
  await fs.mkdir(path.dirname(file), { recursive: true }).catch(() => {})
  await fs.writeFile(file, JSON.stringify(out, null, 2))
  logger.info(`[MacosDevice] device_pb ${devicePbHex.length / 2}B -> ${file}`)
  return { qimei36, devicePbHex }
}

/**
 * Load or register the macOS device identity for `guid`.
 * Accepts `(qua, guid?, filePath?)` or legacy `(qua, filePath)`.
 */
export async function getMacosDevice(
  qua: string,
  guidOrFilePath?: Buffer | string,
  explicitFilePath?: string,
): Promise<MacosDevice> {
  const guid = Buffer.isBuffer(guidOrFilePath) ? guidOrFilePath : loadProtocolGuidSync('macos')
  const seedHex = guid.toString('hex').toLowerCase()
  const customFile = typeof guidOrFilePath === 'string' ? guidOrFilePath : explicitFilePath
  const file = path.resolve(customFile ?? defaultDeviceFile(seedHex))
  const cacheKey = `${file}:${seedHex}:${qua}`

  const hit = cache.get(cacheKey)
  if (hit) return hit
  const pending = inflight.get(cacheKey)
  if (pending) return pending

  const job = build(file, qua, seedHex, !customFile)
    .then((d) => {
      cache.set(cacheKey, d)
      return d
    })
    .finally(() => {
      inflight.delete(cacheKey)
    })
  inflight.set(cacheKey, job)
  return job
}

export function _resetMacosDeviceCacheForTest(): void {
  cache.clear()
  inflight.clear()
}

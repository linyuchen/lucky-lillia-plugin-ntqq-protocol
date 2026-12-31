// Per-protocol, per-account 16B device GUID persistence:
//   - Account-bound GUID: `<hostDataDir>/devices/guid-<protocol>-<uin>.bin` (never deleted on logout/expiry)
//   - Per-instance protocol GUID (before UIN is known): `<instanceDataDir>/devices/guid-<protocol>.bin`
// Legacy `<hostDataDir>/machine_guid.bin` is preserved untouched for session.ts Docker/Android key derivation.

import { randomBytes } from 'node:crypto'
import {
  promises as fs,
  readFileSync,
  writeFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  renameSync,
  unlinkSync,
} from 'node:fs'
import * as path from 'node:path'
import { getHostDataDir, getInstanceDataDir } from '../../support/globalVars'
import { getLogger } from '../../support/logger'
import type { ProtocolId } from '../../support/utils/environment'

const logger = getLogger('machine-guid')

const defaultFile = () => path.join(getHostDataDir(), 'machine_guid.bin')
const accountDevicesDir = () => path.join(getHostDataDir(), 'devices')
const instanceDevicesDir = () => path.join(getInstanceDataDir(), 'devices')

const cache = new Map<string, Buffer>()

function sanitizeUin(uin: string): string {
  const clean = uin.trim()
  if (!/^\d+$/.test(clean)) {
    throw new Error(`Invalid UIN for device GUID: ${uin}`)
  }
  return clean
}

export function getAccountGuidPath(protocol: ProtocolId, uin: string): string {
  return path.join(accountDevicesDir(), `guid-${protocol}-${sanitizeUin(uin)}.bin`)
}

export function getProtocolGuidPath(protocol: ProtocolId): string {
  return path.join(instanceDevicesDir(), `guid-${protocol}.bin`)
}

function readValidGuidSync(resolved: string): Buffer | null {
  const cached = cache.get(resolved)
  if (cached) return cached
  if (!existsSync(resolved)) return null
  try {
    const buf = readFileSync(resolved)
    if (buf.length === 16) {
      cache.set(resolved, buf)
      return buf
    }
    const backup = `${resolved}.bad-${Date.now()}`
    try { renameSync(resolved, backup) } catch {}
    logger.warn(`[MachineGuid] ${resolved} length=${buf.length} (expect 16), backed up to ${backup}, regenerating`)
  } catch {
    return null
  }
  return null
}

function writeGuidSync(resolved: string, guid: Buffer): void {
  try { mkdirSync(path.dirname(resolved), { recursive: true }) } catch {}
  writeFileSync(resolved, guid)
  cache.set(resolved, Buffer.from(guid))
}

function readLegacySessionGuidSync(protocol: ProtocolId, uin: string): Buffer | null {
  const suffix = protocol === 'linux' ? '' : `-${protocol}`
  const file = path.join(getHostDataDir(), `qq-session-${uin}${suffix}.json`)
  if (!existsSync(file)) return null
  try {
    const parsed = JSON.parse(readFileSync(file, 'utf-8')) as { guid?: unknown }
    if (typeof parsed.guid === 'string' && /^[0-9a-f]{32}$/i.test(parsed.guid)) {
      return Buffer.from(parsed.guid, 'hex')
    }
  } catch {
    // ignore malformed session files
  }
  return null
}

function collectSessionGuidsSync(): Set<string> {
  const out = new Set<string>()
  const dir = getHostDataDir()
  let entries: string[]
  try {
    entries = readdirSync(dir)
  } catch {
    return out
  }
  for (const name of entries) {
    if (!/^qq-session-\d+(?:-(?:linux|windows|macos|watch|ipad|iphone|harmonypad|harmony))?\.json$/.test(name)) continue
    try {
      const parsed = JSON.parse(readFileSync(path.join(dir, name), 'utf-8')) as { guid?: unknown }
      if (typeof parsed.guid === 'string' && /^[0-9a-f]{32}$/i.test(parsed.guid)) {
        out.add(parsed.guid.toLowerCase())
      }
    } catch {
      // ignore malformed session files
    }
  }
  return out
}

function collectUsedGuidHexesSync(excludePath?: string): Set<string> {
  const excluded = excludePath ? path.resolve(excludePath) : ''
  const used = collectSessionGuidsSync()

  const root = path.resolve(defaultFile())
  if (root !== excluded && existsSync(root)) {
    try {
      const buf = readFileSync(root)
      if (buf.length === 16) used.add(buf.toString('hex'))
    } catch {}
  }

  const dirs = new Set([path.resolve(accountDevicesDir()), path.resolve(instanceDevicesDir())])
  for (const dir of dirs) {
    try {
      for (const name of readdirSync(dir)) {
        if (!/^guid-.*\.bin$/.test(name)) continue
        const full = path.resolve(path.join(dir, name))
        if (full === excluded) continue
        const buf = readValidGuidSync(full)
        if (buf) used.add(buf.toString('hex'))
      }
    } catch {
      // devices dir does not exist yet
    }
  }
  return used
}

function generateUniqueGuid(used: Set<string>): Buffer {
  for (let i = 0; i < 16; i++) {
    const candidate = randomBytes(16)
    if (!used.has(candidate.toString('hex'))) return candidate
  }
  return randomBytes(16)
}

/**
 * Load or initialize a persistent 16B GUID dedicated to `(protocol, uin)`.
 * Preserves an existing `qq-session` GUID when migrating legacy accounts so re-login stays on the same device.
 */
export function loadAccountGuidSync(protocol: ProtocolId, uin: string): Buffer {
  const cleanUin = sanitizeUin(uin)
  const resolved = path.resolve(getAccountGuidPath(protocol, cleanUin))
  const existing = readValidGuidSync(resolved)
  if (existing) return existing

  const legacySessionGuid = readLegacySessionGuidSync(protocol, cleanUin)
  if (legacySessionGuid) {
    writeGuidSync(resolved, legacySessionGuid)
    logger.info(`[MachineGuid] migrated session GUID for ${protocol}/${cleanUin} -> ${resolved}`)
    return legacySessionGuid
  }

  const used = collectUsedGuidHexesSync(resolved)
  const guid = generateUniqueGuid(used)
  writeGuidSync(resolved, guid)
  logger.info(`[MachineGuid] generated new 16B GUID for ${protocol}/${cleanUin} -> ${resolved}`)
  return guid
}

/** Persist a 16B GUID binding for `(protocol, uin)`. Never rotates the instance protocol GUID. */
export function saveAccountGuidSync(protocol: ProtocolId, uin: string, guid: Buffer): void {
  if (guid.length !== 16) throw new Error(`saveAccountGuidSync expected 16B, got ${guid.length}`)
  const resolved = path.resolve(getAccountGuidPath(protocol, uin))
  const existing = readValidGuidSync(resolved)
  if (existing && existing.equals(guid)) return
  writeGuidSync(resolved, guid)
}

/**
 * Load or initialize a stable per-instance, per-protocol 16B GUID used before the target UIN is known
 * (e.g. fresh QR login). Never rotated automatically so repeated logins stay on the same device.
 */
export function loadProtocolGuidSync(protocol: ProtocolId): Buffer {
  const resolved = path.resolve(getProtocolGuidPath(protocol))
  const existing = readValidGuidSync(resolved)
  if (existing) return existing

  const used = collectUsedGuidHexesSync(resolved)
  const guid = generateUniqueGuid(used)
  writeGuidSync(resolved, guid)
  logger.info(`[MachineGuid] generated new 16B GUID for ${protocol} -> ${resolved}`)
  return guid
}

/** Resolve the initial 16B GUID for `protocol`, scoped to `uin` when known. */
export function resolveInitialGuidSync(protocol: ProtocolId, uin?: string | null): Buffer {
  if (uin && /^\d+$/.test(uin.trim())) {
    return loadAccountGuidSync(protocol, uin.trim())
  }
  return loadProtocolGuidSync(protocol)
}

export async function loadMachineGuid(filePath: string = defaultFile()): Promise<Buffer> {
  const resolved = path.resolve(filePath)
  const cached = cache.get(resolved)
  if (cached) return cached
  try {
    const buf = await fs.readFile(resolved)
    if (buf.length === 16) {
      cache.set(resolved, buf)
      return buf
    }
    const backup = `${resolved}.bad-${Date.now()}`
    await fs.rename(resolved, backup).catch(() => {})
    logger.warn(`[MachineGuid] ${resolved} length=${buf.length} (expect 16), backed up to ${backup}, regenerating`)
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') {
      throw e
    }
  }
  const guid = randomBytes(16)
  await fs.mkdir(path.dirname(resolved), { recursive: true }).catch(() => {})
  await fs.writeFile(resolved, guid)
  logger.info(`[MachineGuid] generated new 16B GUID -> ${resolved}`)
  cache.set(resolved, guid)
  return guid
}

export function loadMachineGuidSync(filePath: string = defaultFile()): Buffer {
  const resolved = path.resolve(filePath)
  const existing = readValidGuidSync(resolved)
  if (existing) return existing
  const guid = randomBytes(16)
  writeGuidSync(resolved, guid)
  logger.info(`[MachineGuid] generated new 16B GUID -> ${resolved}`)
  return guid
}

/** Legacy helper kept for explicit file overrides and tests. */
export function overwriteMachineGuid(guid: Buffer, filePath: string = defaultFile()): void {
  if (guid.length !== 16) throw new Error(`overwriteMachineGuid expected 16B, got ${guid.length}`)
  writeGuidSync(path.resolve(filePath), guid)
}

export function deleteMachineGuid(filePath: string = defaultFile()): void {
  const resolved = path.resolve(filePath)
  try { unlinkSync(resolved) } catch {}
  cache.delete(resolved)
}

export function _resetMachineGuidCacheForTest(): void {
  cache.clear()
}

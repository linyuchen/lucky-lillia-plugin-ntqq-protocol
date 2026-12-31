import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { getHostDataDir } from '../../support/globalVars'

export interface SyncCursor {
  groupLastMsgTime: number
  c2cLastMsgTime: number
  c2cCookieHex?: string
  lastC2cCookieHex?: string
  updatedAt?: number
}

export function getSyncCursorFilePathForUin(uin: string): string {
  return join(getHostDataDir(), `qq-sync-cursor-${uin}.json`)
}

export function loadSyncCursor(uin?: string): SyncCursor | null {
  if (!uin || !/^\d+$/.test(uin)) return null
  const filePath = getSyncCursorFilePathForUin(uin)
  if (!existsSync(filePath)) return null
  try {
    const raw = readFileSync(filePath, 'utf-8')
    const parsed = JSON.parse(raw) as Partial<SyncCursor>
    const groupLastMsgTime = Number(parsed.groupLastMsgTime) || 0
    const c2cLastMsgTime = Number(parsed.c2cLastMsgTime) || 0
    const c2cCookieHex = typeof parsed.c2cCookieHex === 'string' && /^[0-9a-fA-F]*$/.test(parsed.c2cCookieHex)
      ? parsed.c2cCookieHex
      : ''
    const lastC2cCookieHex = typeof parsed.lastC2cCookieHex === 'string' && /^[0-9a-fA-F]*$/.test(parsed.lastC2cCookieHex)
      ? parsed.lastC2cCookieHex
      : ''
    if (!groupLastMsgTime && !c2cLastMsgTime && !c2cCookieHex) return null
    return {
      groupLastMsgTime,
      c2cLastMsgTime,
      c2cCookieHex,
      lastC2cCookieHex,
      updatedAt: Number(parsed.updatedAt) || 0,
    }
  } catch {
    return null
  }
}

export function saveSyncCursor(uin: string, cursor: SyncCursor): void {
  if (!uin || !/^\d+$/.test(uin)) return
  try {
    const existing = loadSyncCursor(uin)
    const merged: SyncCursor = {
      groupLastMsgTime: Math.max(existing?.groupLastMsgTime ?? 0, Math.floor(cursor.groupLastMsgTime || 0)),
      c2cLastMsgTime: Math.max(existing?.c2cLastMsgTime ?? 0, Math.floor(cursor.c2cLastMsgTime || 0)),
      c2cCookieHex: cursor.c2cCookieHex || existing?.c2cCookieHex || '',
      lastC2cCookieHex: cursor.lastC2cCookieHex || existing?.lastC2cCookieHex || '',
      updatedAt: Math.floor(Date.now() / 1000),
    }
    const filePath = getSyncCursorFilePathForUin(uin)
    mkdirSync(dirname(filePath), { recursive: true })
    writeFileSync(filePath, JSON.stringify(merged))
  } catch {
    // Best-effort persistence: SsoInfoSync still works without disk cursor
  }
}

export function deleteSyncCursor(uin: string): void {
  if (!uin || !/^\d+$/.test(uin)) return
  try { unlinkSync(getSyncCursorFilePathForUin(uin)) } catch {}
}

import { hasPermission } from '@/config/userRoles'
import { formatDateTime } from '@/lib/format'
import { mockCases } from '@/mocks/cases'
import { mockDocumentRequests } from '@/mocks/documentRequests'
import { mockBorrowings, mockEquipment } from '@/mocks/equipment'
import { mockChangeRequests, mockHouseholds, mockRegistrations, mockResidents } from '@/mocks/residents'
import { mockUsers } from '@/mocks/users'
import type { User } from '@/types/auth'
import { audit } from './auditService'
import { allFiles } from './fileStore'
import { ServiceError } from './mockApi'

/**
 * ON-DEMAND BACKUP to one file that can be copied to a flash drive.
 *
 * Holds every record table, the settings and activity log saved on this device, and the
 * uploaded files. It is locked with a password (AES-256, key from PBKDF2), because it holds
 * residents' personal information and flash drives get lost. Passwords, reset links and
 * sign-in sessions are never included.
 *
 * Prototype limit: it copies what THIS browser holds. With the database, the same button
 * should ask the server for a full database dump instead.
 */
const FORMAT = 'bmis-backup'
const NEVER = ['bmis.credentials', 'bmis.session', 'bmis.sessionEpoch', 'bmis.resetTokens', 'bmis.resetRequests', 'bmis.resetRate', 'bmis.failedSignIns', 'bmis.passwordChanges', 'bmis.emailLog', 'bmis.idempotency', 'bmis.cookieConsent', 'bmis.demo.seeding']
const LAST = 'bmis.lastBackup'
const ROUNDS = 310_000

export interface BackupSummary { createdAt: string; createdBy: string; counts: [string, number][] }
interface Payload { summary: BackupSummary; tables: Record<string, unknown[]>; settings: Record<string, string>; files: { path: string; type: string; data: string }[] }

export const lastBackup = (): { at: string; file: string } | null => { try { return JSON.parse(localStorage.getItem(LAST) ?? 'null') } catch { return null } }

const toB64 = (b: Uint8Array) => { let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s) }
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
async function keyFrom(password: string, salt: Uint8Array<ArrayBuffer>) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ROUNDS, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}

export function backupPasswordError(password: string, again: string): string | null {
  if (password.length < 12) return 'Use at least 12 characters.'
  return password === again ? null : 'Passwords do not match.'
}

export async function createBackup(password: string, by: User): Promise<{ blob: Blob; name: string; summary: BackupSummary }> {
  if (!hasPermission(by, 'system.health')) throw new ServiceError('forbidden', 'Only the System Administrator can make a backup.')
  if (password.length < 12) throw new ServiceError('password', 'Use at least 12 characters.')
  const tables: Record<string, unknown[]> = {
    users: mockUsers, residents: mockResidents, households: mockHouseholds, registrations: mockRegistrations, record_update_requests: mockChangeRequests,
    document_requests: mockDocumentRequests, cases: mockCases, equipment: mockEquipment, borrowings: mockBorrowings,
  }
  const settings: Record<string, string> = {}
  for (const k of Object.keys(localStorage)) if (k.startsWith('bmis.') && !k.startsWith('bmis.draft.') && !NEVER.includes(k)) settings[k] = localStorage.getItem(k)!
  const stored = await allFiles()
  const files = await Promise.all(stored.map(async (f) => ({ path: f.path, type: f.blob.type, data: toB64(new Uint8Array(await f.blob.arrayBuffer())) })))
  const at = new Date()
  const summary: BackupSummary = {
    createdAt: at.toISOString(), createdBy: by.fullName,
    counts: [['User accounts', tables.users.length], ['Residents', tables.residents.length], ['Households', tables.households.length], ['Registrations', tables.registrations.length], ['Document requests', tables.document_requests.length], ['Cases', tables.cases.length], ['Equipment', tables.equipment.length], ['Borrowings', tables.borrowings.length], ['Uploaded files', files.length]],
  }
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const plain = new TextEncoder().encode(JSON.stringify({ summary, tables, settings, files } satisfies Payload))
  const locked = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyFrom(password, salt), plain))
  const blob = new Blob([JSON.stringify({ format: FORMAT, version: 1, createdAt: summary.createdAt, rounds: ROUNDS, salt: toB64(salt), iv: toB64(iv), data: toB64(locked) })], { type: 'application/json' })
  const stamp = at.toLocaleString('sv-SE', { timeZone: 'Asia/Manila' }).replace(' ', '-').replace(/:/g, '').slice(0, 15)
  const name = `bmis-backup-${stamp}.bmis`
  localStorage.setItem(LAST, JSON.stringify({ at: summary.createdAt, file: name }))
  audit(by, 'Backup file created', 'System', name)
  return { blob, name, summary }
}

/** Opens a backup file with its password and reports what is inside. Changes nothing. */
export async function checkBackup(file: Blob, password: string, by: User): Promise<BackupSummary> {
  if (!hasPermission(by, 'system.health')) throw new ServiceError('forbidden', 'Only the System Administrator can open a backup.')
  let box: { format?: string; salt: string; iv: string; data: string }
  try { box = JSON.parse(await file.text()) } catch { throw new ServiceError('format', 'This is not a BMIS backup file.') }
  if (box.format !== FORMAT) throw new ServiceError('format', 'This is not a BMIS backup file.')
  try {
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(box.iv) }, await keyFrom(password, fromB64(box.salt)), fromB64(box.data))
    const p = JSON.parse(new TextDecoder().decode(plain)) as Payload
    audit(by, 'Backup file checked', 'System', formatDateTime(p.summary.createdAt))
    return p.summary
  } catch { throw new ServiceError('open', 'Wrong password, or the file is damaged.') }
}

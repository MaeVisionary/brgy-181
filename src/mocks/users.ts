import { OFFICIALS } from '@/config/barangay'
import { accountNumber, personnelNumber } from '@/lib/ids'
import type { RoleId, User } from '@/types/auth'
import { DEMO_RESIDENT_ID, SAMPLE_IDS } from './residents'
import { isoDaysAgo } from './random'

/**
 * PROTOTYPE ACCOUNTS. Officials use the names in the study (§1.1). The Property
 * Custodian, System Administrator and other personnel have no documented names,
 * so only the position is shown; the administrator can set a name later.
 * The resident account is a fictional sample person.
 * No passwords exist in the frontend; sign-in will be verified by the backend.
 */

const roleOf: Record<string, RoleId> = {
  'Barangay Chairman': 'chairman',
  'Barangay Secretary': 'secretary',
  'Barangay Kagawad': 'kagawad',
}

// Position accounts: the username, email, account number and role belong to the POSITION and stay the
// same when the officeholder changes (see handOverAccount in userService).
const usernames: Record<string, string> = {
  'usr-chair': 'chairman',
  'usr-sec': 'secretary',
  'usr-kag-1': 'kagawad1',
  'usr-kag-2': 'kagawad2',
  'usr-kag-3': 'kagawad3',
  'usr-kag-4': 'kagawad4',
  'usr-kag-5': 'kagawad5',
  'usr-kag-6': 'kagawad6',
  'usr-kag-7': 'kagawad7',
}

const officialUsers: User[] = OFFICIALS.filter((o) => o.userId).map((o, i) => ({
  id: o.userId!,
  username: usernames[o.userId!],
  fullName: o.name,
  position: o.position,
  roleId: roleOf[o.position],
  email: `${usernames[o.userId!]}@brgy181.test`,
  status: 'active',
  lastLoginAt: isoDaysAgo(i % 4, 8 + (i % 3)),
}))

export const mockUsers: User[] = [
  ...officialUsers,
  {
    id: 'usr-cust', username: 'custodian', fullName: 'Property Custodian', position: 'Property Custodian',
    roleId: 'property_custodian', email: 'custodian@brgy181.test', status: 'active', lastLoginAt: isoDaysAgo(2, 9),
  },
  {
    id: 'usr-admin', username: 'admin', fullName: 'System Administrator', position: 'System Administrator',
    roleId: 'system_admin', email: 'admin@brgy181.test', status: 'active', lastLoginAt: isoDaysAgo(0, 7),
  },
  {
    id: 'usr-res', username: 'maria.dizon', fullName: 'Maria Clara Dizon', position: 'Resident',
    roleId: 'resident', email: 'maria.dizon@example.test', status: 'active', residentId: DEMO_RESIDENT_ID,
    lastLoginAt: isoDaysAgo(3, 19),
  },
  // Demo resident accounts (synthetic people from the sample resident list), so records they send can be seen from both sides.
  {
    id: 'usr-res-daniel', username: 'daniel.garcia', fullName: 'Daniel Garcia', position: 'Resident',
    roleId: 'resident', email: 'daniel.garcia@example.test', status: 'active', residentId: SAMPLE_IDS.danielGarcia,
    lastLoginAt: isoDaysAgo(1, 8),
  },
  {
    id: 'usr-res-lourdes', username: 'lourdes.santos', fullName: 'Lourdes Santos', position: 'Resident',
    roleId: 'resident', email: 'lourdes.santos@example.test', status: 'active', residentId: SAMPLE_IDS.lourdesSantos,
    lastLoginAt: isoDaysAgo(2, 17),
  },
  {
    id: 'usr-inactive', username: 'former.clerk', fullName: 'Deactivated account', position: 'Former personnel',
    roleId: 'secretary', email: 'former@brgy181.test', status: 'inactive',
  },
]

// Human-readable numbers: residents' logins get ACC-, Barangay Personnel get EMP- (never the resident number).
{
  let acc = 0
  let emp = 0
  for (const u of mockUsers) u.accountNo = u.roleId === 'resident' ? accountNumber(++acc) : personnelNumber(++emp)
}

export const userById = (id: string) => mockUsers.find((u) => u.id === id)

// ── Account changes kept on this device (prototype persistence) ─────────
//
// Personnel accounts added by the administrator, and changes made to any
// account (status, name, e-mail after a verified recovery, role, extra
// permissions), are saved here so they survive a reload. Passwords are not
// kept here (see credentialStore). The backend replaces this.
const ACC_KEY = 'bmis.accountStore'
type Kept = Pick<User, 'email' | 'status' | 'fullName' | 'roleId' | 'position' | 'extraPermissions' | 'archivedAt' | 'archivedBy' | 'terms'>
interface AccountStore { added: User[]; changes: Record<string, Kept> }
const readStore = (): AccountStore => { try { return { added: [], changes: {}, ...JSON.parse(localStorage.getItem(ACC_KEY) ?? '{}') } } catch { return { added: [], changes: {} } } }

/** Saves an added account, or the current state of an existing one. Call after changing it. */
export function rememberAccount(u: User, added = false) {
  const s = readStore()
  if (added) s.added = [...s.added.filter((x) => x.id !== u.id), u]
  else if (s.added.some((x) => x.id === u.id)) s.added = s.added.map((x) => (x.id === u.id ? u : x))
  else s.changes[u.id] = { email: u.email, status: u.status, fullName: u.fullName, roleId: u.roleId, position: u.position, extraPermissions: u.extraPermissions, archivedAt: u.archivedAt, archivedBy: u.archivedBy, terms: u.terms }
  try { localStorage.setItem(ACC_KEY, JSON.stringify(s)) } catch { /* storage full or blocked */ }
}

/** Applies saved changes (runs on load, and again after registered accounts are restored). */
export function applyAccountChanges() {
  const s = readStore()
  for (const u of s.added) if (!mockUsers.some((x) => x.id === u.id)) mockUsers.push(u)
  for (const [id, c] of Object.entries(s.changes)) { const u = mockUsers.find((x) => x.id === id); if (u) Object.assign(u, c) }
  // The current officeholder's name is used everywhere the official is named (printed records, homepage, lists).
  for (const u of mockUsers) if (u.terms?.length) syncOfficial(u)
}

/** Puts the current officeholder's name on the official list entry of this account. */
export function syncOfficial(u: User) {
  const o = OFFICIALS.find((x) => x.userId === u.id)
  if (!o || o.name === u.fullName) return
  o.name = u.fullName
  if (o.nameOnDocuments) o.nameOnDocuments = o.position === 'Barangay Chairman' ? `Hon. ${u.fullName.toUpperCase()}` : u.fullName.toUpperCase()
}

/** Who held the account at a given time, so old records keep the name of the person who acted. */
export function nameAt(userId: string | undefined, at?: string): string | undefined {
  const u = mockUsers.find((x) => x.id === userId)
  if (!u) return undefined
  if (!at || !u.terms?.length) return u.fullName
  return u.terms.find((t) => (!t.from || t.from <= at) && (!t.to || at < t.to))?.name ?? u.fullName
}
applyAccountChanges()

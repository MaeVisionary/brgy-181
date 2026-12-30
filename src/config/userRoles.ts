import type { Permission, RoleId, User } from '@/types/auth'
import { DEFAULT_ROLE_ORDER, ROLES, ROLE_PERMISSIONS } from './permissions'

/**
 * USERS, ROLES AND USER_ROLES.
 *
 * Three separate things, the same way the database will hold them
 * (docs/supabase/user_roles.sql):
 *   user       one account (src/mocks/users.ts). Its main role decides its portal and first dashboard.
 *   role       a named set of permissions: the built-in roles, and custom roles the administrator adds.
 *   user_roles one row per role given to an account, with who gave it and when. Rows are ended, never erased.
 *
 * An account's permissions = its main role + every active user_roles row + permissions
 * added to the account itself. Every service asks hasPermission(), so a second role works
 * everywhere at once. Prototype storage: this browser.
 */
export type CustomRoleId = `role-${string}`
export type RoleKey = RoleId | CustomRoleId

export interface CustomRole {
  id: CustomRoleId
  name: string
  description: string
  permissions: Permission[]
  createdAt: string
  createdBy: string
  /** Set when the role is archived (kept on record, can no longer be given). */
  archivedAt?: string
  archivedBy?: string
}
export interface UserRole {
  id: string
  userId: string
  roleId: RoleKey
  assignedAt: string
  assignedBy: string
  endedAt?: string
  endedBy?: string
}

const ROLE_KEY = 'bmis.customRoles'
const USER_ROLE_KEY = 'bmis.userRoles'
const read = <T,>(k: string): T[] => { try { const v = JSON.parse(localStorage.getItem(k) ?? '[]'); return Array.isArray(v) ? (v as T[]) : [] } catch { return [] } }

const roles: CustomRole[] = read<CustomRole>(ROLE_KEY)
const rows: UserRole[] = read<UserRole>(USER_ROLE_KEY)

export const isCustomRole = (k: string): k is CustomRoleId => k.startsWith('role-')
export const customRoles = (opts: { archived?: boolean } = {}): CustomRole[] => roles.filter((r) => opts.archived || !r.archivedAt)
export const customRole = (id: string) => roles.find((r) => r.id === id)
export const roleName = (k: RoleKey | string): string => (isCustomRole(k) ? customRole(k)?.name ?? 'Removed role' : ROLES[k as RoleId]?.name ?? k)
export const permissionsOfRole = (k: RoleKey): readonly Permission[] => (isCustomRole(k) ? (customRole(k)?.archivedAt ? [] : customRole(k)?.permissions ?? []) : ROLE_PERMISSIONS[k] ?? [])

/** Built-in roles that can be added to another account. The Chairman, administrator and resident roles stay on their own accounts. */
export const ADDABLE_BUILT_IN: RoleId[] = ['secretary', 'kagawad', 'property_custodian']
/** Only Barangay Personnel can hold more than one role. */
export const canHoldRoles = (u: Pick<User, 'roleId'>) => u.roleId !== 'resident' && u.roleId !== 'system_admin'
/**
 * Built-in roles that must not be on one account: under the Local Government Code
 * (RA 7160, Sec. 394) a member of the Sangguniang Barangay cannot be the Barangay Secretary.
 */
export function roleConflict(u: Pick<User, 'roleId'>, keys: readonly RoleKey[]): string | null {
  const all = new Set<string>([u.roleId, ...keys])
  return all.has('secretary') && (all.has('kagawad') || all.has('chairman')) ? 'The Barangay Secretary cannot also be the Chairman or a Kagawad (RA 7160, Sec. 394).' : null
}

export const activeUserRoles = (userId: string) => rows.filter((r) => r.userId === userId && !r.endedAt)
export const userRoleHistory = (userId: string) => rows.filter((r) => r.userId === userId).sort((a, b) => b.assignedAt.localeCompare(a.assignedAt))
/** Roles on top of the main role. */
export const addedRolesOf = (u: User): RoleKey[] => (canHoldRoles(u) ? activeUserRoles(u.id).map((r) => r.roleId).filter((k) => k !== u.roleId && (!isCustomRole(k) || !customRole(k)?.archivedAt)) : [])
/** Every role of the account, main role first. */
export const rolesOf = (u: User): RoleKey[] => [u.roleId, ...addedRolesOf(u)]
export const builtInRolesOf = (u: User): RoleId[] => rolesOf(u).filter((k): k is RoleId => !isCustomRole(k)).sort((a, b) => (a === u.roleId ? -1 : b === u.roleId ? 1 : DEFAULT_ROLE_ORDER.indexOf(a) - DEFAULT_ROLE_ORDER.indexOf(b)))
export const hasAnyRole = (u: User, keys: readonly string[]) => rolesOf(u).some((k) => keys.includes(k))
export const roleNames = (u: User) => rolesOf(u).map(roleName)

export const permissionsOf = (u: User): Set<Permission> => new Set([...rolesOf(u).flatMap((k) => [...permissionsOfRole(k)]), ...(u.extraPermissions ?? [])])
/** THE permission check used by every service. */
export const hasPermission = (u: User, p: string): boolean => rolesOf(u).some((k) => (permissionsOfRole(k) as readonly string[]).includes(p)) || !!(u.extraPermissions as readonly string[] | undefined)?.includes(p)

// ── Writes (called by userService only, after its own checks) ─────────
const save = () => {
  localStorage.setItem(ROLE_KEY, JSON.stringify(roles))
  localStorage.setItem(USER_ROLE_KEY, JSON.stringify(rows))
  window.dispatchEvent(new Event('bmis:roles-changed'))
}
export function putCustomRole(r: CustomRole) {
  const i = roles.findIndex((x) => x.id === r.id)
  if (i === -1) roles.push(r); else roles[i] = r
  save()
}
/** Makes the account's added roles exactly `keys`: new rows are added, dropped ones are ended (kept for the record). */
export function writeUserRoles(userId: string, keys: readonly RoleKey[], byUserId: string) {
  const at = new Date().toISOString()
  for (const r of activeUserRoles(userId)) if (!keys.includes(r.roleId)) { r.endedAt = at; r.endedBy = byUserId }
  const have = activeUserRoles(userId).map((r) => r.roleId)
  for (const k of keys) if (!have.includes(k)) rows.push({ id: `ur-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, userId, roleId: k, assignedAt: at, assignedBy: byUserId })
  save()
}
export const holdersOf = (id: RoleKey): string[] => [...new Set(rows.filter((r) => r.roleId === id && !r.endedAt).map((r) => r.userId))]
export const roleSnapshot = () => JSON.stringify({ roles, rows })
export function restoreRoleSnapshot(s: string) {
  const v = JSON.parse(s) as { roles: CustomRole[]; rows: UserRole[] }
  roles.splice(0, roles.length, ...v.roles)
  rows.splice(0, rows.length, ...v.rows)
  save()
}

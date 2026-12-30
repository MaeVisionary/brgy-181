import { addedRolesOf, canHoldRoles, customRole, customRoles, hasPermission, holdersOf, isCustomRole, permissionsOfRole, putCustomRole, restoreRoleSnapshot, roleConflict, roleName, roleSnapshot, writeUserRoles, ADDABLE_BUILT_IN, type CustomRole, type CustomRoleId, type RoleKey } from '@/config/userRoles'
import { EDITABLE_ROLES, GRANTABLE_ROLES, GRANTABLE_STAFF_PERMISSIONS, PERMISSION_GROUPS, PERMISSION_LABELS, ROLES, ROLE_PERMISSIONS, writeRolePermissions } from '@/config/permissions'
import { mockUsers, rememberAccount, syncOfficial } from '@/mocks/users'
import type { Permission, RoleId, User } from '@/types/auth'
import { audit } from './auditService'
import { endSessionsFor, hashPassword, setCredential } from './credentialStore'
import { sendResetLinkFor } from './passwordResetService'
import { ServiceError, mockRequest } from './mockApi'
import { consumeChallenge } from './stepUp'
import { mockNotifications } from '@/mocks/notifications'
import { personnelNumber } from '@/lib/ids'

/** Account administration (FR3). Simulated in memory; the backend must enforce it. */

const requireAdmin = (by: User) => {
  if (by.roleId !== 'system_admin') throw new ServiceError('forbidden', 'Only the System Administrator can manage accounts.')
}

export function listUsers(): Promise<User[]> {
  return mockRequest(() => mockUsers)
}

export function setStatus(id: string, status: 'active' | 'inactive', by: User): Promise<User> {
  return mockRequest(() => {
    requireAdmin(by)
    const u = mockUsers.find((x) => x.id === id)
    if (!u) throw new ServiceError('not_found', 'Account not found.')
    if (u.id === by.id) throw new ServiceError('self', 'You cannot deactivate your own account.')
    if (u.archivedAt) throw new ServiceError('archived', 'This account is archived. Restore it first.')
    u.status = status
    rememberAccount(u)
    audit(by, status === 'active' ? 'Activated account' : 'Deactivated account', 'User accounts', u.username)
    return u
  })
}

/**
 * Archive an account: it cannot sign in and leaves the normal lists, but the account, its number and
 * everything it did stay on record. Accounts are never erased; an archived one can be restored.
 */
export function setArchived(id: string, archived: boolean, reason: string, by: User): Promise<User> {
  return mockRequest(() => {
    requireAdmin(by)
    const u = mockUsers.find((x) => x.id === id)
    if (!u) throw new ServiceError('not_found', 'Account not found.')
    if (u.id === by.id) throw new ServiceError('self', 'You cannot archive your own account.')
    if (archived === !!u.archivedAt) throw new ServiceError('same', archived ? 'This account is already archived.' : 'This account is not archived.')
    needReason(reason)
    if (archived) {
      if (isPositionAccount(u)) throw new ServiceError('position', 'This account belongs to a barangay position and is kept for the next officeholder. Use "Change officeholder" instead.')
      u.archivedAt = new Date().toISOString(); u.archivedBy = by.id; u.status = 'inactive'
    } else {
      if (mockUsers.some((x) => x.id !== u.id && !x.archivedAt && (x.username === u.username || x.email === u.email))) throw new ServiceError('taken', 'Another account now uses this username or email, so this one cannot be restored.')
      // Restored accounts come back switched off; activating is a separate decision.
      u.archivedAt = undefined; u.archivedBy = undefined
    }
    rememberAccount(u)
    audit(by, archived ? 'Archived account' : 'Restored account', 'User accounts', `${u.username} · ${reason.trim()}`)
    return u
  })
}

// ── Position accounts ─────────────────────────────────────────────────

/** Accounts that belong to a barangay position (elected or appointed officials, Property Custodian), not to a person. */
export const isPositionAccount = (u: User) => ['chairman', 'secretary', 'kagawad', 'property_custodian'].includes(u.roleId) && !u.id.startsWith('usr-reg-') && !!u.accountNo

/**
 * A new person takes over a position. The account stays exactly as it is (username, email, account
 * number, role, records); only the password changes: the old one stops working at once, anyone signed
 * in is signed out, and a link to choose a new password goes to the position's email. The
 * officeholder's name is recorded with dates, so earlier records still show who acted then.
 */
export async function handOverAccount(id: string, newName: string, reason: string, by: User): Promise<User> {
  requireAdmin(by)
  const u = mockUsers.find((x) => x.id === id)
  if (!u) throw new ServiceError('not_found', 'Account not found.')
  if (u.id === by.id) throw new ServiceError('self', 'You cannot hand over your own account here.')
  if (!isPositionAccount(u) || u.archivedAt) throw new ServiceError('position', 'Only position accounts can be handed over.')
  const name = newName.trim().replace(/\s+/g, ' ')
  if (name.length < 5 || !name.includes(' ')) throw new ServiceError('name', 'Enter the first and last name of the new officeholder.')
  if (name.toLowerCase() === u.fullName.toLowerCase()) throw new ServiceError('same', 'This person already holds the position.')
  needReason(reason)
  const locked = await hashPassword(u.id, `${crypto.randomUUID()}${crypto.randomUUID()}`)
  await mockRequest(() => {
    const at = new Date().toISOString()
    const past = u.terms?.length ? u.terms : [{ name: u.fullName }]
    u.terms = [...past.map((t, i) => (i === past.length - 1 ? { ...t, to: at } : t)), { name, from: at, recordedBy: by.id, reason: reason.trim() }]
    const before = u.fullName
    u.fullName = name
    u.status = 'active'
    syncOfficial(u)
    rememberAccount(u, mockAdded(u))
    // Nobody knows this password, so the previous officeholder can no longer sign in.
    setCredential(u.id, { hash: locked, mustChange: true, updatedAt: at })
    endSessionsFor(u.id)
    audit(by, 'Officeholder changed', 'User accounts', `${u.username} · ${before} to ${name} · ${reason.trim()}`)
  })
  await sendResetLinkFor(u.id, by, 'setup')
  return u
}
/** Accounts created by the administrator are saved whole; the rest are saved as changes. */
const mockAdded = (u: User) => !!u.createdAt

/** Only positions without a documented name (Property Custodian, administrator, personnel) are renamable. */
export function setDisplayName(id: string, fullName: string, by: User): Promise<User> {
  return mockRequest(() => {
    requireAdmin(by)
    const u = mockUsers.find((x) => x.id === id)
    if (!u) throw new ServiceError('not_found', 'Account not found.')
    if (!['property_custodian', 'system_admin', 'staff'].includes(u.roleId)) throw new ServiceError('official', 'Officials\' names come from the barangay records and are not edited here.')
    if (!fullName.trim()) throw new ServiceError('invalid', 'Enter a name.')
    u.fullName = fullName.trim()
    rememberAccount(u)
    audit(by, 'Updated account name', 'User accounts', u.username)
    return u
  })
}

function notifyAccounts(userIds: string[], title: string, body: string, link = '/account') {
  const now = new Date().toISOString()
  for (const userId of new Set(userIds)) mockNotifications.push({ id: `ntf-${Math.random().toString(36).slice(2, 9)}`, userId, category: 'system', title, body, createdAt: now, read: false, link })
  window.dispatchEvent(new Event('bmis:notifications-changed'))
}

const needReason = (reason: string) => {
  if (reason.trim().length < 5) throw new ServiceError('reason', 'Give the reason for this change.')
}

/** Roles a new Barangay Personnel account can be created for. Residents get accounts by registering. */
export const CREATABLE_ROLES: RoleId[] = ['kagawad', 'property_custodian']


export interface NewPersonnelAccount { fullName: string; username: string; email: string; contactNo?: string; roleId: RoleId; officialId?: string }

/** Field-by-field problems (empty object when the input is valid). Same rules on screen and here. */
export function newAccountErrors(i: NewPersonnelAccount): Partial<Record<keyof NewPersonnelAccount, string>> {
  const e: Partial<Record<keyof NewPersonnelAccount, string>> = {}
  const taken = (v: string) => mockUsers.some((u) => !u.archivedAt && (u.username.toLowerCase() === v || u.email.toLowerCase() === v))
  if (!i.fullName.trim()) e.fullName = 'Please enter the full name.'
  const un = i.username.trim().toLowerCase()
  if (!un) e.username = 'Please enter a username.'
  else if (!/^[a-z0-9._-]{4,30}$/.test(un)) e.username = 'Use 4 to 30 letters, numbers, dots, dashes or underscores, with no spaces.'
  else if (taken(un)) e.username = 'This username is already used by another account.'
  const em = i.email.trim().toLowerCase()
  if (!em) e.email = 'Please enter an email address.'
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) e.email = 'Please enter a valid email address, for example name@example.com.'
  else if (taken(em)) e.email = 'This email address is already used by another account.'
  if (i.contactNo && !/^09\d{9}$/.test(i.contactNo.replace(/[\s-]/g, ''))) e.contactNo = 'Please enter an 11-digit mobile number starting with 09, or leave it empty.'
  if (!CREATABLE_ROLES.includes(i.roleId)) e.roleId = 'Choose a position.'
  return e
}

/** Creates a Barangay Personnel account. No password is set: the person gets a single-use setup link by e-mail. */
export async function createPersonnelAccount(i: NewPersonnelAccount, by: User): Promise<{ user: User }> {
  requireAdmin(by)
  const errs = newAccountErrors(i)
  if (Object.keys(errs).length) throw new ServiceError('invalid', Object.values(errs)[0]!)
  const id = `usr-${Date.now().toString(36)}`
  const created = await mockRequest(() => {
    const seq = mockUsers.map((u) => Number(u.accountNo?.match(/^EMP-181-(\d+)$/)?.[1] ?? 0)).reduce((a, b) => Math.max(a, b), 0) + 1
    const user: User = {
      id, username: i.username.trim().toLowerCase(), fullName: i.fullName.trim(), position: ROLES[i.roleId].name, roleId: i.roleId, email: i.email.trim().toLowerCase(),
      status: 'active', accountNo: personnelNumber(seq), createdAt: new Date().toISOString(), contactNo: i.contactNo?.replace(/[\s-]/g, '') || undefined,
    }
    mockUsers.push(user)
    rememberAccount(user, true)
    audit(by, 'Created account', 'User accounts', `${user.username} · ${ROLES[user.roleId].name}`)
    return user
  })
  await sendResetLinkFor(created.id, by, 'setup')
  return { user: created }
}

/** Personnel positions the administrator may assign (elected officials keep their role). */
export const ASSIGNABLE_ROLES: RoleId[] = ['property_custodian']

// ── Two-person approval for access changes ───────────────────────────
//
// Every role or permission change is a REQUEST: the initiating administrator
// confirms it (reason + password), then a second person approves it with
// their own confirmation before anything changes. Policy (not editable here):
// the approver is another System Administrator or the Barangay Chairman, never
// the initiator and never the account being changed. Requests expire after
// 24 hours. All steps are audited and both sides are notified.
//
// PROTOTYPE LIMIT: enforced in this service only. The same rules are written
// for the database in docs/supabase/security.sql (not yet connected).

export type ChangeKind = 'role-permissions' | 'account-role' | 'account-permissions' | 'account-roles'
export type RequestStatus = 'pending' | 'approved' | 'rejected' | 'cancelled' | 'expired'

export interface AccessRequest {
  id: string
  ref: string
  kind: ChangeKind
  payload: { changes?: RoleChange[]; id?: string; roleId?: RoleId; perms?: Permission[]; roles?: RoleKey[] }
  /** Human-readable before/after rows, captured when requested. */
  rows: [string, boolean | string, boolean | string][]
  /** Account(s) whose access changes. */
  affectedUserIds: string[]
  title: string
  reason: string
  initiatorId: string
  createdAt: string
  expiresAt: string
  status: RequestStatus
  decidedBy?: string
  decidedAt?: string
  decisionReason?: string
}

const REQ_KEY = 'bmis.accessRequests'
const REQUEST_TTL_MS = 24 * 3600_000
const readRequests = (): AccessRequest[] => {
  try {
    return JSON.parse(localStorage.getItem(REQ_KEY) ?? '[]') as AccessRequest[]
  } catch {
    return []
  }
}
const writeRequests = (list: AccessRequest[]) => localStorage.setItem(REQ_KEY, JSON.stringify(list))

/** Who may act as the second person (policy). */
export const canApproveAccess = (u: User) => u.status === 'active' && (u.roleId === 'system_admin' || u.roleId === 'chairman')
/**
 * DEMO DATA ONLY (src/demo/seedDemo.ts): files an access-change REQUEST without the
 * initiator's password step, so the approval queue has an example. Nothing changes
 * until a second person approves it with their own password.
 */
export function demoAccessRequest(userId: string, perms: Permission[], reason: string, by: User): AccessRequest {
  const u = mockUsers.find((x) => x.id === userId)
  if (!u || !GRANTABLE_ROLES.includes(u.roleId)) throw new ServiceError('invalid', 'Not a grantable account.')
  const before = u.extraPermissions ?? []
  const next = [...new Set([...before, ...perms])].filter((p) => GRANTABLE_STAFF_PERMISSIONS.includes(p)).sort()
  const rows: AccessRequest['rows'] = GRANTABLE_STAFF_PERMISSIONS.filter((p) => before.includes(p) !== next.includes(p)).map((p) => [PERMISSION_LABELS[p], before.includes(p), next.includes(p)])
  return createRequest('account-permissions', { id: userId, perms: next }, rows, [u.id], `Access for ${u.fullName}`, reason, by)
}

const approvers = (except: string[]) => mockUsers.filter((u) => canApproveAccess(u) && !except.includes(u.id)).map((u) => u.id)

function expireStale(list: AccessRequest[]): AccessRequest[] {
  const now = Date.now()
  let changed = false
  for (const r of list) {
    if (r.status === 'pending' && new Date(r.expiresAt).getTime() < now) {
      r.status = 'expired'
      r.decidedAt = new Date().toISOString()
      changed = true
      notifyAccounts([r.initiatorId], 'Access request expired', `${r.ref} · ${r.title}. Nothing was changed.`, '/admin/security')
    }
  }
  if (changed) writeRequests(list)
  return list
}

export function listAccessRequests(by: User): Promise<AccessRequest[]> {
  return mockRequest(() => {
    if (by.roleId !== 'system_admin' && !canApproveAccess(by)) throw new ServiceError('forbidden', 'Not allowed.')
    return expireStale(readRequests()).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  })
}

function createRequest(kind: ChangeKind, payload: AccessRequest['payload'], rows: AccessRequest['rows'], affected: string[], title: string, reason: string, by: User): AccessRequest {
  const list = expireStale(readRequests())
  // One open request per subject at a time, so approvals cannot be raced.
  const subject = kind === 'role-permissions' ? 'roles' : payload.id
  if (list.some((r) => r.status === 'pending' && (r.kind === 'role-permissions' ? 'roles' : r.payload.id) === subject)) throw new ServiceError('pending', 'There is already a pending request for this. Approve, reject or cancel it first.')
  const now = new Date()
  const req: AccessRequest = {
    id: `acc-${now.getTime().toString(36)}`,
    ref: `SEC-${now.getFullYear()}-${String(Math.max(0, ...list.map((r) => Number(r.ref.split('-').pop()) || 0)) + 1).padStart(4, '0')}`,
    kind,
    payload,
    rows,
    affectedUserIds: affected,
    title,
    reason: reason.trim(),
    initiatorId: by.id,
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + REQUEST_TTL_MS).toISOString(),
    status: 'pending',
  }
  writeRequests([...list, req])
  audit(by, `Access change requested ${req.ref}`, 'Security', `${title} · reason: ${req.reason}`)
  const to = approvers([by.id, ...affected])
  if (!to.length) audit(by, `No second approver available for ${req.ref}`, 'Security', undefined, 'failure')
  notifyAccounts(to, 'Access change needs your approval', `${req.ref} · ${title}`, '/admin/security')
  return req
}

export function setExtraPermissions(id: string, perms: Permission[], by: User, reason: string, challengeId: string | undefined): Promise<AccessRequest> {
  return mockRequest(() => {
    requireAdmin(by)
    const u = mockUsers.find((x) => x.id === id)
    if (!u) throw new ServiceError('not_found', 'Account not found.')
    if (u.id === by.id) throw new ServiceError('self', 'You cannot change your own access.')
    if (!GRANTABLE_ROLES.includes(u.roleId)) throw new ServiceError('invalid', 'Permissions are set per role for this account.')
    needReason(reason)
    const next = perms.filter((p) => GRANTABLE_STAFF_PERMISSIONS.includes(p)).sort()
    consumeChallenge(challengeId, by, 'account-permissions', { id, perms: next })
    const before = u.extraPermissions ?? []
    const rows: AccessRequest['rows'] = GRANTABLE_STAFF_PERMISSIONS.filter((p) => before.includes(p) !== next.includes(p)).map((p) => [PERMISSION_LABELS[p], before.includes(p), next.includes(p)])
    if (!rows.length) throw new ServiceError('empty', 'Nothing to change.')
    return createRequest('account-permissions', { id, perms: next }, rows, [u.id], `Access for ${u.fullName}`, reason, by)
  })
}

// ── Custom roles and roles per account ────────────────────────────────

export interface NewRole { name: string; description: string; permissions: Permission[] }
const ROLE_GRANTABLE = () => new Set<Permission>(PERMISSION_GROUPS.flatMap((g) => g.permissions))
export function newRoleErrors(i: NewRole): Partial<Record<keyof NewRole, string>> {
  const e: Partial<Record<keyof NewRole, string>> = {}
  const n = i.name.trim()
  if (n.length < 3) e.name = 'Enter a role name.'
  else if (n.length > 40) e.name = 'Use 40 characters or fewer.'
  else if ([...Object.values(ROLES).map((r) => r.name), ...customRoles({ archived: true }).map((r) => r.name)].some((x) => x.toLowerCase() === n.toLowerCase())) e.name = 'This role name is already used.'
  if (!i.permissions.length) e.permissions = 'Choose at least one permission.'
  return e
}
/**
 * Adds a custom role. Creating one gives nobody access: a role only takes effect when it is given to an
 * account, and that goes through the second person's approval like every other access change.
 */
export function createCustomRole(i: NewRole, by: User): Promise<CustomRole> {
  return mockRequest(() => {
    if (!hasPermission(by, 'roles.manage')) throw new ServiceError('forbidden', 'Only the System Administrator can add roles.')
    const e = newRoleErrors(i)
    if (Object.keys(e).length) throw new ServiceError('invalid', Object.values(e)[0]!)
    const ok = ROLE_GRANTABLE()
    const r: CustomRole = { id: `role-${Date.now().toString(36)}` as CustomRoleId, name: i.name.trim(), description: i.description.trim(), permissions: i.permissions.filter((p) => ok.has(p)), createdAt: new Date().toISOString(), createdBy: by.id }
    putCustomRole(r)
    audit(by, 'Role added', 'Security', r.name)
    return r
  })
}
/** Archives or restores a custom role. Roles are never erased; one in use has to be taken off its accounts first. */
export function setRoleArchived(id: CustomRoleId, archived: boolean, by: User): Promise<CustomRole> {
  return mockRequest(() => {
    if (!hasPermission(by, 'roles.manage')) throw new ServiceError('forbidden', 'Only the System Administrator can archive roles.')
    const r = customRole(id)
    if (!r) throw new ServiceError('not_found', 'Role not found.')
    const n = holdersOf(id).length
    if (archived && n) throw new ServiceError('in_use', `${n} account${n === 1 ? ' has' : 's have'} this role. Remove it from ${n === 1 ? 'that account' : 'those accounts'} first.`)
    const next = { ...r, archivedAt: archived ? new Date().toISOString() : undefined, archivedBy: archived ? by.id : undefined }
    putCustomRole(next)
    audit(by, archived ? 'Role archived' : 'Role restored', 'Security', r.name)
    return next
  })
}
function checkRoles(u: User, roles: readonly RoleKey[]) {
  if (!canHoldRoles(u)) throw new ServiceError('invalid', 'Only Barangay Personnel accounts can have more than one role.')
  for (const k of roles) if (isCustomRole(k) ? !customRole(k) || !!customRole(k)!.archivedAt : !ADDABLE_BUILT_IN.includes(k) || k === u.roleId) throw new ServiceError('invalid', 'That role cannot be added to this account.')
  const c = roleConflict(u, roles)
  if (c) throw new ServiceError('conflict', c)
}
/** Asks for a new set of added roles on an account (its main role never changes here). Applied after a second person approves. */
export function setAccountRoles(id: string, roles: RoleKey[], by: User, reason: string, challengeId: string | undefined): Promise<AccessRequest> {
  return mockRequest(() => {
    requireAdmin(by)
    const u = mockUsers.find((x) => x.id === id)
    if (!u) throw new ServiceError('not_found', 'Account not found.')
    if (u.id === by.id) throw new ServiceError('self', 'You cannot change your own access.')
    const next = [...new Set(roles)].sort()
    checkRoles(u, next)
    needReason(reason)
    consumeChallenge(challengeId, by, 'account-roles', { id, roles: next })
    const before = addedRolesOf(u)
    const rows: AccessRequest['rows'] = [...new Set([...before, ...next])].filter((k) => before.includes(k) !== next.includes(k)).map((k) => [`Role: ${roleName(k)}`, before.includes(k), next.includes(k)])
    if (!rows.length) throw new ServiceError('empty', 'Nothing to change.')
    return createRequest('account-roles', { id, roles: next }, rows, [u.id], `Roles for ${u.fullName}`, reason, by)
  })
}

export function setRole(id: string, roleId: RoleId, by: User, reason: string, challengeId: string | undefined): Promise<AccessRequest> {
  return mockRequest(() => {
    requireAdmin(by)
    const u = mockUsers.find((x) => x.id === id)
    if (!u) throw new ServiceError('not_found', 'Account not found.')
    if (u.id === by.id) throw new ServiceError('self', 'You cannot change your own role.')
    if (!ASSIGNABLE_ROLES.includes(u.roleId) || !ASSIGNABLE_ROLES.includes(roleId)) throw new ServiceError('official', 'Only personnel positions can be reassigned here.')
    if (u.roleId === roleId) throw new ServiceError('empty', 'Nothing to change.')
    needReason(reason)
    consumeChallenge(challengeId, by, 'account-role', { id, roleId })
    return createRequest('account-role', { id, roleId }, [['Role', ROLES[u.roleId].name, ROLES[roleId].name]], [u.id], `Role for ${u.fullName}`, reason, by)
  })
}

export interface RoleChange {
  roleId: RoleKey
  permission: Permission
  on: boolean
}

export function setRolePermissions(changes: RoleChange[], reason: string, challengeId: string | undefined, by: User): Promise<AccessRequest> {
  return mockRequest(() => {
    requireAdmin(by)
    if (!changes.length) throw new ServiceError('empty', 'Nothing to change.')
    for (const c of changes) {
      if (isCustomRole(c.roleId) ? !customRole(c.roleId) || !!customRole(c.roleId)!.archivedAt : !EDITABLE_ROLES.includes(c.roleId)) throw new ServiceError('locked', 'This role cannot be changed here.')
      if (!PERMISSION_GROUPS.some((g) => g.permissions.includes(c.permission))) throw new ServiceError('locked', 'This permission cannot be changed here.')
    }
    needReason(reason)
    consumeChallenge(challengeId, by, 'role-permissions', { changes })
    const roles = [...new Set(changes.map((c) => c.roleId))]
    const affected = mockUsers.filter((u) => (roles.includes(u.roleId) || addedRolesOf(u).some((k) => roles.includes(k))) && u.status === 'active').map((u) => u.id)
    const rows: AccessRequest['rows'] = changes.map((c) => [`${roleName(c.roleId)}: ${PERMISSION_LABELS[c.permission]}`, !c.on, c.on])
    return createRequest('role-permissions', { changes }, rows, affected, `Permissions for ${roles.map(roleName).join(', ')}`, reason, by)
  })
}

function apply(r: AccessRequest, byUserId: string) {
  if (r.kind === 'role-permissions') {
    const byRole = new Map<RoleKey, RoleChange[]>()
    for (const c of r.payload.changes!) byRole.set(c.roleId, [...(byRole.get(c.roleId) ?? []), c])
    for (const [roleId, list] of byRole) {
      const current = new Set(permissionsOfRole(roleId))
      for (const c of list) (c.on ? current.add(c.permission) : current.delete(c.permission))
      if (isCustomRole(roleId)) { const r = customRole(roleId); if (r) putCustomRole({ ...r, permissions: [...current] }) } else writeRolePermissions(roleId, [...current])
    }
  } else {
    const u = mockUsers.find((x) => x.id === r.payload.id)
    if (!u) throw new ServiceError('not_found', 'Account not found.')
    if (r.kind === 'account-roles') { checkRoles(u, r.payload.roles!); writeUserRoles(u.id, r.payload.roles!, byUserId) }
    else if (r.kind === 'account-role') u.roleId = r.payload.roleId!
    else u.extraPermissions = r.payload.perms!
    rememberAccount(u)
  }
}

/** Second person approves (confirmed with their own password); only then is the change applied. */
export function approveAccessRequest(id: string, challengeId: string | undefined, by: User): Promise<AccessRequest> {
  return mockRequest(() => {
    const list = expireStale(readRequests())
    const r = list.find((x) => x.id === id)
    if (!r) throw new ServiceError('not_found', 'Request not found.')
    if (!canApproveAccess(by)) { audit(by, `Unauthorized approval attempt ${r.ref}`, 'Security', undefined, 'failure'); throw new ServiceError('forbidden', 'You cannot approve access changes.') }
    if (r.initiatorId === by.id) { audit(by, `Self-approval blocked ${r.ref}`, 'Security', undefined, 'failure'); throw new ServiceError('self', 'You cannot approve your own request.') }
    if (r.affectedUserIds.includes(by.id)) { audit(by, `Approval of own access blocked ${r.ref}`, 'Security', undefined, 'failure'); throw new ServiceError('self', 'You cannot approve a change to your own access.') }
    if (r.status !== 'pending') throw new ServiceError('closed', r.status === 'expired' ? 'This request expired. Nothing was changed.' : 'This request was already decided.')
    consumeChallenge(challengeId, by, 'approve-access', { id })
    // Apply and record together; on failure the request stays pending and nothing is half-applied.
    const custom = roleSnapshot()
    const snapshot = JSON.stringify({ roles: ROLE_PERMISSIONS, users: mockUsers.map((u) => [u.id, u.roleId, u.extraPermissions]) })
    try {
      apply(r, by.id)
      r.status = 'approved'
      r.decidedBy = by.id
      r.decidedAt = new Date().toISOString()
      writeRequests(list)
    } catch (e) {
      const s = JSON.parse(snapshot) as { roles: Record<RoleId, Permission[]>; users: [string, RoleId, Permission[] | undefined][] }
      restoreRoleSnapshot(custom)
      for (const roleId of EDITABLE_ROLES) writeRolePermissions(roleId, s.roles[roleId])
      for (const [uid, roleId, extra] of s.users) { const u = mockUsers.find((x) => x.id === uid); if (u) { u.roleId = roleId; u.extraPermissions = extra } }
      throw e
    }
    const initiator = mockUsers.find((u) => u.id === r.initiatorId)?.fullName ?? 'an administrator'
    audit(by, `Access change approved ${r.ref}`, 'Security', `${r.title} · requested by ${initiator}`)
    notifyAccounts([r.initiatorId], 'Access change approved', `${r.ref} · ${r.title} · approved by ${by.fullName}.`, '/admin/security')
    notifyAccounts(r.affectedUserIds, 'Your account access was updated', `${r.title}. Requested by ${initiator}, approved by ${by.fullName}. Sign in again if menus look out of date. Contact the Barangay Hall if you did not expect this.`, '/account')
    notifyAccounts(approvers([by.id, r.initiatorId, ...r.affectedUserIds]), 'Access request closed', `${r.ref} was approved by ${by.fullName}.`, '/admin/security')
    return r
  })
}

export function rejectAccessRequest(id: string, reason: string, by: User): Promise<AccessRequest> {
  return mockRequest(() => {
    const list = expireStale(readRequests())
    const r = list.find((x) => x.id === id)
    if (!r) throw new ServiceError('not_found', 'Request not found.')
    if (!canApproveAccess(by) || r.initiatorId === by.id) throw new ServiceError('forbidden', 'You cannot decide this request.')
    if (r.status !== 'pending') throw new ServiceError('closed', 'This request is no longer pending.')
    needReason(reason)
    r.status = 'rejected'
    r.decidedBy = by.id
    r.decidedAt = new Date().toISOString()
    r.decisionReason = reason.trim()
    writeRequests(list)
    audit(by, `Access change rejected ${r.ref}`, 'Security', reason.trim())
    notifyAccounts([r.initiatorId], 'Access change rejected', `${r.ref} · ${reason.trim()}`, '/admin/security')
    return r
  })
}

export function cancelAccessRequest(id: string, by: User): Promise<AccessRequest> {
  return mockRequest(() => {
    const list = expireStale(readRequests())
    const r = list.find((x) => x.id === id)
    if (!r) throw new ServiceError('not_found', 'Request not found.')
    if (r.initiatorId !== by.id) throw new ServiceError('forbidden', 'Only the person who asked can cancel.')
    if (r.status !== 'pending') throw new ServiceError('closed', 'This request is no longer pending.')
    r.status = 'cancelled'
    r.decidedAt = new Date().toISOString()
    writeRequests(list)
    audit(by, `Access change cancelled ${r.ref}`, 'Security')
    notifyAccounts(approvers([by.id]), 'Access request cancelled', `${r.ref} was cancelled.`, '/admin/security')
    return r
  })
}

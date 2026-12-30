/**
 * Identity and access types.
 * FRONTEND SIMULATION ONLY: real authentication and authorization
 * will be enforced by the backend in a later phase.
 */

export type RoleId =
  | 'system_admin'
  | 'chairman'
  | 'secretary'
  | 'kagawad'
  | 'property_custodian'
  | 'resident'

/** Which portal (shell + navigation set) a role uses. */
export type Portal = 'admin' | 'personnel' | 'resident'

export type Permission =
  // Residents (Module 2)
  | 'residents.view'
  | 'residents.override'
  | 'residents.search'
  | 'residents.import'
  | 'residents.create'
  | 'residents.update'
  | 'residents.verify'
  | 'residents.approve'
  | 'residents.reject'
  | 'residents.lookup_borrower'
  // Documents (Module 4)
  | 'documents.view'
  | 'documents.create'
  | 'documents.process'
  | 'documents.approve'
  | 'documents.reject'
  | 'documents.release'
  /** Record a verification or ocular inspection for a request. */
  | 'documents.inspect'
  /** Record the fee paid (official receipt) for a request. */
  | 'documents.payment'
  // Complaints, cases, hearings (Modules 5 and 6)
  | 'complaints.view'
  | 'complaints.create'
  | 'complaints.update'
  | 'cases.view'
  | 'cases.manage'
  | 'cases.decide'
  | 'cases.assigned'
  | 'hearings.view'
  | 'hearings.manage'
  // Inventory (Module 7)
  | 'inventory.view'
  | 'inventory.manage'
  | 'borrowing.approve'
  | 'borrowing.release'
  // Reports and analytics (Module 3)
  | 'analytics.view'
  | 'reports.view'
  | 'reports.export'
  // System (Modules 1 and 8)
  | 'users.manage'
  | 'roles.manage'
  | 'audit_logs.view'
  | 'system.settings'
  | 'system.health'
  | 'security.approve'
  | 'concerns.manage'
  | 'announcements.manage'
  | 'calendar.manage'
  | 'announcements.approve'
  | 'concerns.view'
  // Resident self-service (own records only)
  | 'self.profile'
  | 'self.documents'
  | 'self.complaints'
  | 'self.borrowing'
  | 'self.change_requests'

export interface Role {
  id: RoleId
  name: string
  portal: Portal
  /** Label shown at the top of the sidebar, e.g. "PERSONNEL PORTAL". */
  portalLabel: string
  description: string
}

export type AccountStatus = 'active' | 'inactive' | 'locked'

/** One officeholder's time on a position's account. */
export interface OfficeTerm { name: string; from?: string; to?: string; recordedBy?: string; reason?: string }

export interface User {
  id: string
  username: string
  fullName: string
  /** Position title shown under the name, e.g. "Barangay Secretary". */
  position: string
  roleId: RoleId
  email: string
  status: AccountStatus
  /** Linked resident record (residents only). */
  residentId?: string
  /** ACC-181-NNNNNN for resident logins; EMP-181-NNNNNN for Barangay Personnel. Separate from the resident number. */
  accountNo?: string
  /**
   * Extra permissions granted to this account on top of its role.
   * Extra permissions an administrator adds to an official for an assigned duty.
   */
  extraPermissions?: Permission[]
  lastLoginAt?: string
  /** When the account was created (set for accounts created in the system). */
  createdAt?: string
  /** Archived accounts are kept for the record but hidden from lists and cannot sign in. Never erased. */
  archivedAt?: string
  archivedBy?: string
  /** People who have held this position's account, newest last. The account itself never changes. */
  terms?: OfficeTerm[]
  /** Personnel contact number, when given at account creation. Residents' numbers stay on their resident record. */
  contactNo?: string
}

export interface Session {
  userId: string
  startedAt: string
  expiresAt: string
  /** Set after an administrator reset: the user must choose a new password first. */
  mustChangePassword?: boolean
}

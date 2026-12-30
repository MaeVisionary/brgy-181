import { StepUpDialog } from '@/components/ui/StepUpDialog'
import { ServiceStandardsPanel } from './ServiceStandardsPanel'
import { BackupPanel } from './BackupPanel'
import { CustomRolesPanel } from './CustomRoles'
import { HelpTip } from '@/components/ui/HelpTip'
import { customRoles, isCustomRole, permissionsOfRole, roleName, type RoleKey } from '@/config/userRoles'
import { StoragePanel } from './StoragePanel'
import { DemoDataPanel } from './DemoDataPanel'
import { SchedulingRulesPanel } from './SchedulingRulesPanel'
import { BorrowingPolicyPanel } from './BorrowingPolicyPanel'
import { BarChart3, Boxes, Check, FileText, Gavel, Info, Users } from '@/icons'
import { useEffect, useState } from 'react'
import { useAuth } from '@/auth/useAuth'
import { Button } from '@/components/ui/Button'
import { Select, TextInput } from '@/components/ui/Field'
import { PageHeader } from '@/components/ui/PageHeader'
import { Card, Panel } from '@/components/ui/Panel'
import { Pagination, usePaged } from '@/components/ui/Pagination'
import { StatusLabel } from '@/components/ui/StatusLabel'
import { APP_CONFIG } from '@/config/app'
import { BORROWING, KP, OFFICIALS } from '@/config/barangay'
import { EDITABLE_ROLES, GRANTABLE_ROLES, GRANTABLE_STAFF_PERMISSIONS, PERMISSION_GROUPS, PERMISSION_LABELS, ROLES } from '@/config/permissions'
import { formatDateTime } from '@/lib/format'
import { nameAt } from '@/mocks/users'
import { listAudit } from '@/services/auditService'
import { HEALTH_HELP, useHealth, type HealthReport } from '@/services/healthService'
import { ASSIGNABLE_ROLES, setDisplayName, setExtraPermissions, setRole, setRolePermissions, type RoleChange } from '@/services/userService'
import { Toggle } from '@/components/ui/Toggle'
import type { Permission, RoleId, User } from '@/types/auth'
import { cn } from '@/lib/cn'

/** Name, position and extra permissions of one account (on the account's own page). */
export function ManageUser({ u, me, run, onSaved }: { u: User; me: User; run: (fn: () => Promise<unknown>) => Promise<void>; onSaved: (message: string) => void }) {
  const [name, setName] = useState(u.fullName)
  const [role, setRoleValue] = useState<RoleId>(u.roleId)
  const [perms, setPerms] = useState<Set<Permission>>(new Set(u.extraPermissions ?? []))
  const [review, setReview] = useState<null | 'perms' | 'role'>(null)
  const renamable = u.roleId === 'system_admin'
  const before = new Set(u.extraPermissions ?? [])
  const nextPerms = [...perms].filter((p) => GRANTABLE_STAFF_PERMISSIONS.includes(p)).sort()
  const changed = nextPerms.join() !== [...before].sort().join()
  const self = u.id === me.id
  if (!renamable && !GRANTABLE_ROLES.includes(u.roleId)) return null
  return (
    <Panel className="mt-4" title={renamable ? 'Name' : 'Permissions'} bodyClassName="space-y-4 px-5 py-4">
      <div className="space-y-3">
        {renamable ? (
          <label className="block max-w-md">
            <span className="mb-1 block text-[length:calc(14px*var(--fs))] font-semibold text-navy-900">Display name</span>
            <span className="flex gap-2"><TextInput value={name} onChange={(e) => setName(e.target.value)} /><Button size="md" variant="secondary" onClick={() => run(() => setDisplayName(u.id, name, me))}>Save</Button></span>
          </label>
        ) : null}
      </div>
      {ASSIGNABLE_ROLES.includes(u.roleId) && (
        <label className="block max-w-md border-t border-line pt-4">
          <span className="mb-1 block text-[length:calc(14px*var(--fs))] font-semibold text-navy-900">Position (role)</span>
          <span className="flex gap-2">
            <Select value={role} onChange={(e) => setRoleValue(e.target.value as RoleId)}>
              {ASSIGNABLE_ROLES.map((r) => <option key={r} value={r}>{ROLES[r].name}</option>)}
            </Select>
            <Button size="md" variant="secondary" disabled={role === u.roleId || self} onClick={() => setReview('role')}>Review</Button>
          </span>
        </label>
      )}
      {GRANTABLE_ROLES.includes(u.roleId) ? (
        <div className="border-t border-line pt-4">
          <p className="text-[length:calc(14.5px*var(--fs))] font-semibold text-navy-900">Additional permissions for this account</p>
          <ul className="divide-y divide-line-soft overflow-hidden rounded-[var(--radius-control)] border border-line bg-surface">
            {GRANTABLE_STAFF_PERMISSIONS.map((p) => (
              <li key={p} className="flex items-center justify-between gap-3 px-4 py-2.5">
                <span className="text-[length:calc(15px*var(--fs))] text-navy-900">{PERMISSION_LABELS[p]}</span>
                <Toggle
                  showState
                  offTone="danger"
                  checked={perms.has(p)}
                  label={PERMISSION_LABELS[p]}
                  onChange={(next) => setPerms((s) => { const n = new Set(s); if (next) n.add(p); else n.delete(p); return n })}
                />
              </li>
            ))}
          </ul>
          <div className="mt-3 flex justify-end">
            <Button disabled={!changed || self} onClick={() => setReview('perms')}>Review changes</Button>
          </div>
        </div>
      ) : null}
      {review === 'perms' && (
        <StepUpDialog
          title="Request permission changes"
          action="account-permissions" confirmLabel="Send for approval"
          payload={{ id: u.id, perms: nextPerms }}
          onCancel={() => setReview(null)}
          onApply={async (reason, challengeId) => { const r = await setExtraPermissions(u.id, [...perms], me, reason, challengeId); setReview(null); onSaved(`Sent for approval (${r.ref}). Nothing changes until a second person approves.`) }}
        >
          <p className="text-[length:calc(15.5px*var(--fs))] text-navy-900">{u.fullName} · {ROLES[u.roleId].name}</p>
          <ChangeTable rows={GRANTABLE_STAFF_PERMISSIONS.filter((p) => before.has(p) !== perms.has(p)).map((p) => [PERMISSION_LABELS[p], before.has(p), perms.has(p)])} />
        </StepUpDialog>
      )}
      {review === 'role' && (
        <StepUpDialog
          title="Request role change"
          action="account-role" confirmLabel="Send for approval"
          payload={{ id: u.id, roleId: role }}
          onCancel={() => setReview(null)}
          onApply={async (reason, challengeId) => { const r = await setRole(u.id, role, me, reason, challengeId); setReview(null); onSaved(`Sent for approval (${r.ref}). Nothing changes until a second person approves.`) }}
        >
          <p className="text-[length:calc(15.5px*var(--fs))] text-navy-900">{u.fullName}: <strong>{ROLES[u.roleId].name}</strong> → <strong>{ROLES[role].name}</strong></p>
        </StepUpDialog>
      )}
    </Panel>
  )
}

/** Before / after table for permission changes; added in green, removed in red. */
function ChangeTable({ rows }: { rows: [string, boolean, boolean][] }) {
  return (
    <table className="mt-3 w-full text-[length:calc(15px*var(--fs))]">
      <thead><tr className="border-b border-line text-left text-[length:calc(14px*var(--fs))] text-ink-nav"><th className="py-2 pr-2 font-semibold">Permission</th><th className="px-2 py-2 font-semibold">Before</th><th className="py-2 pl-2 font-semibold">After</th></tr></thead>
      <tbody>
        {rows.map(([label, b, a]) => (
          <tr key={label} className="border-b border-line-soft">
            <td className="py-2 pr-2 text-navy-900">{label}</td>
            <td className="px-2 py-2 text-ink-nav">{b ? 'Yes' : 'No'}</td>
            <td className={`py-2 pl-2 font-semibold ${a ? 'text-success' : 'text-danger-ink'}`}>{a ? 'Yes (added)' : 'No (removed)'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** Read-only matrix of the proposed permissions per role (docs/PERMISSION_MATRIX.md). */
export function RolesPage() {
  const { user } = useAuth()
  const [, setTick] = useState(0)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [phoneRole, setPhoneRole] = useState<RoleKey>(EDITABLE_ROLES[0])
  useEffect(() => {
    const on = () => setTick((t) => t + 1)
    window.addEventListener('bmis:roles-changed', on)
    return () => window.removeEventListener('bmis:roles-changed', on)
  }, [])
  // Changes are staged here, reviewed, then applied together with a reason and password.
  const [staged, setStaged] = useState<Record<string, boolean>>({})
  const [reviewing, setReviewing] = useState(false)
  const columns: RoleKey[] = [...EDITABLE_ROLES, ...customRoles().map((r) => r.id)]
  const keyOf = (r: RoleKey, p: Permission) => `${r}|${p}`
  const isOn = (r: RoleKey, p: Permission) => staged[keyOf(r, p)] ?? permissionsOfRole(r).includes(p)
  const toggle = async (r: RoleKey, p: Permission, next: boolean) => {
    setMsg(null)
    setStaged((s) => {
      const k = keyOf(r, p)
      const n = { ...s }
      if (next === permissionsOfRole(r).includes(p)) delete n[k]
      else n[k] = next
      return n
    })
  }
  const changes: RoleChange[] = Object.entries(staged).map(([k, on]) => { const [roleId, permission] = k.split('|'); return { roleId: roleId as RoleKey, permission: permission as Permission, on } }).sort((a, b) => (a.roleId + a.permission).localeCompare(b.roleId + b.permission))
  const icons: Record<string, React.ReactNode> = {
    residents: <Users className="size-[18px]" />,
    documents: <FileText className="size-[18px]" />,
    cases: <Gavel className="size-[18px]" />,
    equipment: <Boxes className="size-[18px]" />,
    reports: <BarChart3 className="size-[18px]" />,
  }
  return (
    <>
      <PageHeader title="Roles and Permissions" />
      {changes.length > 0 && (
        <div className="sticky top-0 z-10 mb-3 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border border-line bg-surface px-4 py-3 shadow-sm">
          <span className="text-[length:calc(16px*var(--fs))] font-semibold text-navy-900">{changes.length} change{changes.length > 1 ? 's' : ''} not saved</span>
          <span className="flex gap-2">
            <Button size="sm" variant="secondary" onClick={() => setStaged({})}>Discard</Button>
            <Button size="sm" onClick={() => setReviewing(true)}>Review changes</Button>
          </span>
        </div>
      )}
      {reviewing && (
        <StepUpDialog
          title="Request permission changes"
          action="role-permissions" confirmLabel="Send for approval"
          payload={{ changes }}
          onCancel={() => setReviewing(false)}
          onApply={async (reason, challengeId) => { const r = await setRolePermissions(changes, reason, challengeId, user!); setStaged({}); setReviewing(false); setMsg({ ok: true, text: `Sent for approval (${r.ref}). Nothing changes until a second person approves.` }) }}
        >
          <ChangeTable rows={changes.map((c) => [`${roleName(c.roleId)}: ${PERMISSION_LABELS[c.permission]}`, !c.on, c.on])} />
        </StepUpDialog>
      )}
      {msg && <p role="status" className={cn('mb-3 rounded-[var(--radius-control)] px-4 py-2.5 text-[length:calc(14.5px*var(--fs))]', msg.ok ? 'bg-success-tint text-navy-900' : 'bg-danger-tint text-danger-ink')}>{msg.text}</p>}
      <Card className="md:hidden">
        <label className="block border-b border-line-soft px-4 py-3">
          <span className="sr-only">Role</span>
          <select value={phoneRole} onChange={(e) => setPhoneRole(e.target.value as RoleKey)} className="h-11 w-full rounded-[var(--radius-control)] border border-line bg-surface px-3 text-[length:calc(15.5px*var(--fs))] font-semibold text-navy-900">
            {columns.map((r) => <option key={r} value={r}>{roleName(r)}</option>)}
          </select>
        </label>
        {PERMISSION_GROUPS.map((g) => (
          <section key={g.id}>
            <h2 className="flex items-center gap-2 bg-surface-muted px-4 py-2 text-[length:calc(14.5px*var(--fs))] font-bold text-navy-900">{icons[g.id]}{g.name}</h2>
            <ul className="divide-y divide-line-soft">
              {g.permissions.map((p) => (
                <li key={p} className="flex min-h-[52px] items-center justify-between gap-3 px-4 py-2">
                  <span className="text-[length:calc(15px*var(--fs))] text-navy-900">{PERMISSION_LABELS[p]}</span>
                  <Toggle size="sm" checked={isOn(phoneRole, p)} onChange={(next) => void toggle(phoneRole, p, next)} label={`${roleName(phoneRole)}: ${PERMISSION_LABELS[p]}`} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </Card>
      <Card className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[960px] text-[length:calc(15px*var(--fs))]">
          <thead>
            <tr className="border-b border-line text-left">
              <th className="px-5 py-3 text-[length:calc(14px*var(--fs))] font-semibold text-ink-nav">Actions</th>
              {columns.map((r) => <th key={r} className="w-[118px] px-2 py-3 text-center text-[length:calc(14px*var(--fs))] font-semibold break-words text-navy-900">{isCustomRole(r) ? roleName(r) : roleName(r).replace('Barangay ', '')}</th>)}
            </tr>
          </thead>
          {PERMISSION_GROUPS.map((g) => (
            <tbody key={g.id}>
              <tr className="bg-surface-muted">
                <th colSpan={columns.length + 1} className="px-5 py-2.5 text-left">
                  <span className="flex items-center gap-2.5 text-[length:calc(15px*var(--fs))] font-bold text-navy-900">{icons[g.id]}{g.name}</span>
                </th>
              </tr>
              {g.permissions.map((p) => (
                <tr key={p} className="border-t border-line-soft">
                  <td className="px-5 py-3 text-navy-900">{PERMISSION_LABELS[p]}</td>
                  {columns.map((r) => (
                    <td key={r} className="px-2 py-3 text-center">
                      <Toggle size="sm" checked={isOn(r, p)} onChange={(next) => void toggle(r, p, next)} label={`${roleName(r)}: ${PERMISSION_LABELS[p]}`} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </Card>
      <CustomRolesPanel onMessage={setMsg} />
    </>
  )
}

/** FR24: who did what and when. Kept on this device (sample entries are rebuilt each start); the backend keeps the protected log. */
export function ActivityPage() {
  const entries = listAudit()
  const paged = usePaged(entries)
  // The name of whoever held the account at that time, so a change of officeholder does not rewrite history.
  const who = (id: string, at: string) => nameAt(id, at) ?? id
  return (
    <>
      <PageHeader title="Activity Log" />
      <Card className="overflow-hidden">
        {entries.length === 0 ? (
          <p className="px-5 py-6 text-[length:calc(15px*var(--fs))] text-ink-muted">No activity recorded yet.</p>
        ) : (
          <>
            <table className="hidden w-full text-[length:calc(15px*var(--fs))] xl:table">
              <thead><tr className="bg-surface-muted text-left">{['When', 'User', 'Role at the time', 'Action', 'Module', 'Reference', 'Outcome'].map((h) => <th key={h} className="label-caps px-4 py-2.5">{h}</th>)}</tr></thead>
              <tbody>
                {paged.slice.map((e) => (
                  <tr key={e.id} className="border-t border-line-soft">
                    <td className="px-4 py-2.5 whitespace-nowrap text-ink-muted">{formatDateTime(e.timestamp)}</td>
                    <td className="px-4 py-2.5 text-navy-900">{who(e.userId, e.timestamp)}</td>
                    <td className="px-4 py-2.5">{ROLES[e.roleAtTime]?.name}</td>
                    <td className="px-4 py-2.5 text-navy-900">{e.action}</td>
                    <td className="px-4 py-2.5">{e.module}</td>
                    <td className="px-4 py-2.5 text-ink-muted">{e.recordRef ?? '–'}</td>
                    <td className="px-4 py-2.5"><StatusLabel status={e.outcome === 'success' ? 'Success' : 'Failed'} tone={e.outcome === 'success' ? 'success' : 'danger'} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <ul className="divide-y divide-line-soft xl:hidden">
              {paged.slice.map((e) => (
                <li key={e.id} className="px-4 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[length:calc(15.5px*var(--fs))] font-semibold text-navy-900">{e.action}</p>
                    <StatusLabel status={e.outcome === 'success' ? 'Success' : 'Failed'} tone={e.outcome === 'success' ? 'success' : 'danger'} />
                  </div>
                  <p className="text-[length:calc(14.5px*var(--fs))] text-ink-nav">{who(e.userId, e.timestamp)} · {ROLES[e.roleAtTime]?.name}</p>
                  <p className="text-[length:calc(14px*var(--fs))] text-ink-muted">{e.module}{e.recordRef ? ` · ${e.recordRef}` : ''} · {formatDateTime(e.timestamp)}</p>
                </li>
              ))}
            </ul>
            <Pagination page={paged.page} pages={paged.pages} total={paged.total} size={paged.size} onPage={paged.setPage} noun="entries" />
          </>
        )}
      </Card>
    </>
  )
}

/** Barangay officials as documented, with sources. */
export function PersonnelPage() {
  const rows = [
    ...OFFICIALS.map((o) => ({ id: o.id, name: o.name, position: o.position, source: o.source, account: !!o.userId })),
    { id: 'custodian', name: 'Property Custodian', position: 'Property Custodian', source: '', account: true },
  ]
  const paged = usePaged(rows)
  return (
    <>
      <PageHeader title="Barangay Personnel" subtitle="Officials of Barangay 181, Zone 16, District II, Manila." />
      <Card className="overflow-hidden">
        <table className="hidden w-full text-[length:calc(15px*var(--fs))] xl:table">
          <thead><tr className="bg-surface-muted text-left">{['Name', 'Position', 'System account'].map((h) => <th key={h} className="label-caps px-4 py-2.5">{h}</th>)}</tr></thead>
          <tbody>
            {paged.slice.map((o) => (
              <tr key={o.id} className="border-t border-line-soft">
                <td className="px-4 py-3 font-semibold text-navy-900">{o.name}</td>
                <td className="px-4 py-3">{o.position}</td>
                <td className="px-4 py-3">{o.account ? <StatusLabel status="Yes" tone="success" /> : <StatusLabel status="None" tone="neutral" />}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <ul className="divide-y divide-line-soft xl:hidden">
          {paged.slice.map((o) => (
            <li key={o.id} className="flex items-start justify-between gap-3 px-4 py-3">
              <span className="min-w-0">
                <span className="block text-[length:calc(16px*var(--fs))] font-semibold text-navy-900">{o.name}</span>
                <span className="block text-[length:calc(14.5px*var(--fs))] text-ink-nav">{o.position}</span>
              </span>
              {o.account ? <StatusLabel status="Has account" tone="success" /> : <StatusLabel status="No account" tone="neutral" />}
            </li>
          ))}
        </ul>
        <Pagination page={paged.page} pages={paged.pages} total={paged.total} size={paged.size} onPage={paged.setPage} noun="officials" />
      </Card>
    </>
  )
}

/** Settings currently in effect. */
export function SettingsPage() {
  const rows: [string, string][] = [
    ['Failed sign-in attempts before lockout', String(APP_CONFIG.lockoutThreshold)],
    ['Idle session length', `${APP_CONFIG.sessionMinutes} minutes`],
    ['Equipment borrowing period', `${BORROWING.periodDays} days from release`],
    ['Borrowing grace period', `${BORROWING.graceDays} days`],
    ['Mediation under the Barangay Chairman', `Up to ${KP.chairmanMediationDays} days`],
    ['Lupon (Pangkat) conciliation, RA 7160 Sec. 410', `${KP.luponMediationDays} days, extendable by ${KP.luponExtensionDays}`],
    ['Hearing reminders', `${KP.reminderDaysBefore} day before each hearing`],
  ]
  return (
    <>
      <PageHeader title="System Settings" />
      <Card className="divide-y divide-line-soft">
        {rows.map(([k, v]) => (
          <div key={k} className="flex flex-col gap-0.5 px-5 py-3 text-[length:calc(15px*var(--fs))] sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <span className="text-ink-nav">{k}</span>
            <strong className="text-navy-900 sm:text-right">{v}</strong>
          </div>
        ))}
      </Card>
      <ServiceStandardsPanel />
      <SchedulingRulesPanel />
      <BorrowingPolicyPanel />
      <StoragePanel />
      <DemoDataPanel />
    </>
  )
}

/** Results of the real checks (shared by Health and Backups and the administrator's dashboard). */
export function HealthList({ report }: { report: HealthReport | null }) {
  if (!report) return <div className="space-y-2 p-1">{[0, 1, 2, 3].map((i) => <div key={i} className="h-9 animate-pulse rounded bg-surface-muted" />)}</div>
  return (
    <dl className="divide-y divide-line-soft">
      {report.items.map((it) => (
        <div key={it.key} className="flex flex-col gap-1 py-2.5 text-[length:calc(15px*var(--fs))] first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <dt className="flex items-center gap-0.5 font-semibold text-navy-900">{it.label}<HelpTip term={it.label} text={HEALTH_HELP[it.key]} /></dt>
          <dd className={cn('flex items-center gap-2 sm:text-right', it.state === 'ok' ? 'text-success' : it.state === 'problem' ? 'text-danger-ink' : 'text-ink-muted')}>
            {it.state === 'ok' ? <Check className="size-4 shrink-0" /> : <Info className="size-4 shrink-0" />}{it.detail}
          </dd>
        </div>
      ))}
    </dl>
  )
}

export function HealthPage() {
  const { report, busy, run } = useHealth()
  return (
    <>
      <PageHeader
        title="Health and Backups"
        subtitle={report ? `Checked ${formatDateTime(report.checkedAt)} in this browser.` : 'Checking…'}
        actions={<Button variant="secondary" loading={busy} onClick={run}>Check again</Button>}
      />
      <Card className="px-5 py-4"><HealthList report={report} /></Card>
      <BackupPanel onSaved={run} />
    </>
  )
}

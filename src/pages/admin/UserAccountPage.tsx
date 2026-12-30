import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useAuth } from '@/auth/useAuth'
import { BackLink } from '@/components/ui/BackLink'
import { Button } from '@/components/ui/Button'
import { ActionStack } from '@/components/ui/ActionStack'
import { FieldLabel, TextArea, TextInput } from '@/components/ui/Field'
import { PageHeader } from '@/components/ui/PageHeader'
import { Panel } from '@/components/ui/Panel'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { StatusLabel } from '@/components/ui/StatusLabel'
import { Archive, KeyRound, RotateCcw, UserCheck, UserX } from '@/icons'
import { addedRolesOf } from '@/config/userRoles'
import { formatDate } from '@/lib/format'
import { residentById } from '@/mocks/residents'
import { accountRows, accountStatus, registrationFor } from '@/services/accountFilters'
import { ServiceError } from '@/services/mockApi'
import { sendResetLinkFor } from '@/services/passwordResetService'
import { listRegistrations } from '@/services/registrationService'
import { handOverAccount, isPositionAccount, listUsers, setArchived, setStatus } from '@/services/userService'
import type { ResidentRegistration } from '@/types/resident'
import type { User } from '@/types/auth'
import { AccountRolesPanel } from './AccountRolesPanel'
import { ManageUser } from './AdminPages'
import { ACCOUNT_STATUS_STYLE, AccountDetails } from './UserAccountsPage'

/** One account: details, status, roles, permissions and change of officeholder. The list page only lists. */
export function UserAccountPage() {
  const { id } = useParams()
  const { user: me } = useAuth()
  const [users, setUsers] = useState<User[] | null>(null)
  const [regs, setRegs] = useState<ResidentRegistration[]>([])
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [ask, setAsk] = useState<null | 'status' | 'archive' | 'handover'>(null)
  const [busy, setBusy] = useState(false)
  const load = () => listUsers().then((u) => setUsers([...u]))
  useEffect(() => { void load(); listRegistrations().then(setRegs).catch(() => setRegs([])) }, [])
  if (!users || !me) return <div className="h-40 animate-pulse rounded-[var(--radius-card)] bg-surface-muted" />
  const u = accountRows(users).find((x) => x.id === id)
  if (!u) return <><BackLink fallbackTo="/admin/users" fallbackLabel="User Accounts" /><PageHeader title="Account not found" /></>

  const st = ACCOUNT_STATUS_STYLE[accountStatus(u, regs)]
  const resident = u.residentId ? residentById(u.residentId) : undefined
  const self = u.id === me.id
  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    setMsg(null); setBusy(true)
    try { await fn(); await load(); if (ok) setMsg({ ok: true, text: ok }) } catch (e) { setMsg({ ok: false, text: e instanceof ServiceError ? e.message : 'The change could not be saved. Please try again.' }) } finally { setBusy(false); setAsk(null) }
  }
  const active = u.status === 'active'
  return (
    <>
      <BackLink fallbackTo="/admin/users" fallbackLabel="User Accounts" />
      <PageHeader title={u.fullName} subtitle={u.test ? 'Test account' : u.position} actions={<StatusLabel status={st.label} tone={st.tone} />} />
      {msg && <p role={msg.ok ? 'status' : 'alert'} className={`mb-4 rounded-[var(--radius-control)] px-4 py-3 text-[length:calc(16px*var(--fs))] ${msg.ok ? 'bg-success-tint text-navy-900' : 'bg-danger-tint text-danger-ink'}`}>{msg.text}</p>}
      <AccountDetails u={u} status={st.label} contact={(u.roleId === 'resident' ? resident?.contactNo : u.contactNo) ?? ''} residentNo={resident?.residentNo ?? ''} reg={u.roleId === 'resident' ? registrationFor(u, regs) : undefined} />

      {u.test ? (
        <Panel className="mt-4" title="Test account"><p className="text-[length:calc(16px*var(--fs))] text-navy-900">For the project team. Its role and permissions are not edited here.</p></Panel>
      ) : u.archivedAt ? (
        <Panel className="mt-4" title="Archived">
          <p className="text-[length:calc(16px*var(--fs))] text-navy-900">Archived {formatDate(u.archivedAt)}. It cannot sign in. Its records are kept.</p>
          <div className="mt-4"><Button variant="secondary" icon={<RotateCcw />} onClick={() => setAsk('archive')}>Restore account</Button></div>
        </Panel>
      ) : (
        <>
          <Panel className="mt-4" title="Sign-in access">
            <ActionStack>
              {u.roleId !== 'system_admin' && <Button variant="secondary" icon={<KeyRound />} loading={busy && !ask} onClick={() => run(() => sendResetLinkFor(u.id, me), `Reset link sent to ${u.email}. It works once and expires in 15 minutes.`)}>Send password reset link</Button>}
              {!self && <Button variant={active ? 'danger' : 'primary'} icon={active ? <UserX /> : <UserCheck />} onClick={() => setAsk('status')}>{active ? 'Deactivate' : 'Activate'}</Button>}
              {!self && !isPositionAccount(u) && u.roleId !== 'system_admin' && <Button variant="secondary" icon={<Archive />} onClick={() => setAsk('archive')}>Archive account</Button>}
            </ActionStack>
          </Panel>
          {isPositionAccount(u) && (
            <Panel className="mt-4" title="Officeholder">
              <p className="max-w-[760px] text-[length:calc(16px*var(--fs))] text-ink-nav">This account belongs to the position. When a new person takes over, the username, email, number and records stay the same; only the password changes.</p>
              <ul className="mt-3 divide-y divide-line-soft border-y border-line-soft">
                {[...(u.terms?.length ? u.terms : [{ name: u.fullName }])].reverse().map((t, i) => (
                  <li key={i} className="flex flex-wrap justify-between gap-x-4 py-2.5 text-[length:calc(16px*var(--fs))]"><span className="font-semibold text-navy-900">{t.name}</span><span className="text-ink-nav">{!t.to ? `Current${t.from ? `, since ${formatDate(t.from)}` : ''}` : `Until ${formatDate(t.to)}`}</span></li>
                ))}
              </ul>
              {!self && <div className="mt-4"><Button variant="secondary" onClick={() => setAsk('handover')}>Change officeholder</Button></div>}
            </Panel>
          )}
          {/* Remounted when the saved roles or permissions change, so the choices start from what is in effect. */}
          <AccountRolesPanel key={`roles-${addedRolesOf(u).join()}`} u={u} me={me} onSaved={(text) => { setMsg({ ok: true, text }); document.getElementById('main-scroll')?.scrollTo({ top: 0, behavior: 'smooth' }) }} />
          <ManageUser key={`perms-${u.roleId}-${(u.extraPermissions ?? []).join()}`} u={u} me={me} run={run} onSaved={(text) => { setMsg({ ok: true, text }); document.getElementById('main-scroll')?.scrollTo({ top: 0, behavior: 'smooth' }) }} />
        </>
      )}

      {ask === 'status' && (
        <ConfirmDialog title={active ? 'Deactivate this account?' : 'Activate this account?'} confirmLabel={active ? 'Deactivate' : 'Activate'} destructive={active} busy={busy} onCancel={() => setAsk(null)} onConfirm={() => run(() => setStatus(u.id, active ? 'inactive' : 'active', me), active ? 'Account deactivated.' : 'Account activated.')}>
          <p>{active ? 'It cannot sign in until it is activated again.' : 'It can sign in again.'}</p>
        </ConfirmDialog>
      )}
      {ask === 'archive' && <ReasonDialog title={u.archivedAt ? 'Restore this account?' : 'Archive this account?'} body={u.archivedAt ? 'It returns to the list as inactive. Activate it when it is ready to be used.' : 'It cannot sign in and leaves the list. Nothing is erased, and you can restore it later.'} confirm={u.archivedAt ? 'Restore' : 'Archive'} busy={busy} onCancel={() => setAsk(null)} onConfirm={(reason) => run(() => setArchived(u.id, !u.archivedAt, reason, me), u.archivedAt ? 'Account restored as inactive.' : 'Account archived.')} />}
      {ask === 'handover' && <ReasonDialog title="Change officeholder" body={`${u.fullName} will be signed out and the current password will stop working. A link to set a new password goes to ${u.email}.`} confirm="Change officeholder" nameLabel="New officeholder's full name" busy={busy} onCancel={() => setAsk(null)} onConfirm={(reason, name) => run(() => handOverAccount(u.id, name, reason, me), `Officeholder changed to ${name.trim()}. A password link was sent to ${u.email}.`)} />}
    </>
  )
}

function ReasonDialog({ title, body, confirm, nameLabel, busy, onCancel, onConfirm }: { title: string; body: string; confirm: string; nameLabel?: string; busy: boolean; onCancel: () => void; onConfirm: (reason: string, name: string) => void }) {
  const [reason, setReason] = useState('')
  const [name, setName] = useState('')
  const [tried, setTried] = useState(false)
  const nameErr = nameLabel && !/^\S{2,}\s+\S{2,}/.test(name.trim()) ? 'Enter the first and last name.' : null
  const reasonErr = reason.trim().length < 5 ? 'Give a short reason.' : null
  return (
    <ConfirmDialog title={title} confirmLabel={confirm} busy={busy} onCancel={onCancel} onConfirm={() => { setTried(true); if (!nameErr && !reasonErr) onConfirm(reason, name) }}>
      <p>{body}</p>
      <div className="mt-3 space-y-3 text-left">
        {nameLabel && <FieldLabel label={nameLabel} required error={tried && nameErr}><TextInput value={name} onChange={(e) => setName(e.target.value)} aria-invalid={tried && !!nameErr} /></FieldLabel>}
        <FieldLabel label="Reason" required error={tried && reasonErr}><TextArea value={reason} onChange={(e) => setReason(e.target.value)} aria-invalid={tried && !!reasonErr} /></FieldLabel>
      </div>
    </ConfirmDialog>
  )
}

import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Panel } from '@/components/ui/Panel'
import { StepUpDialog } from '@/components/ui/StepUpDialog'
import { PERMISSION_LABELS } from '@/config/permissions'
import { ADDABLE_BUILT_IN, addedRolesOf, canHoldRoles, customRoles, permissionsOfRole, roleConflict, roleName, userRoleHistory, type RoleKey } from '@/config/userRoles'
import { formatDate } from '@/lib/format'
import { mockUsers } from '@/mocks/users'
import { setAccountRoles } from '@/services/userService'
import type { User } from '@/types/auth'

/** Every role of one account: the main role plus any added ones. Changes wait for a second person's approval. */
export function AccountRolesPanel({ u, me, onSaved }: { u: User; me: User; onSaved: (message: string) => void }) {
  const current = addedRolesOf(u)
  const [picked, setPicked] = useState<RoleKey[]>(current)
  const [review, setReview] = useState(false)
  if (!canHoldRoles(u)) return null
  const options: RoleKey[] = [...ADDABLE_BUILT_IN.filter((r) => r !== u.roleId), ...customRoles().map((r) => r.id)]
  const next = [...picked].sort()
  const changed = next.join() !== [...current].sort().join()
  const conflict = roleConflict(u, picked)
  const self = u.id === me.id
  const history = userRoleHistory(u.id)
  const who = (id?: string) => mockUsers.find((x) => x.id === id)?.fullName ?? ''
  return (
    <Panel className="mt-4" title="Roles">
      <p className="text-[length:calc(16px*var(--fs))] text-navy-900">Main role: <strong>{roleName(u.roleId)}</strong></p>
      <fieldset className="mt-4">
        <legend className="mb-1 text-[length:calc(16px*var(--fs))] font-semibold text-navy-900">Added roles</legend>
        <ul className="divide-y divide-line-soft">
          {options.map((r) => (
            <li key={r}>
              <label className="flex min-h-[52px] cursor-pointer items-start gap-3 py-2.5">
                <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-navy-900" disabled={self} checked={picked.includes(r)} onChange={(e) => setPicked((s) => (e.target.checked ? [...s, r] : s.filter((x) => x !== r)))} />
                <span className="min-w-0">
                  <span className="block text-[length:calc(16px*var(--fs))] font-semibold text-navy-900">{roleName(r)}</span>
                  <span className="block text-[length:calc(15px*var(--fs))] text-ink-nav">{permissionsOfRole(r).slice(0, 3).map((p) => PERMISSION_LABELS[p]).join(', ')}{permissionsOfRole(r).length > 3 ? ` and ${permissionsOfRole(r).length - 3} more` : ''}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
      {conflict && <p role="alert" className="mt-2 text-[length:calc(15.5px*var(--fs))] text-danger-ink">{conflict}</p>}
      <div className="mt-4 flex justify-end"><Button disabled={!changed || !!conflict || self} onClick={() => setReview(true)}>Review role changes</Button></div>
      {history.length > 0 && (
        <details className="mt-3 text-[length:calc(15px*var(--fs))]">
          <summary className="min-h-11 cursor-pointer py-2 font-semibold text-navy-900">Role history</summary>
          <ul className="space-y-1.5 text-ink-nav">{history.map((h) => <li key={h.id}>{roleName(h.roleId)}: from {formatDate(h.assignedAt)}{h.endedAt ? ` to ${formatDate(h.endedAt)}` : ''}, approved by {who(h.assignedBy)}</li>)}</ul>
        </details>
      )}
      {review && (
        <StepUpDialog title="Request role changes" action="account-roles" confirmLabel="Send for approval" payload={{ id: u.id, roles: next }} onCancel={() => setReview(false)}
          onApply={async (reason, challengeId) => { const r = await setAccountRoles(u.id, next, me, reason, challengeId); setReview(false); onSaved(`Sent for approval (${r.ref}). Nothing changes until a second person approves.`) }}>
          <p className="text-[length:calc(16px*var(--fs))] text-navy-900">{u.fullName}</p>
          <ul className="mt-2 space-y-1 text-[length:calc(16px*var(--fs))] text-navy-900">
            {options.filter((r) => current.includes(r) !== picked.includes(r)).map((r) => <li key={r}>{picked.includes(r) ? 'Add' : 'Remove'}: <strong>{roleName(r)}</strong></li>)}
          </ul>
        </StepUpDialog>
      )}
    </Panel>
  )
}

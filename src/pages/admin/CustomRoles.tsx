import { useState } from 'react'
import { useAuth } from '@/auth/useAuth'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { FieldLabel, TextInput } from '@/components/ui/Field'
import { Panel } from '@/components/ui/Panel'
import { StatusLabel } from '@/components/ui/StatusLabel'
import { PERMISSION_GROUPS, PERMISSION_LABELS } from '@/config/permissions'
import { customRoles, holdersOf, type CustomRole } from '@/config/userRoles'
import { Plus } from '@/icons'
import { ServiceError } from '@/services/mockApi'
import { createCustomRole, newRoleErrors, setRoleArchived, type NewRole } from '@/services/userService'

/** Custom roles: add one, see who has it, archive or restore it. Permissions are edited in the table above. */
export function CustomRolesPanel({ onMessage }: { onMessage: (m: { ok: boolean; text: string }) => void }) {
  const { user } = useAuth()
  const [adding, setAdding] = useState(false)
  const all = customRoles({ archived: true })
  const act = async (r: CustomRole) => {
    try { await setRoleArchived(r.id, !r.archivedAt, user!); onMessage({ ok: true, text: `${r.name} ${r.archivedAt ? 'restored' : 'archived'}.` }) } catch (e) { onMessage({ ok: false, text: e instanceof ServiceError ? e.message : 'The role could not be changed.' }) }
  }
  return (
    <Panel className="mt-4" title="Custom roles" actions={<Button size="sm" variant="secondary" icon={<Plus />} onClick={() => setAdding(true)}>Add role</Button>}>
      {all.length === 0 ? <p className="text-[length:calc(16px*var(--fs))] text-ink-nav">No custom roles yet.</p> : (
        <ul className="divide-y divide-line-soft">
          {all.map((r) => {
            const n = holdersOf(r.id).length
            return (
              <li key={r.id} className="flex flex-wrap items-center gap-3 py-3">
                <span className="min-w-0 flex-1 basis-[220px]">
                  <span className="block text-[length:calc(16px*var(--fs))] font-semibold text-navy-900">{r.name}</span>
                  <span className="block text-[length:calc(15px*var(--fs))] text-ink-nav">{r.description ? `${r.description} · ` : ''}{r.permissions.length} permission{r.permissions.length === 1 ? '' : 's'} · {n} account{n === 1 ? '' : 's'}</span>
                </span>
                {r.archivedAt && <StatusLabel status="Archived" tone="neutral" />}
                <Button size="sm" variant="secondary" onClick={() => act(r)}>{r.archivedAt ? 'Restore' : 'Archive'}</Button>
              </li>
            )
          })}
        </ul>
      )}
      {adding && <AddRole onClose={() => setAdding(false)} onDone={(r) => { setAdding(false); onMessage({ ok: true, text: `${r.name} added. Open an account in User Accounts to give it this role.` }) }} />}
    </Panel>
  )
}

function AddRole({ onClose, onDone }: { onClose: () => void; onDone: (r: CustomRole) => void }) {
  const { user } = useAuth()
  const [f, setF] = useState<NewRole>({ name: '', description: '', permissions: [] })
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const e = newRoleErrors(f)
  const submit = async () => {
    setTried(true); setErr(null)
    if (Object.keys(e).length) return
    setBusy(true)
    try { onDone(await createCustomRole(f, user!)) } catch (x) { setErr(x instanceof ServiceError ? x.message : 'The role could not be added.') } finally { setBusy(false) }
  }
  return (
    <ConfirmDialog title="Add a role" confirmLabel="Add role" busy={busy} onCancel={onClose} onConfirm={submit}>
      <div className="space-y-4 text-left">
        <FieldLabel label="Role name" required error={tried && e.name}><TextInput value={f.name} maxLength={60} onChange={(x) => setF({ ...f, name: x.target.value })} aria-invalid={tried && !!e.name} /></FieldLabel>
        <FieldLabel label="Description"><TextInput value={f.description} maxLength={120} onChange={(x) => setF({ ...f, description: x.target.value })} /></FieldLabel>
        <fieldset>
          <legend className="text-[length:calc(16px*var(--fs))] font-semibold text-navy-900">Permissions <span className="text-danger-ink">*</span></legend>
          {tried && e.permissions && <p className="mt-1 text-[length:calc(15px*var(--fs))] text-danger-ink">{e.permissions}</p>}
          <div className="mt-2 max-h-[38dvh] overflow-y-auto rounded-[var(--radius-control)] border border-line px-3">
            {PERMISSION_GROUPS.map((g) => (
              <div key={g.id} className="py-2">
                <p className="label-caps py-1">{g.name}</p>
                {g.permissions.map((p) => (
                  <label key={p} className="flex min-h-11 cursor-pointer items-center gap-3 text-[length:calc(16px*var(--fs))] text-navy-900">
                    <input type="checkbox" className="size-5 shrink-0 accent-navy-900" checked={f.permissions.includes(p)} onChange={(x) => setF({ ...f, permissions: x.target.checked ? [...f.permissions, p] : f.permissions.filter((y) => y !== p) })} />
                    {PERMISSION_LABELS[p]}
                  </label>
                ))}
              </div>
            ))}
          </div>
        </fieldset>
        {err && <p role="alert" className="text-[length:calc(15px*var(--fs))] text-danger-ink">{err}</p>}
      </div>
    </ConfirmDialog>
  )
}

import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/auth/useAuth'
import { ActionStack } from '@/components/ui/ActionStack'
import { BackLink } from '@/components/ui/BackLink'
import { Button } from '@/components/ui/Button'
import { FieldLabel, Select, TextInput } from '@/components/ui/Field'
import { PageHeader } from '@/components/ui/PageHeader'
import { Panel } from '@/components/ui/Panel'
import { focusFirstInvalid } from '@/lib/validation'
import { AREAS } from '@/mocks/residents'
import { ServiceError } from '@/services/mockApi'
import { createResident, householdAt, newResidentErrors, possibleDuplicates, type NewResidentInput } from '@/services/residentService'
import { CIVIL_LABEL, fullName } from './common'

const EMPTY: NewResidentInput = { lastName: '', firstName: '', middleName: '', suffix: '', sex: '', birthDate: '', civilStatus: '', houseNo: '', street: '', contactNo: '', voter: '', residentSince: '', pwd: false, soloParent: false, fourPs: false, oscaId: '' }

/** One new master list record, typed in by the Secretary (for people not in the import file). */
export function AddResidentPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [f, setF] = useState<NewResidentInput>(EMPTY)
  const [tried, setTried] = useState(false)
  const [different, setDifferent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const errs = newResidentErrors(f)
  const e = (k: keyof NewResidentInput) => (tried ? errs[k] : undefined)
  const set = (k: keyof NewResidentInput) => (x: { target: { value: string } }) => { setF((s) => ({ ...s, [k]: x.target.value })); setDifferent(false) }
  const dups = useMemo(() => (f.firstName.trim() && f.lastName.trim() ? possibleDuplicates({ ...f, contactNo: f.contactNo || undefined }) : []), [f])
  const house = f.houseNo.trim() && f.street ? householdAt(f.houseNo, f.street) : undefined
  const text = (k: 'lastName' | 'firstName' | 'middleName' | 'suffix' | 'houseNo' | 'contactNo' | 'residentSince' | 'oscaId' | 'birthDate', label: string, required = false, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <FieldLabel label={label} required={required} error={e(k)}><TextInput value={f[k]} onChange={set(k)} aria-invalid={!!e(k)} {...props} /></FieldLabel>
  )
  const save = async () => {
    setTried(true); setErr(null)
    if (Object.keys(errs).length) { focusFirstInvalid(); return }
    if (dups.length && !different) { setErr('Check the possible duplicate first.'); return }
    setBusy(true)
    try { const r = await createResident(f, different, user!); navigate(`/residents/${r.id}`, { replace: true }) } catch (x) { setErr(x instanceof ServiceError ? x.message : 'The record could not be saved. Please try again.'); setBusy(false) }
  }
  const check = 'flex min-h-11 items-center gap-3 text-[length:calc(16px*var(--fs))] text-navy-900'
  return (
    <>
      <BackLink fallbackTo="/residents" fallbackLabel="Resident Master List" />
      <PageHeader title="Add Resident" />
      <p className="mb-4 text-[length:calc(16px*var(--fs))] text-ink-nav">Fields marked <span className="text-danger-ink">*</span> are required.</p>
      <div className="max-w-[980px] space-y-4">
        <Panel title="Personal information">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {text('lastName', 'Last name', true)}{text('firstName', 'First name', true)}{text('middleName', 'Middle name')}{text('suffix', 'Suffix', false, { placeholder: 'Jr., III' })}
            {text('birthDate', 'Birthdate', true, { type: 'date', max: new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' }) })}
            <FieldLabel label="Sex" required error={e('sex')}><Select value={f.sex} onChange={set('sex')} aria-invalid={!!e('sex')}><option value="">Select</option><option value="female">Female</option><option value="male">Male</option></Select></FieldLabel>
            <FieldLabel label="Civil status" required error={e('civilStatus')}><Select value={f.civilStatus} onChange={set('civilStatus')} aria-invalid={!!e('civilStatus')}><option value="">Select</option>{Object.entries(CIVIL_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></FieldLabel>
            {text('contactNo', 'Mobile number', false, { inputMode: 'tel', placeholder: '09XXXXXXXXX' })}
          </div>
        </Panel>
        <Panel title="Address and residency">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {text('houseNo', 'House number', true)}
            <FieldLabel label="Street" required error={e('street')}><Select value={f.street} onChange={set('street')} aria-invalid={!!e('street')}><option value="">Select</option>{AREAS.map((a) => <option key={a}>{a}</option>)}</Select></FieldLabel>
            {text('residentSince', 'Resident since (year)', false, { inputMode: 'numeric', maxLength: 4 })}
            <FieldLabel label="Registered voter" required error={e('voter')}><Select value={f.voter} onChange={set('voter')} aria-invalid={!!e('voter')}><option value="">Select</option><option value="yes">Yes</option><option value="no">No</option></Select></FieldLabel>
          </div>
          {f.houseNo.trim() && f.street && <p role="status" className="mt-3 text-[length:calc(16px*var(--fs))] text-navy-900">{house ? `Will be added to household ${house.householdNo}.` : 'A new household will be created for this address.'}</p>}
        </Panel>
        <Panel title="Sectors">
          <div className="grid grid-cols-1 gap-x-6 sm:grid-cols-3">
            {([['pwd', 'Person with disability'], ['soloParent', 'Solo parent'], ['fourPs', '4Ps member']] as const).map(([k, l]) => <label key={k} className={check}><input type="checkbox" className="size-5 accent-navy-900" checked={f[k]} onChange={(x) => setF({ ...f, [k]: x.target.checked })} /> {l}</label>)}
          </div>
          <div className="mt-3 max-w-[300px]">{text('oscaId', 'OSCA ID number')}</div>
          <p className="mt-2 text-[length:calc(15px*var(--fs))] text-ink-nav">Senior citizen is set from the birthdate.</p>
        </Panel>
        {dups.length > 0 && (
          <div role="alert" className="rounded-[var(--radius-card)] border border-warning bg-warning-tint px-5 py-4 text-[length:calc(16px*var(--fs))] text-navy-900">
            <p className="font-semibold">Possible duplicate</p>
            <ul className="mt-1">{dups.map((d) => <li key={d.resident.id} className="py-1"><Link to={`/residents/${d.resident.id}`} className="font-semibold text-info underline">{fullName(d.resident)}, {d.resident.residentNo}</Link>: {d.reasons.join(', ').toLowerCase()}</li>)}</ul>
            <label className={check}><input type="checkbox" className="size-5 accent-navy-900" checked={different} onChange={(x) => { setDifferent(x.target.checked); setErr(null) }} /> This is a different person</label>
          </div>
        )}
        {err && <p role="alert" className="text-[length:calc(16px*var(--fs))] font-semibold text-danger-ink">{err}</p>}
        <ActionStack><Button loading={busy} onClick={save}>Save resident</Button><Button variant="secondary" onClick={() => navigate('/residents')}>Cancel</Button></ActionStack>
      </div>
    </>
  )
}

import { useRef, useState } from 'react'
import { useAuth } from '@/auth/useAuth'
import { ActionStack } from '@/components/ui/ActionStack'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { FieldLabel, TextInput } from '@/components/ui/Field'
import { Panel } from '@/components/ui/Panel'
import { CheckCircle2, Download, Search } from '@/icons'
import { formatDateTime } from '@/lib/format'
import { formatBytes } from '@/lib/uploads'
import { backupPasswordError, checkBackup, createBackup, lastBackup, type BackupSummary } from '@/services/backupService'
import { ServiceError } from '@/services/mockApi'

/** Save everything to one locked file for a flash drive, and check that a saved file opens. */
export function BackupPanel({ onSaved }: { onSaved: () => void }) {
  const { user } = useAuth()
  const [mode, setMode] = useState<null | 'save' | 'check'>(null)
  const [pw, setPw] = useState('')
  const [again, setAgain] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [done, setDone] = useState<{ title: string; summary: BackupSummary } | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const last = lastBackup()
  const open = (m: 'save' | 'check') => { setMode(m); setPw(''); setAgain(''); setTried(false); setErr(null) }
  const pwErr = mode === 'save' ? backupPasswordError(pw, again) : pw ? null : 'Enter the backup password.'
  const go = async () => {
    setTried(true); setErr(null)
    if (pwErr) return
    setBusy(true)
    try {
      if (mode === 'save') {
        const b = await createBackup(pw, user!)
        const a = document.createElement('a')
        a.href = URL.createObjectURL(b.blob); a.download = b.name; a.click()
        window.setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
        setDone({ title: `${b.name} (${formatBytes(b.blob.size)}) was saved to this computer's Downloads folder. Copy it to your flash drive.`, summary: b.summary })
        onSaved()
      } else {
        const summary = await checkBackup(file!, pw, user!)
        setDone({ title: `${file!.name} opens correctly.`, summary })
      }
      setMode(null)
    } catch (e) { setErr(e instanceof ServiceError ? e.message : 'The backup could not be completed.') } finally { setBusy(false) }
  }
  return (
    <Panel className="mt-4" title="Backup">
      <p className="max-w-[760px] text-[length:calc(16px*var(--fs))] text-ink-nav">Saves all records, settings, the activity log and uploaded files kept in this browser to one file locked with a password. Account passwords are not included.</p>
      <p className="mt-1 text-[length:calc(16px*var(--fs))] text-navy-900">{last ? `Last backup: ${formatDateTime(last.at)}` : 'No backup saved from this computer yet.'}</p>
      <div className="mt-4">
        <ActionStack>
          <Button icon={<Download />} onClick={() => open('save')}>Back up now</Button>
          <Button variant="secondary" icon={<Search />} onClick={() => input.current?.click()}>Check a backup file</Button>
        </ActionStack>
      </div>
      <input ref={input} type="file" accept=".bmis" className="sr-only" tabIndex={-1} aria-label="Backup file" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) { setFile(f); open('check') } }} />
      {done && (
        <div role="status" className="mt-4 rounded-[var(--radius-control)] bg-success-tint px-4 py-3 text-[length:calc(16px*var(--fs))] text-navy-900">
          <p className="flex items-start gap-2 font-semibold"><CheckCircle2 className="icon-line w-5 text-success" />{done.title}</p>
          <p className="mt-1">Made {formatDateTime(done.summary.createdAt)} by {done.summary.createdBy}. {done.summary.counts.map(([k, n]) => `${k}: ${n}`).join(' · ')}</p>
        </div>
      )}
      {mode && (
        <ConfirmDialog title={mode === 'save' ? 'Back up now' : 'Check this backup'} confirmLabel={mode === 'save' ? 'Save file' : 'Check file'} busy={busy} onCancel={() => setMode(null)} onConfirm={go}>
          <p>{mode === 'save' ? 'The file holds residents’ personal information. Choose a password to lock it and keep that password somewhere safe. Without it, the file cannot be opened.' : file?.name}</p>
          <div className="mt-3 space-y-3 text-left">
            <FieldLabel label="Backup password" required error={tried && (mode === 'check' || pw.length < 12) && pwErr}><TextInput type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} aria-invalid={tried && !!pwErr} /></FieldLabel>
            {mode === 'save' && <FieldLabel label="Type it again" required error={tried && pw.length >= 12 && pwErr}><TextInput type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} aria-invalid={tried && pw.length >= 12 && !!pwErr} /></FieldLabel>}
            {err && <p role="alert" className="text-[length:calc(15px*var(--fs))] text-danger-ink">{err}</p>}
          </div>
        </ConfirmDialog>
      )}
    </Panel>
  )
}

import { SealWatermark } from '@/components/layout/SealWatermark'
import { AlertCircle, ArrowLeft, Eye, EyeOff } from '@/icons'
import { useState, type FormEvent } from 'react'
import { useLocation } from 'react-router-dom'
import { EXPIRED_KEY, RESET_SIGNOUT_KEY } from '@/auth/AuthContext'
import { useAuth } from '@/auth/useAuth'
import { BarangaySeal } from '@/components/layout/BarangaySeal'
import { Button } from '@/components/ui/Button'
import { LawLink } from '@/components/ui/LawLink'
import { APP_CONFIG } from '@/config/app'
import { BARANGAY } from '@/config/barangay'
import { ROLES } from '@/config/permissions'
import { cn } from '@/lib/cn'
import { useSmoothNavigate } from '@/lib/transition'
import { ServiceError } from '@/services/mockApi'
import type { User } from '@/types/auth'
import { PublicLayout } from './PublicLayout'

const field =
  'h-12 w-full rounded-lg border bg-surface px-4 text-[length:calc(17px*var(--fs))] text-navy-900 placeholder:text-ink-subtle transition-[border-color,box-shadow] duration-200 focus:border-navy-600 focus:shadow-[0_0_0_4px_rgba(44,88,113,0.12)] focus:outline-none'

/** Shown once (after an automatic sign-out). */
const once = (key: string) => {
  try { const v = sessionStorage.getItem(key) === '1'; sessionStorage.removeItem(key); return v } catch { return false }
}
/** The page the person was opening, when it belongs to their portal; otherwise their dashboard. */
function landing(user: User, from?: string) {
  if (!from || !from.startsWith('/')) return '/dashboard'
  const portal = from.startsWith('/my/') ? 'resident' : from.startsWith('/admin/') && from !== '/admin/security' ? 'admin' : null
  const own = ROLES[user.roleId].portal
  return portal ? (portal === own ? from : '/dashboard') : own === 'personnel' || ['/notifications', '/account'].includes(from) ? from : '/dashboard'
}

/** One sign-in form for everyone. The account's role decides which portal opens. */
export function LoginPage() {
  const go = useSmoothNavigate()
  const { signIn } = useAuth()
  const from = (useLocation().state as { from?: string } | null)?.from
  const [expired] = useState(() => once(EXPIRED_KEY))
  const [byReset] = useState(() => once(RESET_SIGNOUT_KEY))
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(false)
  const [show, setShow] = useState(false)
  const [touched, setTouched] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  const badEmail = identifier.includes('@') && !/^\S+@\S+\.\S+$/.test(identifier.trim())
  const idError = touched && !identifier.trim() ? 'Enter your username or email.' : touched && badEmail ? 'Enter a valid email.' : null
  const pwError = touched && !password ? 'Enter your password.' : null

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setTouched(true)
    setNotice(null)
    if (!identifier.trim() || !password || badEmail) return
    setBusy(true)
    try {
      const { user, mustChangePassword } = await signIn({ identifier: identifier.trim(), password, remember })
      go(mustChangePassword ? '/account' : landing(user, from), 'forward')
    } catch (err) {
      setNotice(err instanceof ServiceError ? err.message : 'Sign-in failed. Please try again.')
    } finally {
      setBusy(false)
    }
  }
  const banner = 'mb-4 rounded-[var(--radius-control)] bg-sky-100 px-4 py-3 text-[length:calc(16px*var(--fs))] text-navy-900'

  return (
    <PublicLayout minimal>
      <div className="mx-auto max-w-[1000px] px-4 py-8 sm:px-6 sm:py-12">
        <button type="button" onClick={() => go('/', 'back')} className="bmis-press -ml-1 mb-4 inline-flex min-h-11 items-center gap-1.5 rounded-full px-1 text-[length:calc(15.5px*var(--fs))] font-semibold text-ink-muted hover:text-navy-900">
          <ArrowLeft className="size-4" /> Back to home
        </button>
        {byReset && <p role="status" className={banner}>Your password was changed, so you were signed out. Please sign in with your new password.</p>}
        {expired && <p role="status" className={banner}>You were signed out after {APP_CONFIG.sessionMinutes} minutes without activity. Please sign in again.</p>}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
          <aside className="bmis-rise relative hidden flex-col items-center justify-center overflow-hidden rounded-lg bg-gradient-to-b from-navy-900 to-navy-800 p-8 text-center text-white md:flex">
            <SealWatermark onDark size={360} />
            <BarangaySeal onDark className="relative size-20" />
            <p className="relative mt-5 font-display text-[length:calc(28px*var(--fs))] leading-tight font-extrabold tracking-tight">Welcome to {BARANGAY.name}</p>
            <p className="relative mt-2 text-[length:calc(16px*var(--fs))] text-white/85">One sign-in for residents and barangay personnel.</p>
          </aside>

          <section className="bmis-rise bmis-rise-2 rounded-lg border border-line bg-surface px-5 py-7 sm:p-7 md:p-9">
            <h1 className="font-display text-[length:calc(26px*var(--fs))] leading-tight font-extrabold tracking-tight text-navy-900 sm:text-[length:calc(28px*var(--fs))]">Sign in</h1>
            <form onSubmit={submit} noValidate className="mt-6 space-y-4">
              <label className="block">
                <span className="mb-1.5 block text-[length:calc(16px*var(--fs))] font-semibold text-navy-900">Username or email</span>
                <input className={cn(field, idError ? 'border-danger' : 'border-line')} autoComplete="username" autoCapitalize="none" value={identifier} onChange={(e) => setIdentifier(e.target.value)} aria-invalid={!!idError} aria-describedby={idError ? 'id-err' : undefined} />
                {idError && <span id="id-err" className="mt-1 block text-[length:calc(15px*var(--fs))] text-danger-ink">{idError}</span>}
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[length:calc(16px*var(--fs))] font-semibold text-navy-900">Password</span>
                <span className="relative block">
                  <input className={cn(field, 'pr-12', pwError ? 'border-danger' : 'border-line')} type={show ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={!!pwError} aria-describedby={pwError ? 'pw-err' : undefined} />
                  <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'} className="absolute top-1/2 right-1 grid size-11 -translate-y-1/2 place-items-center rounded-lg text-ink-muted hover:text-navy-900">
                    {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
                  </button>
                </span>
                {pwError && <span id="pw-err" className="mt-1 block text-[length:calc(15px*var(--fs))] text-danger-ink">{pwError}</span>}
              </label>

              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <label className="flex min-h-11 items-center gap-2 text-[length:calc(15.5px*var(--fs))] whitespace-nowrap text-navy-900">
                  <input type="checkbox" className="size-5 shrink-0 accent-[#002132]" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
                  Remember me
                </label>
                <button type="button" onClick={() => go('/forgot-password', 'forward')} className="min-h-11 text-[length:calc(15.5px*var(--fs))] font-semibold whitespace-nowrap text-info hover:underline">Forgot password?</button>
              </div>

              {notice && (
                <p role="alert" className="bmis-rise flex items-start gap-2.5 rounded-lg border border-danger/25 bg-danger-tint px-4 py-3 text-[length:calc(15.5px*var(--fs))] text-navy-900">
                  <AlertCircle className="icon-line w-4 text-danger" />
                  <span>
                    {notice}
                    {notice.startsWith('Status: Rejected') && <button type="button" onClick={() => go('/register', 'forward')} className="mt-1.5 block font-semibold text-info underline">Register again</button>}
                  </span>
                </p>
              )}

              <Button type="submit" loading={busy} className="bmis-press h-12 w-full rounded-lg text-[length:calc(17px*var(--fs))]">Sign in</Button>
            </form>
            <div className="mt-5 border-t border-line-soft pt-5 text-center">
              <p className="text-[length:calc(15.5px*var(--fs))] text-ink-nav">New resident?</p>
              <Button variant="secondary" onClick={() => go('/register', 'forward')} className="mt-2 h-12 w-full rounded-lg text-[length:calc(17px*var(--fs))]">Create account</Button>
              <button type="button" onClick={() => go('/register/status', 'forward')} className="mt-1 min-h-11 text-[length:calc(15.5px*var(--fs))] font-semibold text-info hover:underline">Check my registration status</button>
            </div>
            <p className="mt-4 text-[length:calc(15px*var(--fs))] leading-relaxed text-ink-muted">Personal information is protected by the <LawLink />.</p>
          </section>
        </div>
      </div>
    </PublicLayout>
  )
}

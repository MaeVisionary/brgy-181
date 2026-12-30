import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { buttonClass } from '@/components/ui/Button'
import { applyTextSize, readTextSize } from './TextSizeControl'
import { readConsent, saveConsent, type ConsentChoice } from '@/lib/consent'

const ITEMS: { title: string; body: string; tag: string }[] = [
  { title: 'Sign-in and security', body: 'Your sign-in session, failed sign-in count and the activity log.', tag: 'Always on' },
  { title: 'Records you submit', body: 'In this trial version, your registration, requests and files stay in this browser.', tag: 'Always on' },
  { title: 'Preferences and drafts', body: 'Your text size and unfinished forms, so you can continue later.', tag: 'Optional' },
]

/** Cookie and device storage notice. Shown until the person chooses; the footer link opens it again. */
export function CookieConsent() {
  const [open, setOpen] = useState(() => readConsent() === null)
  useEffect(() => {
    const show = () => setOpen(true)
    window.addEventListener('bmis:consent-open', show)
    return () => window.removeEventListener('bmis:consent-open', show)
  }, [])
  if (!open) return null
  const choose = (c: ConsentChoice) => {
    saveConsent(c)
    if (c === 'all') applyTextSize(readTextSize())
    setOpen(false)
  }
  return (
    <section role="dialog" aria-label="Cookies and saved data" className="fixed inset-x-0 bottom-0 z-[55] p-3 sm:p-5 print:hidden">
      <div className="mx-auto max-h-[85dvh] max-w-[860px] overflow-y-auto rounded-2xl border border-line bg-surface p-5 shadow-2xl sm:p-6">
        <h2 className="font-display text-[length:calc(19px*var(--fs))] font-bold text-navy-900">Cookies and saved data</h2>
        <p className="mt-1 text-[length:calc(15.5px*var(--fs))] text-ink-nav">This portal saves the items below in your browser. We do not use advertising or tracking cookies.</p>
        <ul className="mt-3 divide-y divide-line-soft">
          {ITEMS.map((i) => (
            <li key={i.title} className="flex items-start justify-between gap-4 py-2.5">
              <span className="min-w-0">
                <span className="block text-[length:calc(15.5px*var(--fs))] font-semibold text-navy-900">{i.title}</span>
                <span className="block text-[length:calc(15px*var(--fs))] text-ink-muted">{i.body}</span>
              </span>
              <span className="shrink-0 text-[length:calc(14.5px*var(--fs))] text-ink-nav">{i.tag}</span>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Link to="/privacy" className="inline-flex min-h-11 items-center text-[length:calc(15.5px*var(--fs))] font-semibold text-info underline">Privacy Policy</Link>
          <span className="grid w-full grid-cols-1 gap-2 sm:ml-auto sm:flex sm:w-auto sm:gap-3">
            <button type="button" onClick={() => choose('necessary')} className={buttonClass('secondary', 'md')}>Necessary only</button>
            <button type="button" onClick={() => choose('all')} className={buttonClass('primary', 'md')}>Accept all</button>
          </span>
        </div>
      </div>
    </section>
  )
}

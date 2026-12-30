import { Link } from 'react-router-dom'
import { openConsent } from '@/lib/consent'
import { cn } from '@/lib/cn'

/** Privacy Policy and Terms of Use links for the bottom of a page. */
export function LegalLinks({ className }: { className?: string }) {
  const link = 'inline-flex min-h-11 items-center font-semibold text-info hover:underline'
  return (
    <nav aria-label="Privacy and terms" className={cn('flex flex-wrap items-center gap-x-5 text-[length:calc(15px*var(--fs))]', className)}>
      <Link to="/privacy" className={link}>Privacy Policy</Link>
      <Link to="/terms" className={link}>Terms of Use</Link>
      <button type="button" onClick={openConsent} className={link}>Cookie settings</button>
    </nav>
  )
}

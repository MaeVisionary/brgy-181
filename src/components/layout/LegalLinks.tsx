import { Link } from 'react-router-dom'
import { cn } from '@/lib/cn'

/** Privacy Notice and Terms of Use links for the bottom of a page. */
export function LegalLinks({ className }: { className?: string }) {
  const link = 'inline-flex min-h-11 items-center font-semibold text-info hover:underline'
  return (
    <nav aria-label="Privacy and terms" className={cn('flex flex-wrap items-center gap-x-5 text-[length:calc(14px*var(--fs))]', className)}>
      <Link to="/privacy" className={link}>Privacy Notice</Link>
      <Link to="/terms" className={link}>Terms of Use</Link>
    </nav>
  )
}

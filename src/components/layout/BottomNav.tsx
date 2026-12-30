import { NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '@/auth/useAuth'
import { cn } from '@/lib/cn'
import { useVisibleNav } from './Sidebar'

/** Most-used destinations first. */
const PRIORITY = [
  '/dashboard',
  '/my/transactions',
  '/my/documents',
  '/documents/approvals',
  '/documents',
  '/residents/registrations',
  '/inventory',
  '/borrowing',
  '/cases',
  '/residents',
  '/reports',
  '/analytics',
  '/admin/users',
  '/admin/roles',
  '/admin/activity',
  '/notifications',
]

const SHORT: Record<string, string> = {
  '/dashboard': 'Home',
  '/my/transactions': 'Activity',
  '/my/documents': 'Requests',
  '/documents': 'Requests',
  '/documents/approvals': 'Approvals',
  '/residents/registrations': 'Sign-ups',
  '/residents': 'Residents',
  '/inventory': 'Equipment',
  '/borrowing': 'Borrowing',
  '/cases': 'Cases',
  '/reports': 'Reports',
  '/analytics': 'Analytics',
  '/admin/users': 'Users',
  '/admin/roles': 'Roles',
  '/admin/activity': 'Activity',
  '/notifications': 'Alerts',
}

/** Phone navigation: up to five main destinations. Everything else is in the menu (☰) at the top. */
export function BottomNav() {
  const { user } = useAuth()
  const groups = useVisibleNav()
  const { pathname } = useLocation()
  if (!user) return null
  const items = PRIORITY.map((p) => groups.find((g) => g.path === p)).filter((g): g is NonNullable<typeof g> => !!g).slice(0, 5)
  const active = (p: string) => pathname === p || (p !== '/dashboard' && pathname.startsWith(p + '/') && !items.some((o) => o.path !== p && o.path!.startsWith(p + '/') && pathname.startsWith(o.path!)))

  return (
    <>
      <nav aria-label="Main" className="shrink-0 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        <ul className="grid" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
          {items.map((g) => {
            const Icon = g.icon
            const on = active(g.path!)
            return (
              <li key={g.path}>
                <NavLink to={g.path!} end={g.path === '/dashboard'} aria-current={on ? 'page' : undefined} className={cn('flex min-h-[56px] flex-col items-center justify-start gap-0.5 pt-2 pb-1 text-[length:min(calc(13px*var(--fs)),4vw)] font-semibold', on ? 'text-navy-900' : 'text-ink-muted')}>
                  <Icon className={cn('size-[22px] shrink-0', on && 'text-info')} />
                  <span className="line-clamp-2 max-w-full px-0.5 text-center leading-tight">{SHORT[g.path!] ?? g.label}</span>
                </NavLink>
              </li>
            )
          })}
        </ul>
      </nav>

    </>
  )
}

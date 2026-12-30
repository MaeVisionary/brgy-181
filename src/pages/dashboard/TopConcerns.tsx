import { Link } from 'react-router-dom'
import { ChevronRight } from '@/icons'
import { useAuth } from '@/auth/useAuth'
import { Badge } from '@/components/ui/Badge'
import { Panel } from '@/components/ui/Panel'
import { PRIORITY_LABEL } from '@/concerns/engine'
import { useAsync } from '@/hooks/useAsync'
import { listIssues } from '@/services/concernService'

/** The five open community concerns to look at first, with the reason for each place. */
export function TopConcerns() {
  const { user } = useAuth()
  const open = useAsync(() => listIssues(user!), [user]).data?.filter((i) => !['resolved', 'closed'].includes(i.status))
  return (
    <Panel title="Priority concerns" bodyClassName="px-0 py-0" actions={<Link to="/concerns" className="inline-flex min-h-11 items-center font-semibold text-info hover:underline">View all</Link>}>
      {!open ? <div className="h-32 animate-pulse" /> : open.length === 0 ? <p className="px-5 py-5 text-[length:calc(16px*var(--fs))] text-ink-nav">No open community concerns.</p> : (
        <ol className="divide-y divide-line-soft">
          {open.slice(0, 5).map((i) => (
            <li key={i.id}>
              <Link to={`/concerns/${i.id}`} className="flex min-h-[64px] items-center gap-3 px-5 py-3 hover:bg-sky-50">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-sky-100 font-semibold tabular-nums text-navy-900">{i.rank}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[length:calc(16px*var(--fs))] font-semibold break-words text-navy-900">{i.title}</span>
                  <span className="block text-[length:calc(15px*var(--fs))] text-ink-nav">{i.rankReason}</span>
                </span>
                <Badge tone={i.priority === 'critical' ? 'danger' : i.priority === 'high' ? 'warning' : 'neutral'}>{PRIORITY_LABEL[i.priority]}</Badge>
                <ChevronRight className="size-4 shrink-0 text-ink-subtle" />
              </Link>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  )
}

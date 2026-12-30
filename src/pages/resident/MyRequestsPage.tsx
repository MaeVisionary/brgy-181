import { ChevronRight, FilePlus2, FileText } from '@/icons'
import { Link } from 'react-router-dom'
import { StatusLabel } from '@/components/ui/StatusLabel'
import { STATUSES_BY_KIND, documentStatusForResident } from '@/lib/residentStatus'
import { ButtonLink } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { Pagination, usePaged } from '@/components/ui/Pagination'
import { PageHeader } from '@/components/ui/PageHeader'
import { Card } from '@/components/ui/Panel'
import { getDocumentType } from '@/documents/catalog'
import { useAsync } from '@/hooks/useAsync'
import { useDocActor } from '@/hooks/useDocActor'
import { formatDateTime } from '@/lib/format'
import { matchesSearch } from '@/components/ui/ListSearch'
import { useStickyState } from '@/hooks/useStickyState'
import { useUrlFilter } from '@/hooks/useUrlFilter'
import { NoMatch, ResidentFilters } from './ListFilters'
import { listRequests } from '@/services/documentService'

/** Resident portal: only the signed-in resident's own requests (filtered by the service). */
export function MyRequestsPage() {
  const actor = useDocActor()
  const { data: all, loading } = useAsync(() => listRequests(actor!), [actor])
  const data = all?.filter((r) => getDocumentType(r.typeId).category !== 'case')
  const [q, setQ] = useStickyState('q', '')
  const [status, setStatus] = useUrlFilter<string>('status', '', ['', ...STATUSES_BY_KIND.document])
  const rows = (data ?? []).filter((r) => (!status || documentStatusForResident(r.status) === status) && matchesSearch(q, [r.referenceNo, getDocumentType(r.typeId).name]))
  const paged = usePaged(rows)

  return (
    <>
      <PageHeader
        title="Document Requests"
        subtitle="Certificates and clearances you requested, and where each one is. Complaints and reports are under My Complaints."
        actions={
          <ButtonLink to="/my/documents/new" icon={<FilePlus2 className="size-4" />}>
            New request
          </ButtonLink>
        }
      />
      <Card>
        {loading ? (
          <div className="space-y-2 p-4">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-14 animate-pulse rounded bg-surface-muted" />
            ))}
          </div>
        ) : !data?.length ? (
          <EmptyState
            icon={<FileText className="size-5" />}
            title="No requests yet"
            body="Request a certificate or clearance online, then claim it at the Barangay Hall."
            action={<ButtonLink to="/my/documents/new">New request</ButtonLink>}
          />
        ) : (
          <>
          <ResidentFilters q={q} onQ={(v) => { setQ(v); paged.setPage(0) }} label="Search document or reference no." status={status} onStatus={setStatus} statuses={STATUSES_BY_KIND.document} />
          {rows.length === 0 && <NoMatch onClear={() => { setQ(''); setStatus('') }} />}
          <ul>
            {paged.slice.map((r) => (
              <li key={r.id} className="border-b border-line-soft last:border-0">
                <Link to={`/my/documents/${r.id}`} className="flex flex-wrap items-center gap-3 px-4 py-4 hover:bg-sky-50 sm:flex-nowrap sm:px-5">
                  <span className="min-w-0 flex-1">
                    <span className="block text-[length:calc(16px*var(--fs))] font-semibold text-navy-900">{getDocumentType(r.typeId).name}</span>
                    <span className="block text-[length:calc(14px*var(--fs))] text-ink-muted">
                      {r.referenceNo} · updated {formatDateTime(r.updatedAt)}
                    </span>
                  </span>
                  <StatusLabel status={documentStatusForResident(r.status)} />
                  <ChevronRight className="size-4 shrink-0 text-ink-subtle" />
                </Link>
              </li>
            ))}
          </ul>
          </>
        )}
        <Pagination page={paged.page} pages={paged.pages} total={paged.total} size={paged.size} onPage={paged.setPage} noun="requests" quiet />
      </Card>
    </>
  )
}

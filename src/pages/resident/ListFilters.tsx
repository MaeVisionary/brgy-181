import { Button } from '@/components/ui/Button'
import { Select } from '@/components/ui/Field'
import { ListSearch } from '@/components/ui/ListSearch'

/** Search and status filter above the resident's own lists. */
export function ResidentFilters({ q, onQ, label, status, onStatus, statuses }: { q: string; onQ: (v: string) => void; label: string; status: string; onStatus: (v: string) => void; statuses: readonly string[] }) {
  return (
    <div className="grid grid-cols-1 gap-3 border-b border-line-soft p-4 sm:grid-cols-[2fr_1fr]">
      <ListSearch label={label} value={q} onChange={onQ} />
      <Select aria-label="Filter by status" value={status} onChange={(e) => onStatus(e.target.value)}><option value="">All statuses</option>{statuses.map((s) => <option key={s} value={s}>{s}</option>)}</Select>
    </div>
  )
}
export function NoMatch({ onClear }: { onClear: () => void }) {
  return (
    <div role="status" className="px-5 py-8 text-center text-[length:calc(16px*var(--fs))] text-ink-nav">
      <p>Nothing matches your search.</p>
      <Button size="sm" variant="secondary" className="mt-3" onClick={onClear}>Clear filters</Button>
    </div>
  )
}

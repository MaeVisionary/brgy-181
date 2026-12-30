import { Search } from '@/icons'
import { cn } from '@/lib/cn'

/** One search box style for every list. */
export function ListSearch({ value, onChange, label, className }: { value: string; onChange: (v: string) => void; label: string; className?: string }) {
  return (
    <label className={cn('relative block', className)}>
      <span className="sr-only">{label}</span>
      <Search className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-ink-subtle" />
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={label} className="h-12 w-full rounded-[var(--radius-control)] border border-line bg-surface pr-3 pl-10 text-[length:calc(16px*var(--fs))] text-navy-900 placeholder:text-ink-subtle focus:border-navy-600 focus:outline-none" />
    </label>
  )
}

/** True when every word typed appears somewhere in the given texts. */
export function matchesSearch(query: string, texts: (string | undefined)[]): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return true
  const all = texts.filter(Boolean).join(' ').toLowerCase()
  return words.every((w) => all.includes(w))
}

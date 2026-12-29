import { ChevronLeft, ChevronRight } from '@/icons'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { cn } from '@/lib/cn'

/** Rows per page on desktop tables (Figma v3: "up to 10 rows drawn per page"). */
export const PAGE_SIZE = 10

const pagesFor = (total: number, size: number) => Math.max(1, Math.ceil(total / size))
const pageOf = <T,>(items: T[], page: number, size: number) => items.slice(page * size, page * size + size)

/**
 * Client-side paging for a list. The page number lives in the address (?page=2), so opening a
 * record and going Back returns to the same page, and refresh keeps it. Changing a filter clears it.
 * A screen with more than one paged list gives each its own `param`.
 */
export function usePaged<T>(items: T[], size = PAGE_SIZE, param = 'page') {
  const [params, setParams] = useSearchParams()
  const wanted = Math.max(0, Math.floor(Number(params.get(param)) || 1) - 1)
  const setPage = useCallback((p: number) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      if (p <= 0) next.delete(param); else next.set(param, String(p + 1))
      return next
    }, { replace: true })
  }, [param, setParams])
  const pages = pagesFor(items.length, size)
  // Out of range (deciding the last item on the last page, or an old link): show the last page there is.
  const page = Math.min(wanted, pages - 1)
  useEffect(() => {
    if (items.length > 0 && wanted > pages - 1) setPage(pages - 1)
  }, [wanted, pages, items.length, setPage])
  return { page, pages, setPage, slice: pageOf(items, page, size), total: items.length, size }
}

/** Paging that is not kept in the address (report previews). A new list starts at page 1. */
export function useLocalPaged<T>(items: T[], size = PAGE_SIZE) {
  const [at, setAt] = useState({ items, page: 0 })
  const pages = pagesFor(items.length, size)
  const page = at.items === items ? Math.min(at.page, pages - 1) : 0
  return { page, pages, setPage: (p: number) => setAt({ items, page: p }), slice: pageOf(items, page, size), total: items.length, size }
}

/** Page numbers to show: always the first and last, and the ones around the current page. Always 7 places, so buttons do not move. */
function pageNumbers(page: number, pages: number): (number | 'gap-start' | 'gap-end')[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i)
  if (page <= 3) return [0, 1, 2, 3, 4, 'gap-end', pages - 1]
  if (page >= pages - 4) return [0, 'gap-start', pages - 5, pages - 4, pages - 3, pages - 2, pages - 1]
  return [0, 'gap-start', page - 1, page, page + 1, 'gap-end', pages - 1]
}

const BTN = 'inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-[var(--radius-control)] border px-2.5 text-[length:calc(14.5px*var(--fs))] font-semibold tabular-nums transition-colors'
const STEP = 'border-transparent bg-surface-muted text-navy-900 hover:bg-sky-100 disabled:pointer-events-none disabled:opacity-40'

/**
 * "1–10 of 23" + Previous, page numbers, Next, and a "Page [n] of N" box where a page
 * number can be typed. A number that does not exist says so and stays on the current page.
 * It follows the width of its own card: narrow cards and phones get arrows and the box only.
 * `quiet` hides the whole bar when everything fits on one page.
 */
export function Pagination({ page, pages, total, size, onPage: setPageRaw, noun = 'records', quiet, className }: { page: number; pages: number; total: number; size: number; onPage: (p: number) => void; noun?: string; quiet?: boolean; className?: string }) {
  const bar = useRef<HTMLDivElement>(null)
  const errorId = useId()
  // What is being typed in the page box; null shows the current page.
  const [typed, setTyped] = useState<string | null>(null)
  const [error, setError] = useState('')
  // Another page or a filtered list: what was typed no longer applies.
  useEffect(() => { setTyped(null); setError('') }, [page, pages, total])
  // Always an exact page number, kept within range: a double tap lands on the same page, never two pages on.
  const onPage = (p: number) => {
    const to = Math.max(0, Math.min(pages - 1, p))
    setTyped(null)
    setError('')
    if (to === page) return
    setPageRaw(to)
    // The new page starts at its first row: bring the top of the list back into view if it is above the screen.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const list = bar.current?.parentElement
      const area = document.getElementById('main-scroll')
      if (list && area && list.getBoundingClientRect().top < area.getBoundingClientRect().top) list.scrollIntoView({ block: 'start' })
    }))
  }
  const goToTyped = () => {
    const text = (typed ?? String(page + 1)).trim()
    const n = /^\d+$/.test(text) ? Number(text) : NaN
    if (n >= 1 && n <= pages) return onPage(n - 1)
    setError(!text ? `Enter a page number from 1 to ${pages}.`
      : Number.isNaN(n) ? `"${text}" is not a page number. Enter 1 to ${pages}.`
      : `Page ${text} does not exist. Enter 1 to ${pages}.`)
  }
  if (total === 0 || (quiet && pages <= 1)) return null
  const from = page * size + 1
  const to = Math.min(total, from + size - 1)
  return (
    <div ref={bar} className={cn('@container border-t border-line-soft text-[length:calc(14.5px*var(--fs))] text-ink-muted', className)}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 px-4 py-3 @xl:px-5">
        <span role="status">
          {from}–{to} of {total} {noun} · {pages} {pages === 1 ? 'page' : 'pages'}
        </span>
        {pages > 1 && (
          <nav aria-label={`Pages of ${noun}`} className="flex w-full flex-wrap items-center justify-between gap-1.5 @md:w-auto @md:justify-end">
            <button type="button" disabled={page === 0} onClick={() => onPage(page - 1)} className={cn(BTN, STEP)}>
              <ChevronLeft className="size-4" /><span className="sr-only @4xl:not-sr-only">Previous</span>
            </button>
            <ul className="hidden items-center gap-1.5 @2xl:flex">
              {pageNumbers(page, pages).map((n) => typeof n !== 'number' ? (
                <li key={n} aria-hidden className="grid h-11 w-8 place-items-center text-ink-muted">…</li>
              ) : (
                <li key={n}>
                  <button type="button" aria-label={`Page ${n + 1}`} aria-current={n === page ? 'page' : undefined} onClick={() => onPage(n)}
                    className={cn(BTN, n === page ? 'border-navy-900 bg-navy-900 text-white' : 'border-line bg-surface text-navy-900 hover:bg-sky-50')}>
                    {n + 1}
                  </button>
                </li>
              ))}
            </ul>
            {/* Not a <form>: a list can sit inside one. */}
            <div className="flex items-center gap-2 whitespace-nowrap text-navy-900 @2xl:order-last @2xl:ml-2">
              <span aria-hidden className="hidden @sm:inline">Page</span>
              <input type="text" inputMode="numeric" autoComplete="off" maxLength={6} aria-label={`Go to page, 1 to ${pages}`}
                aria-invalid={!!error} aria-describedby={error ? errorId : undefined}
                value={typed ?? String(page + 1)}
                onFocus={(e) => e.target.select()}
                onClick={(e) => { if (typed === null) e.currentTarget.select() }}
                onChange={(e) => { setTyped(e.target.value); setError('') }}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); goToTyped() } }}
                className={cn('h-11 w-14 rounded-[var(--radius-control)] border bg-surface px-2 text-center text-[length:calc(14.5px*var(--fs))] font-semibold tabular-nums text-navy-900', error ? 'border-danger' : 'border-line')} />
              <span>of {pages}</span>
              <button type="button" onClick={goToTyped} className={cn(BTN, STEP)}>Go</button>
            </div>
            <button type="button" disabled={page >= pages - 1} onClick={() => onPage(page + 1)} className={cn(BTN, STEP)}>
              <span className="sr-only @4xl:not-sr-only">Next</span><ChevronRight className="size-4" />
            </button>
          </nav>
        )}
        {error && <p id={errorId} role="alert" className="w-full font-medium text-danger-ink @md:text-right">{error}</p>}
      </div>
    </div>
  )
}

import { useId, useState } from 'react'
import { CircleHelp } from '@/icons'

/** Short explanation of a technical term: shows on hover, on keyboard focus and on tap. */
export function HelpTip({ term, text }: { term: string; text: string }) {
  const id = useId()
  const [open, setOpen] = useState(false)
  return (
    <span className="relative inline-flex align-middle" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button type="button" aria-label={`What is ${term}?`} aria-describedby={open ? id : undefined} onFocus={() => setOpen(true)} onBlur={() => setOpen(false)} onClick={() => setOpen(true)} onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false) }} className="-my-3 grid size-11 place-items-center rounded-full text-ink-nav hover:text-navy-900">
        <CircleHelp className="size-[18px]" />
      </button>
      {open && <span role="tooltip" id={id} className="absolute top-[calc(100%+4px)] left-0 z-30 w-[min(300px,70vw)] rounded-[var(--radius-control)] bg-navy-900 px-3 py-2.5 text-left text-[length:calc(15px*var(--fs))] leading-snug font-normal whitespace-normal text-white shadow-lg">{text}</span>}
    </span>
  )
}

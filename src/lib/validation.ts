/**
 * Shared form rules and messages. The same functions run in the form (to show
 * the message under the field) and in the service layer (so a request that
 * skips the form is still refused). Messages are short and say what to fix.
 */

export const MSG = {
  required: (what: string) => `Enter ${what}.`,
  choose: (what: string) => `Select ${what}.`,
  yesNo: 'Select Yes or No.',
  email: 'Enter a valid email.',
  mobile: 'Use 11 digits, starting with 09.',
  year: (min: number, max: number) => `Enter a year from ${min} to ${max}.`,
  date: 'Choose a date.',
  reason: (min = 10) => `Use at least ${min} characters.`,
}

export const isEmail = (v: string) => /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[A-Za-z]{2,}$/.test(v.trim())
export const normalizeMobile = (v: string) => v.replace(/[\s()-]/g, '').replace(/^\+63/, '0')
export const isMobile = (v: string) => /^09\d{9}$/.test(normalizeMobile(v))
export const filled = (v: unknown) => (typeof v === 'string' ? v.trim().length > 0 : v !== undefined && v !== null && v !== false)

/** Year check: four digits, within range. */
export function yearProblem(v: string, min: number, max: number): string | null {
  if (!v.trim()) return MSG.year(min, max)
  if (!/^\d{4}$/.test(v.trim())) return MSG.year(min, max)
  const n = Number(v)
  return n < min || n > max ? MSG.year(min, max) : null
}

export type Errors<K extends string = string> = Partial<Record<K, string>>
export const hasErrors = (e: Errors) => Object.values(e).some(Boolean)

/** Joins field errors into one sentence for a service-layer refusal. */
export const errorSummary = (e: Errors) => Object.values(e).filter(Boolean).join(' ')

/**
 * Brings the first field marked aria-invalid into view and puts the cursor in
 * it, after React has drawn the error messages. Call right after a failed
 * submit so the button never looks unresponsive.
 */
export function focusFirstInvalid(root: ParentNode | null = typeof document !== 'undefined' ? document : null) {
  if (!root) return
  requestAnimationFrame(() => {
    const el = root.querySelector<HTMLElement>('[aria-invalid="true"]') ?? root.querySelector<HTMLElement>('[data-invalid="true"]')
    if (!el) return
    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    if (typeof el.focus === 'function') el.focus({ preventScroll: true })
  })
}

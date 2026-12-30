/**
 * COOKIE AND DEVICE STORAGE CONSENT.
 *
 * Necessary items (sign-in session, security records, and in this trial version the
 * records themselves) are always saved: the portal cannot work without them. Optional
 * items (text size, unfinished forms) are saved only when the person accepts them.
 */
export type ConsentChoice = 'all' | 'necessary'
export const CONSENT_VERSION = '1'
const KEY = 'bmis.cookieConsent'

export function readConsent(): ConsentChoice | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { version: string; choice: ConsentChoice } | null
    return v?.version === CONSENT_VERSION && (v.choice === 'all' || v.choice === 'necessary') ? v.choice : null
  } catch {
    return null
  }
}
export const optionalAllowed = () => readConsent() === 'all'

const OPTIONAL = (k: string) => k === 'bmis.textSize' || k.startsWith('bmis.draft.')
export function saveConsent(choice: ConsentChoice) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ version: CONSENT_VERSION, choice, at: new Date().toISOString() }))
    // Saying no also removes the optional items already saved on this device.
    if (choice === 'necessary') for (const k of Object.keys(localStorage)) if (OPTIONAL(k)) localStorage.removeItem(k)
  } catch { /* storage blocked: the notice shows again next time */ }
  window.dispatchEvent(new Event('bmis:consent-changed'))
}
/** Opens the notice again so the choice can be changed (footer link). */
export const openConsent = () => window.dispatchEvent(new Event('bmis:consent-open'))

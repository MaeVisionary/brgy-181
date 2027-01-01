import { mockCases } from '@/mocks/cases'
import { continueReferencesAfter, mockDocumentRequests } from '@/mocks/documentRequests'
import { mockNotifications } from '@/mocks/notifications'
import type { AppNotification } from '@/types/activity'
import { ServiceError, setRecordSync } from './mockApi'

/**
 * KEEPS DOCUMENT REQUESTS, CASES AND THEIR NOTIFICATIONS ON THIS DEVICE
 * (prototype storage, until the database is connected).
 *
 * Signing out and closing the page start the app again, so records held only in
 * memory were lost before the next role could open them. Only records that are new
 * or changed are saved; untouched sample records still come from the code.
 *
 * Every service call first takes in what another tab saved, then saves its own
 * change, so a resident and the Secretary can work in two tabs of one browser.
 */
interface Rec { id: string }
interface Table { key: string; rows: Rec[]; samples: Map<string, string>; last: string | null; refused?: string; keep: (r: Rec) => boolean; order: 'first' | 'last' }

const snapshot = (rows: Rec[]) => new Map(rows.map((r) => [r.id, JSON.stringify(r)]))
const table = (key: string, rows: Rec[], order: Table['order'], keep: Table['keep'] = () => true): Table => ({ key, rows, samples: snapshot(rows), last: null, keep, order })

/** Newest notifications kept, so the list cannot fill the device. */
const MAX_NOTIFICATIONS = 400
const documents = table('bmis.documentRequests', mockDocumentRequests, 'first')
const cases = table('bmis.cases', mockCases, 'first')
// Left out: notices about demo records and record-update requests, which are not kept themselves.
const notices = table('bmis.notifications', mockNotifications, 'last', (r) => {
  const n = r as AppNotification
  return n.category !== 'resident_change' && !n.body.includes('(demo)')
})
const TABLES = [documents, cases, notices]

let ready = false
/** Set when the saved records were cleared (Reset demo data): nothing is written back before the reload. */
let cleared = false

/** Takes the saved records into memory. A saved record replaces the copy in memory. */
function load(t: Table) {
  let raw: string | null = null
  try { raw = localStorage.getItem(t.key) } catch { return }
  if (raw === t.last) return
  if (raw === null) { cleared = true; return }
  try {
    const saved = JSON.parse(raw) as Rec[]
    if (!Array.isArray(saved) || saved.some((r) => typeof r?.id !== 'string')) return
    const fresh: Rec[] = []
    for (const r of saved) {
      const i = t.rows.findIndex((x) => x.id === r.id)
      if (i >= 0) t.rows[i] = r; else fresh.push(r)
    }
    if (t.order === 'first') t.rows.unshift(...fresh); else t.rows.push(...fresh)
    t.last = raw
  } catch { /* unreadable: keep what is in memory */ }
  if (t === documents) continueReferencesAfter(mockDocumentRequests.map((r) => r.referenceNo))
}

function changed(t: Table): Rec[] {
  // A sample notification is made again on every start, so its read mark is not kept.
  const rows = t.rows.filter((r) => t.keep(r) && (t === notices ? !t.samples.has(r.id) : t.samples.get(r.id) !== JSON.stringify(r)))
  return t === notices ? rows.slice(-MAX_NOTIFICATIONS) : rows
}

function save() {
  if (cleared) return
  let full = false
  for (const t of TABLES) {
    const rows = changed(t)
    if (!rows.length && t.last === null) continue
    const raw = JSON.stringify(rows)
    if (raw === t.last) continue
    try { localStorage.setItem(t.key, raw); t.last = raw } catch {
      // Said once per change: viewing records still works on a full device.
      if (t !== notices && t.refused !== raw) full = true
      t.refused = raw
    }
  }
  if (full) throw new ServiceError('storage', 'This device has no space left, so this will be lost when the page is closed. Please tell the System Administrator.')
}

/** Saved cases come back after the demo complaint is made, so its number stays the same on every start. */
export function restoreCases() {
  cases.samples = snapshot(mockCases)
  load(cases)
}

/** Called once the demo data is in place: from here on, changes are saved. */
export function startSavingRecords() {
  if (ready) return
  notices.samples = snapshot(mockNotifications)
  load(notices)
  ready = true
}

load(documents)
setRecordSync({
  before: () => { if (ready && !cleared) TABLES.forEach(load) },
  after: () => { if (ready) save() },
})
// Another tab saved something: refresh the bell here too.
window.addEventListener('storage', (e) => { if (e.key === notices.key) window.dispatchEvent(new Event('bmis:notifications-changed')) })

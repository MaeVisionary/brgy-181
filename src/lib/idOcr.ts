/**
 * Reads the text on an uploaded ID (tesseract.js, loaded only when needed) and
 * checks that the name and ID number typed by the applicant appear on it.
 * This ties the ID to the typed details: without it, someone could use their
 * own ID (their own face) with another resident's name and birthdate.
 *
 * Phone photos of IDs are often hard to read, so "not found" is treated as
 * inconclusive (manual review), never as an automatic denial.
 */

export interface OcrResult {
  result: 'passed' | 'inconclusive'
  found: { firstName: boolean; lastName: boolean; idNumber: boolean; birthDate?: boolean; expiry?: boolean }
}

const clean = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()

/** Letters/digits only, so "DELA CRUZ" matches "DELACRUZ" and "1234-5678" matches "12345678". */
const squash = (s: string) => clean(s).replace(/[^A-Z0-9]/g, '')

/**
 * Everything the reader needs (program, engine, English data) is served from /ocr with the portal
 * itself. Nothing is downloaded from another site and the ID photo never leaves this device.
 */
let shared: Promise<import('tesseract.js').Worker> | null = null
function reader() {
  shared ??= (async () => {
    const { createWorker, OEM, PSM } = await import('tesseract.js')
    const base = new URL(`${import.meta.env.BASE_URL}ocr`, window.location.href).href
    const simd = WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]))
    const worker = await createWorker('eng', OEM.LSTM_ONLY, { workerPath: `${base}/worker.min.js`, corePath: `${base}/tesseract-core-${simd ? 'simd-' : ''}lstm.wasm.js`, langPath: base, gzip: true })
    // IDs are scattered lines, not a page of text.
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT })
    return worker
  })().catch((e) => { shared = null; throw e })
  return shared
}
/** Loads the reader early so the first ID is read faster. */
export const warmUpReader = () => { reader().catch(() => undefined) }

/** Greyscale, enlarged and contrast-stretched copy: small print on a phone photo reads far better this way. */
async function prepare(src: string, hard: boolean): Promise<HTMLCanvasElement> {
  const img = await new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('image')); i.src = src })
  const scale = Math.min(2.5, Math.max(1, 1800 / Math.max(img.naturalWidth, img.naturalHeight)))
  const c = document.createElement('canvas')
  c.width = Math.round(img.naturalWidth * scale)
  c.height = Math.round(img.naturalHeight * scale)
  const x = c.getContext('2d', { willReadFrequently: true })!
  x.imageSmoothingQuality = 'high'
  x.drawImage(img, 0, 0, c.width, c.height)
  const d = x.getImageData(0, 0, c.width, c.height)
  const p = d.data
  const grey = new Uint8Array(c.width * c.height)
  const hist = new Uint32Array(256)
  for (let i = 0, j = 0; i < p.length; i += 4, j++) { const g = (p[i] * 299 + p[i + 1] * 587 + p[i + 2] * 114) / 1000 | 0; grey[j] = g; hist[g]++ }
  const cut = grey.length * 0.02
  let lo = 0, hi = 255, n = 0
  while (lo < 254 && (n += hist[lo]) < cut) lo++
  n = 0
  while (hi > lo + 1 && (n += hist[hi]) < cut) hi--
  // Second try: compare each point with its surroundings, which removes shadows and coloured backgrounds.
  let sum: Float64Array | null = null
  const w = c.width, h = c.height, r = 20
  if (hard) {
    sum = new Float64Array((w + 1) * (h + 1))
    for (let yy = 0; yy < h; yy++) { let row = 0; for (let xx = 0; xx < w; xx++) { row += grey[yy * w + xx]; sum[(yy + 1) * (w + 1) + xx + 1] = sum[yy * (w + 1) + xx + 1] + row } }
  }
  for (let j = 0; j < grey.length; j++) {
    let v = Math.max(0, Math.min(255, ((grey[j] - lo) * 255) / (hi - lo)))
    if (sum) {
      const xx = j % w, yy = (j / w) | 0
      const x0 = Math.max(0, xx - r), x1 = Math.min(w, xx + r), y0 = Math.max(0, yy - r), y1 = Math.min(h, yy + r)
      const mean = (sum[y1 * (w + 1) + x1] - sum[y0 * (w + 1) + x1] - sum[y1 * (w + 1) + x0] + sum[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0))
      v = grey[j] < mean * 0.86 ? 0 : 255
    }
    p[j * 4] = p[j * 4 + 1] = p[j * 4 + 2] = v
  }
  x.putImageData(d, 0, 0)
  return c
}

/**
 * Text printed on the ID. When `enough` says the first reading is not good enough, the photo is
 * cleaned up differently and read once more; both readings are returned together.
 */
export async function readIdText(image: string, enough: (text: string) => boolean = (t) => t.trim().length > 40, timeoutMs = 60_000): Promise<string> {
  const job = (async () => {
    const worker = await reader()
    const first = (await worker.recognize(await prepare(image, false))).data.text
    if (enough(first)) return first
    return `${first}\n${(await worker.recognize(await prepare(image, true))).data.text}`
  })()
  const timeout = new Promise<string>((_, reject) => setTimeout(() => reject(new Error('timeout')), timeoutMs))
  return Promise.race([job, timeout])
}

/** True when `target` appears in `text`, allowing one misread letter in longer names (e.g. "SANT0S" for "SANTOS"). */
export function appears(text: string, target: string): boolean {
  const all = squash(text)
  if (!target) return false
  if (all.includes(target)) return true
  if (target.length < 5) return false
  for (let i = 0; i + target.length <= all.length; i++) {
    let miss = 0
    for (let k = 0; k < target.length && miss < 2; k++) if (all[i + k] !== target[k]) miss++
    if (miss < 2) return true
  }
  return false
}

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']

/** Whether an ISO date (YYYY-MM-DD) appears on the ID in a common printed format. */
export function textHasDate(text: string, iso: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!m) return false
  const [, y, mo, d] = m
  const all = squash(text)
  const mon = MONTHS[Number(mo) - 1]
  const forms = [`${y}${mo}${d}`, `${mo}${d}${y}`, `${d}${mo}${y}`, `${mon}${d}${y}`, `${d}${mon}${y}`, `${mon}${Number(d)}${y}`, `${Number(d)}${mon}${y}`]
  return forms.some((f) => all.includes(f))
}

export function checkIdText(text: string, applicant: { firstName: string; lastName: string; idNumber: string; birthDate?: string; expiry?: string }): OcrResult {
  const all = squash(text)
  const words = new Set(clean(text).split(/[^A-Z0-9]+/).filter(Boolean))
  const firstToken = clean(applicant.firstName).split(/\s+/).filter(Boolean)[0] ?? ''
  const lastName = squash(applicant.lastName)
  const idNo = squash(applicant.idNumber)
  const found = {
    firstName: firstToken.length > 1 && (words.has(firstToken) || appears(text, squash(firstToken))),
    lastName: lastName.length > 1 && appears(text, lastName),
    idNumber: idNo.length >= 4 && all.includes(idNo),
    birthDate: applicant.birthDate ? textHasDate(text, applicant.birthDate) : undefined,
    expiry: applicant.expiry ? textHasDate(text, applicant.expiry) : undefined,
  }
  return { result: found.firstName && found.lastName ? 'passed' : 'inconclusive', found }
}

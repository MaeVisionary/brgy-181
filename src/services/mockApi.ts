import { APP_CONFIG } from '@/config/app'

let sync = { before: () => {}, after: () => {} }
/** recordStore: take in what another tab saved before a call, save the change after it. */
export function setRecordSync(hooks: typeof sync) { sync = hooks }

/**
 * Simulates an async API call against in-memory mock data.
 * In the integration phase each service function swaps this for a real fetch.
 * Document requests, cases and notifications are kept on this device (recordStore).
 */
export function mockRequest<T>(produce: () => T): Promise<T> {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      // No connection: nothing is sent, so nothing is created. The form keeps its draft.
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        reject(new ServiceError('offline', 'You are offline, so this was not sent. Your entries are saved on this device. Please try again when you are connected.'))
        return
      }
      try {
        sync.before()
        const result = structuredClone(produce())
        sync.after()
        resolve(result)
      } catch (err) {
        reject(err)
      }
    }, APP_CONFIG.mockLatencyMs)
  })
}

export class ServiceError extends Error {
  readonly code: string
  constructor(code: string, message: string) {
    super(message)
    this.code = code
  }
}

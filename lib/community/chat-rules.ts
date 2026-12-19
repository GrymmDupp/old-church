// Pure chat rules shared by the server code, the mock store and the tests. Mirrors the database triggers.
export const MAX_LEN = 1000
export const BURST = { count: 5, windowMs: 30_000 }
export const HOURLY = { count: 60, windowMs: 3_600_000 }
export const SOUL_CARE_CHANNEL = 'soul-care-sundays'

export function cleanBody(raw: string): string {
  // strip control characters except newline and tab, collapse runs of blank lines, trim
  return raw.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
}

export function validateMessage(raw: string): { ok: true; body: string } | { ok: false; error: string } {
  const body = cleanBody(raw)
  if (!body) return { ok: false, error: 'Write something first.' }
  if (body.length > MAX_LEN) return { ok: false, error: 'Messages are limited to ' + MAX_LEN + ' characters (this one is ' + body.length + ').' }
  return { ok: true, body }
}

/** postedAt: timestamps (ms) of this member's earlier messages. */
export function rateLimited(postedAt: number[], now = Date.now()): string | null {
  if (postedAt.filter(t => now - t < BURST.windowMs).length >= BURST.count) return 'Slow down: ' + BURST.count + ' messages per 30 seconds.'
  if (postedAt.filter(t => now - t < HOURLY.windowMs).length >= HOURLY.count) return 'Slow down: ' + HOURLY.count + ' messages per hour.'
  return null
}

export const slugOk = (s: string) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(s) && s.length <= 60

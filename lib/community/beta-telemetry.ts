// Privacy-safe Beta Interaction Tracking: shared sanitizers (client + server).
//
// Broom-Closet Privacy Promise: only product-level signals are ever recorded.
// Routes are reduced to a bare path (no query string / hash), private areas are
// collapsed to their section root, and labels are scrubbed of emails, phone
// numbers, URLs and long tokens before anything is stored.

export const BETA_EVENT_TYPES = ['page_view', 'search_empty', 'ui_error', 'feature_tap'] as const
export type BetaEventType = (typeof BETA_EVENT_TYPES)[number]

export const LABEL_LIMIT: Record<BetaEventType, number> = {
  page_view: 0,
  search_empty: 120,
  ui_error: 240,
  feature_tap: 80,
}

export const isBetaEventType = (v: unknown): v is BetaEventType =>
  typeof v === 'string' && (BETA_EVENT_TYPES as readonly string[]).includes(v)

// Private / personal areas: record only that the section was visited, never a
// sub-path that could identify a personal entry, log, channel or person.
const PRIVATE_SECTIONS = [
  '/community/book-of-shadows',
  '/community/journal',
  '/community/foraging-log',
  '/community/foraging',
  '/community/chat',
  '/community/altar',
  '/community/ancestors',
  '/community/settings',
  '/community/sanctuary/projects',
  '/community/sanctuary/working-table',
]

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Bare in-app community path, or null when the route must not be tracked. */
export function sanitizeRoute(input: unknown): string | null {
  if (typeof input !== 'string') return null
  let s = input.trim()
  if (/^https?:\/\//i.test(s)) {
    try { s = new URL(s).pathname } catch { return null }
  }
  s = s.split(/[?#]/)[0].replace(/[\x00-\x1f\x7f]/g, '')
  try { s = decodeURIComponent(s) } catch { /* keep raw */ }
  s = s.split(/[?#]/)[0].replace(/[\x00-\x1f\x7f]/g, '')
  if (s.startsWith('//')) return null
  if (!(s === '/community' || s.startsWith('/community/'))) return null
  s = s.replace(/\/+$/, '') || '/community'
  for (const p of PRIVATE_SECTIONS) {
    if (s === p || s.startsWith(p + '/')) return p
  }
  s = s.split('/').map(seg => (UUID.test(seg) || /^\d{3,}$/.test(seg) || seg.length > 60 || seg.includes('@')) ? ':id' : seg).join('/')
  return s.slice(0, 200)
}

/** True when a search term looks like it carries personal info; such terms are not stored. */
function looksPersonal(s: string): boolean {
  return /@/.test(s) || /https?:\/\//i.test(s) || /\d[\d\s().-]{6,}\d/.test(s)
}

export function sanitizeLabel(type: BetaEventType, input: unknown): string | null {
  if (type === 'page_view') return null
  if (typeof input !== 'string') return null
  let s = input
    .replace(/[\x00-\x1f\x7f]/g, ' ')
    .replace(/https?:\/\/\S+/gi, '[link]')
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[email]')
    .replace(/\b[A-Za-z0-9_-]{32,}\b/g, '[token]')
    .replace(/\s+/g, ' ')
    .trim()
  if (!s) return null
  if (type === 'search_empty') {
    if (looksPersonal(input)) return null
    s = s.toLowerCase()
  }
  return s.slice(0, LABEL_LIMIT[type]) || null
}

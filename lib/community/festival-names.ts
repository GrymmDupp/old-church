// Standing decision (Grymm, 2026-12-26): the first-harvest sabbat is always written
// "Lughnasadh (Lammas)" everywhere in the app. Ids and slugs (wheel-lammas, sabbat--lammas) stay as they are.

export const LUGHNASADH = 'Lughnasadh (Lammas)'

const KEEP = '\u0000'
const HAS_LAMMAS = /lammas/i

/** Rewrite every festival name variant ("Lammas", "Lammas / Lughnasadh", "Lughnasadh / Lammas", ...) to "Lughnasadh (Lammas)". */
export function festivalName(text: string): string {
  if (!text || !HAS_LAMMAS.test(text)) return text
  return text
    .replace(/Lughnasadh\s*\(\s*Lammas\s*\)/gi, KEEP)
    .replace(/Lughnasadh\s*\(\s*Lammas\s*,\s*/gi, KEEP + ' (')
    .replace(/Lughnasadh\s*\/\s*Lammas|Lammas\s*\/\s*Lughnasadh/gi, KEEP)
    .replace(/\bLammas\b,?\s+(?:also\s+)?(?:known\s+as|called)\s+Lughnasadh/gi, KEEP)
    .replace(/\bLughnasadh\b,?\s+(?:also\s+)?(?:known\s+as|called)\s+Lammas\b/gi, KEEP)
    .replace(/\bLammas\b/g, KEEP)
    .split(KEEP).join(LUGHNASADH)
}

type Json = string | number | boolean | null | Json[] | { [k: string]: Json }

/** Apply festivalName to every string inside a JSON-like value (returns a new value; ids are left alone). */
export function festivalNamesDeep<T>(value: T): T {
  const walk = (v: Json, key?: string): Json => {
    if (typeof v === 'string') return key && /(^id|Id|Ids|_id|slug|href|Href|path|src|url)$/i.test(key) ? v : festivalName(v)
    if (Array.isArray(v)) return v.map(x => walk(x, key))
    if (v && typeof v === 'object') {
      const out: { [k: string]: Json } = {}
      for (const k of Object.keys(v)) out[k] = walk(v[k], k)
      return out
    }
    return v
  }
  return walk(value as unknown as Json) as unknown as T
}

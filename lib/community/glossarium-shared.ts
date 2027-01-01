export type GlossSource = {
  term: string
  definition: string
  id?: string
  entryId?: string
  slug?: string
}

export type GlossEntry = {
  term: string
  definition: string
  slug: string
  href: string
  image: string
  alt: string
  imageKind: 'plate' | 'word' | 'category'
  linked: boolean
  category: string
  needsPage?: boolean
}

const DIACRITICS = new RegExp('[\\u0300-\\u036f]', 'g')

export function normalizeGloss(s: string): string {
  return String(s ?? '').normalize('NFKD').replace(DIACRITICS, '').toLowerCase()
    .replace(/[‘’]/g, "'").trim().replace(/\s+/g, ' ')
}

export function glossSlug(s: string): string {
  const slug = normalizeGloss(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 120).replace(/-+$/g, '')
  if (slug) return slug
  let hash = 2166136261
  for (const ch of String(s)) {
    hash ^= ch.charCodeAt(0)
    hash = Math.imul(hash, 16777619)
  }
  return 'term-' + (hash >>> 0).toString(16)
}

import 'server-only'
import resourcesJson from '@/data/community/resources/resources.json'
import glossaryJson from '@/public/glossarium.json'
import { resource, type Resource } from './resources'
import { entry, photoFor } from './codex'
import { pdForResource } from './purple-door'
import { WORD_OF_THE_DAY } from './canva-assets'
import { festivalName } from './festival-names'
import { glossCategoryArt } from './glossarium-art'
import { normalizeGloss as norm, glossSlug, type GlossEntry, type GlossSource } from './glossarium-shared'

export type GeneratedEntry = {
  slug: string
  name: string
  category: string
  plate_image_url: string | null
  fields: unknown
  sources: unknown
  status: 'draft' | 'published'
  created_at: string
  updated_at: string
}

type Target = {
  r: Resource
  href: string
  image?: string
  title: string
  category: string
}

export const GLOSSARY = glossaryJson as GlossSource[]
const BASE = (resourcesJson as unknown as { entries: Resource[] }).entries

const DEDICATED = new Set(['plants', 'baneful', 'worts', 'trees', 'minerals', 'tools', 'deities', 'wheel', 'full-moons', 'new-moons', 'zodiac', 'colors'])

// Concrete things that currently have only a short definition among the Common Terms.
export const CONCRETE_TERMS: Record<string, string> = {
  'Amulet': 'tools',
  'Balefire': 'tools',
  'Besom': 'tools',
  'Black Salt': 'tools',
  'Charm': 'tools',
  'Crossroads': 'deities',
  'Crystal Grid': 'minerals',
  'Daemon': 'deities',
  'Dark Moon': 'moons',
  'Demon': 'deities',
  'Divination Rods': 'tools',
  'Dragon': 'deities',
  'Dryad': 'deities',
  'Elixir': 'tools',
  'Equinox': 'wheel',
  'Hag Stone': 'minerals',
  'Hagstone': 'minerals',
  'Herb Bundle': 'plants',
  'Libation': 'tools',
  'Litha': 'wheel',
  'Mojo Bag / Gris-Gris': 'tools',
  'Mortar & Pestle': 'tools',
  'New Moon': 'moons',
  'Offering': 'tools',
  'Ogham': 'tools',
  'Oracle Card': 'tools',
  'Pentacle': 'tools',
  'Philter': 'tools',
  'Poppet': 'tools',
  'Potion': 'tools',
  'Salve': 'tools',
  'Sécateur': 'tools',
  'Sigil': 'tools',
  'Solstice': 'wheel',
  'Spirit Board / Ouija': 'tools',
  'Talisman': 'tools',
  'Tarot': 'tools',
  'Tincture': 'tools',
  'Totem': 'tools',
  'Wolfsbane': 'plants',
}
const concrete = new Map(Object.entries(CONCRETE_TERMS).map(([k, v]) => [norm(k), v]))

function add<T>(map: Map<string, T[]>, key: string, value: T) {
  const k = norm(key)
  if (!k) return
  const arr = map.get(k)
  if (arr) arr.push(value)
  else map.set(k, [value])
}
function unique(targets: Target[]): Target[] {
  return Array.from(new Map(targets.map(t => [t.href, t])).values())
}

function targetFor(r: Resource): Target {
  let canonical = r
  if (r.category === 'worts' && r.plantId) {
    const plant = resource(r.plantId)
    if (plant && norm(plant.title) === norm(r.title)) canonical = plant
  }
  const e = (canonical.codexId ? entry(canonical.codexId) : undefined) ?? entry(canonical.id)
  if (e && e.collection !== 'guilds') {
    return {
      r: canonical,
      href: '/community/codex/' + encodeURIComponent(e.collection) + '/' + encodeURIComponent(e.id),
      image: photoFor(e),
      title: e.title,
      category: e.collection,
    }
  }
  return {
    r: canonical,
    href: '/community/resources/' + encodeURIComponent(canonical.category) + '/' + encodeURIComponent(canonical.id),
    image: canonical.plate ?? canonical.photo,
    title: canonical.title,
    category: canonical.category,
  }
}

const ids = new Map<string, Target[]>()
const slugs = new Map<string, Target[]>()
const names = new Map<string, Target[]>()
const aliases = new Map<string, Target[]>()

const ALIAS_LABELS = new Set(['also called', 'also known as', 'alias', 'aliases', 'other names', 'folk / common names', 'common names', 'botanical/scientific name', 'botanical name', 'scientific name', 'public name'])

for (const raw of BASE) {
  const r = resource(raw.id) ?? raw
  const t = targetFor(r)
  const extra = r as Resource & { slug?: string; aliases?: string[] }
  for (const key of [r.id, raw.id, r.codexId]) if (key) add(ids, key, t)
  if (extra.slug) add(slugs, extra.slug, t)
  add(slugs, r.id, t)
  if (r.codexId) add(slugs, r.codexId, t)
  add(names, raw.title, t)
  add(names, r.title, t)
  add(names, t.title, t)

  // Alternative names explicitly written in titles, such as "Litha (Midsummer)".
  for (const title of Array.from(new Set([raw.title, r.title]))) {
    const m = title.match(/^(.+?)\s*\(([^()]+)\)\s*$/)
    if (m) {
      add(aliases, m[1], t)
      for (const part of m[2].split(/[,;]/)) {
        if (part.trim() && !/^(many varieties|as a reference)$/i.test(part.trim())) add(aliases, part, t)
      }
    }
  }
  for (const a of [...(extra.aliases ?? []), ...(pdForResource(r.id)?.aliases ?? [])]) add(aliases, a, t)
  for (const f of r.fields) {
    if (!ALIAS_LABELS.has(norm(f.label)) || !f.value) continue
    add(aliases, f.value, t)
    for (const part of f.value.split(/[,;]/)) {
      if (part.trim().length > 1 && part.trim().length <= 80) add(aliases, part, t)
    }
  }
  if (r.category === 'wheel' && r.id === 'wheel-lammas') {
    add(aliases, 'Lammas', t)
    add(aliases, 'Lughnasadh', t)
    add(aliases, 'Lughnasadh (Lammas)', t)
  }
}

const words = new Map(WORD_OF_THE_DAY.map(w => [norm(w.word), w]))

function choose(candidates: Target[], g: GlossSource): { target?: Target; ambiguous: boolean } {
  let list = unique(candidates)
  // Collapse repeated copies of the same resource with identical content.
  const copies = new Map<string, Target>()
  for (const t of list) {
    const key = JSON.stringify([t.r.category, norm(t.r.title), norm(t.r.summary), t.image ?? null])
    const previous = copies.get(key)
    if (!previous) copies.set(key, t)
    else if (previous.href.startsWith('/community/resources/') && t.href.startsWith('/community/codex/')) copies.set(key, t)
  }
  list = Array.from(copies.values())
  if (!list.length) return { ambiguous: false }
  if (list.length === 1) return { target: list[0], ambiguous: false }

  // Prefer the subject itself over a short vocabulary definition, mantra, or intention.
  const dedicated = list.filter(t => DEDICATED.has(t.category))
  if (dedicated.length === 1) return { target: dedicated[0], ambiguous: false }
  if (dedicated.length > 1) list = dedicated

  const exact = unique(list.filter(t => norm(t.r.title) === norm(g.term)))
  if (exact.length === 1) return { target: exact[0], ambiguous: false }
  if (exact.length > 1) list = exact

  // The glossary was copied from Compendium entries. An identical definition identifies its source.
  const definition = norm(festivalName(g.definition))
  const source = unique(list.filter(t =>
    definition && (norm(t.r.summary) === definition || t.r.fields.some(f => norm(f.value) === definition))
  ))
  if (source.length === 1) return { target: source[0], ambiguous: false }

  const vocabulary = list.filter(t => t.category === 'terms')
  if (vocabulary.length === 1 && !dedicated.length) return { target: vocabulary[0], ambiguous: false }
  return { ambiguous: true }
}

export function matchGlossaryTerm(g: GlossSource): { target?: Target; ambiguous: boolean } {
  const explicit = g.entryId || g.id
  if (explicit) {
    const found = choose(ids.get(norm(explicit)) ?? [], g)
    if (found.target || found.ambiguous) return found
  }
  if (g.slug) {
    const found = choose(slugs.get(norm(g.slug)) ?? ids.get(norm(g.slug)) ?? [], g)
    if (found.target || found.ambiguous) return found
  }
  const term = norm(g.term)
  const byId = ids.get(term)
  if (byId?.length) return choose(byId, g)

  const festival = festivalName(g.term)
  const keys = Array.from(new Set([term, norm(festival)]))
  const named = keys.flatMap(k => names.get(k) ?? [])
  const aliased = keys.flatMap(k => aliases.get(k) ?? [])
  const dedicatedNamed = named.filter(t => DEDICATED.has(t.category))
  const dedicatedAliases = aliased.filter(t => DEDICATED.has(t.category))

  if (dedicatedNamed.length) return choose(dedicatedNamed, g)
  if (dedicatedAliases.length) return choose(dedicatedAliases, g)
  if (named.length) return choose(named, g)
  return choose(aliased, g)
}

export function guessCategory(g: GlossSource): string {
  const known = concrete.get(norm(g.term))
  if (known) return known
  const d = norm(g.definition)
  if (/\b(sabbat|festival of the wheel)\b/.test(d)) return 'wheel'
  if (/^(a |an )?(crystal|stone|mineral|gemstone)\b/.test(d) || /\b(is a|is an) (crystal|stone|mineral)\b/.test(d)) return 'minerals'
  if (/^(a |an )?(plant|herb|flower|tree)\b/.test(d) || /\b(is a|is an) (plant|herb|flower|tree)\b/.test(d)) return 'plants'
  if (/^(a |an )?(god|goddess|deity)\b/.test(d)) return 'deities'
  if (/^(a |an )?(ritual )?(tool|knife|dagger|broom|object)\b/.test(d)) return 'tools'
  return 'terms'
}

export function safePlate(url: string | null | undefined): string | undefined {
  if (!url) return undefined
  if (url.startsWith('https://')) return url
  if (url.startsWith('/') && !url.startsWith('//') && !url.includes('\\')) return url
  return undefined
}

export function glossaryBySlug(slug: string): GlossSource | undefined {
  return GLOSSARY.find(g => glossSlug(g.term) === slug)
}

export function buildGlossary(published: GeneratedEntry[] = []): GlossEntry[] {
  const generated = published.filter(e => e.status === 'published')
  const bySlug = new Map(generated.map(e => [e.slug, e]))

  const rows: GlossEntry[] = GLOSSARY.map(g => {
    const slug = glossSlug(g.term)
    const match = matchGlossaryTerm(g)
    const t = match.target
    const concreteCategory = concrete.get(norm(g.term))
    const onlyDefinition = !!t && t.category === 'terms' && !!concreteCategory
    const gen = bySlug.get(slug) ?? (() => {
      const found = generated.filter(e => norm(e.name) === norm(g.term))
      return found.length === 1 ? found[0] : undefined
    })()

    if (t && !onlyDefinition) {
      if (t.image) {
        return {
          term: g.term, definition: g.definition, slug, href: t.href, image: t.image,
          alt: t.title + ' — illustration from The Purple Door Compendium',
          imageKind: 'plate', linked: true, category: t.category,
        }
      }
    }

    if (gen && (!t || onlyDefinition)) {
      return generatedRow(gen, g.term, g.definition, slug)
    }
    if (t && !onlyDefinition) {
      return fallback(g, slug, t.category, t.href, true)
    }
    const category = concreteCategory ?? t?.category ?? guessCategory(g)
    return { ...fallback(g, slug, category, '/community/codex/term/' + slug, false), needsPage: true }
  })

  // Published pages that are not already represented in the glossary still appear here.
  for (const gen of generated) {
    if (!rows.some(r => r.slug === gen.slug || norm(r.term) === norm(gen.name))) {
      rows.push(generatedRow(gen, gen.name, generatedSummary(gen), gen.slug))
    }
  }
  return rows
}

function fallback(g: GlossSource, slug: string, category: string, href: string, linked: boolean): GlossEntry {
  const word = words.get(norm(g.term)) ?? words.get(norm(festivalName(g.term)))
  if (word?.wordCard) {
    return {
      term: g.term, definition: g.definition, slug, href, image: word.wordCard,
      alt: word.word + ' — Word of the Day card', imageKind: 'word', linked, category,
    }
  }
  const art = glossCategoryArt(category)
  return {
    term: g.term, definition: g.definition, slug, href, image: art.src,
    alt: g.term + ' — category artwork for ' + art.label, imageKind: 'category', linked, category,
  }
}

function generatedRow(gen: GeneratedEntry, term: string, definition: string, slug: string): GlossEntry {
  const img = safePlate(gen.plate_image_url)
  const art = glossCategoryArt(gen.category)
  return {
    term,
    definition: definition || generatedSummary(gen),
    slug,
    href: '/community/codex/term/' + gen.slug,
    image: img ?? art.src,
    alt: img ? gen.name + ' — illustration from The Purple Door Compendium' : gen.name + ' — category artwork for ' + art.label,
    imageKind: img ? 'plate' : 'category',
    linked: true,
    category: gen.category,
  }
}

function fieldText(value: unknown): string {
  if (typeof value === 'string') return value.trim()
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  if (Array.isArray(value)) return value.map(fieldText).filter(Boolean).join(', ')
  if (value && typeof value === 'object') {
    return Object.values(value as Record<string, unknown>).map(fieldText).filter(Boolean).join(', ')
  }
  return ''
}

export function generatedFields(gen: GeneratedEntry): { label: string; value: string }[] {
  const raw = gen.fields
  const pairs: { label: string; value: string }[] = []
  if (Array.isArray(raw)) {
    for (const f of raw) {
      if (f && typeof f === 'object') {
        const item = f as Record<string, unknown>
        const label = fieldText(item.label)
        const value = fieldText(item.value)
        if (label && value) pairs.push({ label, value })
      }
    }
  } else if (raw && typeof raw === 'object') {
    for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
      const text = fieldText(value)
      if (text) pairs.push({ label: key.charAt(0).toUpperCase() + key.slice(1), value: text })
    }
  }
  return pairs
}

export function generatedSummary(gen: GeneratedEntry): string {
  const g = glossaryBySlug(gen.slug) ?? GLOSSARY.find(x => norm(x.term) === norm(gen.name))
  if (g) return g.definition
  const fields = generatedFields(gen)
  return (fields.find(f => /^(summary|definition|description|about|folklore|associations)$/i.test(f.label)) ?? fields[0])?.value ?? gen.name
}

export function generatedTags(gen: GeneratedEntry): string[] {
  return generatedFields(gen)
    .filter(f => /association|intention|tag|correspondence|purpose|symbol/i.test(f.label))
    .map(f => f.value)
}

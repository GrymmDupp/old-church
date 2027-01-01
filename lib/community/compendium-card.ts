import 'server-only'
import { RESOURCES, resource, rcategory, type Resource } from './resources'
import { entry, collection, photoFor } from './codex'
import { pdCodexFlags } from './purple-door'
import {
  buildGlossary,
  generatedFields,
  generatedSummary,
  glossaryBySlug,
  matchGlossaryTerm,
  safePlate,
  type GeneratedEntry,
} from './glossarium'
import { glossCategoryArt } from './glossarium-art'
import { glossSlug, normalizeGloss } from './glossarium-shared'
import { compendiumShopLine } from '@/lib/shop/related-products'
import { isBookmarked } from '@/lib/data/pagan-features'

export type CardBasic = { label: string; value: string }

export type CompendiumCard = {
  key: string
  kind: 'entry' | 'generated' | 'pending'
  name: string
  category: string
  image: string
  alt: string
  summary: string
  basics: CardBasic[]
  toxic: boolean
  warning: string | null
  cultureNotice: string | null
  shop: { text: string; href: string } | null
  href: string
  bookmarkId: string | null
  saved: boolean
  requestSlug: string | null
}

const SHOP_CATEGORIES = new Set(['plants', 'baneful', 'worts', 'trees', 'minerals', 'deities', 'wheel', 'full-moons', 'new-moons', 'tools'])

function sentences(text: string, max = 2): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (!clean) return ''
  const parts = clean.match(/[^.!?]+[.!?]+(?:["”’)]+)?(?:\s+|$)|[^.!?]+$/g) ?? [clean]
  let out = parts.slice(0, max).join(' ').trim()
  if (out.length > 280) out = out.slice(0, 277).replace(/\s+\S*$/, '') + '…'
  return out
}

function field(fields: { label: string; value: string }[], ...labels: string[]): string | null {
  for (const label of labels) {
    const hit = fields.find(f => f.label.toLowerCase() === label.toLowerCase() && f.value?.trim())
    if (hit) return hit.value.trim()
  }
  return null
}

function shorten(value: string): string {
  const clean = value.replace(/\s+/g, ' ').trim()
  return clean.length > 160 ? clean.slice(0, 157).replace(/\s+\S*$/, '') + '…' : clean
}

function basicsFor(category: string, fields: { label: string; value: string }[]): CardBasic[] {
  const out: CardBasic[] = []
  const push = (label: string, value: string | null) => {
    if (value && out.length < 4 && !out.some(b => b.label === label)) out.push({ label, value: shorten(value) })
  }
  if (category === 'minerals' || category === 'crystals') {
    push('Chakra', field(fields, 'Chakra'))
    push('Color', field(fields, 'Color'))
    push('Element', field(fields, 'Element'))
    push('Planet', field(fields, 'Planet', 'Planetary ruler'))
    push('Associations', field(fields, 'Intentions', 'Properties', 'Associations'))
  } else if (category === 'deities') {
    push('Pantheon', field(fields, 'Culture', 'Pantheon'))
    push('Domain', field(fields, 'Domain'))
    push('Element', field(fields, 'Element'))
    push('Associations', field(fields, 'Intentions', 'Associations'))
  } else {
    push('Element', field(fields, 'Element', 'Ruling element'))
    push('Planet', field(fields, 'Planet', 'Planetary ruler', 'Ruling planet'))
    push('Associations', field(fields, 'Associations', 'Magical associations', 'Magical correspondences & intentions', 'Intentions', 'Properties', 'Correspondences'))
    push('Chakra', field(fields, 'Chakra'))
    push('Color', field(fields, 'Color'))
  }
  return out
}

function summaryFor(r: Resource): string {
  const notes = field(r.fields, 'Notes', 'Folklore', 'Purpose', 'About the stone', 'Summary', 'Definition', 'About', 'Meaning', 'Description')
  return sentences(r.summary || notes || '')
}

async function savedFor(id: string | null): Promise<boolean> {
  if (!id) return false
  try { return await isBookmarked('codex', id) } catch { return false }
}

async function shopFor(category: string, id: string, name: string) {
  if (!SHOP_CATEGORIES.has(category)) return null
  try { return await compendiumShopLine({ id, name }) } catch { return null }
}

function resourceCard(r: Resource): Omit<CompendiumCard, 'shop' | 'saved'> {
  let canonical = r
  if (r.category === 'worts' && r.plantId) {
    const plant = resource(r.plantId)
    if (plant && normalizeGloss(plant.title) === normalizeGloss(r.title)) canonical = plant
  }
  const e = (canonical.codexId ? entry(canonical.codexId) : undefined) ?? entry(canonical.id)
  const flags = pdCodexFlags(e?.id ?? canonical.codexId ?? canonical.id)
  const category = e && e.collection !== 'guilds' ? e.collection : canonical.category
  const href = e && e.collection !== 'guilds'
    ? '/community/codex/' + e.collection + '/' + e.id
    : '/community/resources/' + canonical.category + '/' + canonical.id
  const image = (e ? photoFor(e) : undefined) ?? canonical.plate ?? canonical.photo ?? glossCategoryArt(category).src
  const fields = [...canonical.fields]
  if (canonical.wortsId) {
    const w = resource(canonical.wortsId)
    if (w) for (const f of w.fields) if (!fields.some(x => x.label === f.label)) fields.push(f)
  }
  return {
    key: glossSlug(e?.title ?? canonical.title),
    kind: 'entry',
    name: e?.title ?? canonical.title,
    category: collection(category)?.name ?? rcategory(category)?.name ?? 'Compendium',
    image,
    alt: (e?.title ?? canonical.title) + ' — illustration from The Purple Door Compendium',
    summary: summaryFor(canonical),
    basics: basicsFor(category, fields),
    toxic: !!canonical.toxic || !!flags.toxic,
    warning: canonical.warning ?? flags.warning ?? null,
    cultureNotice: canonical.cultureNotice ?? flags.cultureNotice ?? null,
    href,
    bookmarkId: e?.id ?? canonical.codexId ?? canonical.id,
    requestSlug: null,
  }
}

function generatedCard(gen: GeneratedEntry): Omit<CompendiumCard, 'shop' | 'saved'> {
  const fields = generatedFields(gen)
  const art = glossCategoryArt(gen.category)
  const plate = safePlate(gen.plate_image_url)
  const toxic = fields.some(f => f.label.toLowerCase() === 'toxic' && /^(true|yes)$/i.test(f.value))
  return {
    key: gen.slug,
    kind: 'generated',
    name: gen.name,
    category: collection(gen.category)?.name ?? rcategory(gen.category)?.name ?? 'Compendium',
    image: plate ?? art.src,
    alt: plate ? gen.name + ' — illustration from The Purple Door Compendium' : gen.name + ' — category artwork for ' + art.label,
    summary: sentences(generatedSummary(gen)),
    basics: basicsFor(gen.category, fields),
    toxic,
    warning: toxic ? field(fields, 'Safety', 'Warning', 'Health risks') : null,
    cultureNotice: field(fields, 'Culture notice', 'Cultural care'),
    href: '/community/codex/term/' + gen.slug,
    bookmarkId: 'generated-' + gen.slug,
    requestSlug: null,
  }
}

const byId = new Map<string, Resource>()
for (const r of RESOURCES) {
  byId.set(r.id, r)
  if (r.codexId) byId.set(r.codexId, r)
}

/** Resolve ?entry= values: an id, a glossary slug, a term name, or a generated slug. */
export async function loadCompendiumCard(raw: string, published: GeneratedEntry[]): Promise<CompendiumCard | null> {
  let q = raw.trim()
  try { q = decodeURIComponent(q) } catch { /* keep */ }
  if (!q || q.length > 200) return null

  const direct = byId.get(q) ?? byId.get(q.replace(/^generated-/, ''))
  if (direct) return finish(resourceCard(direct), direct.category, direct.id, direct.title)

  const gen = published.find(g => g.slug === q || g.slug === q.replace(/^generated-/, ''))
  const glossary = buildGlossary(published)
  const slug = glossSlug(q)
  const row = glossary.find(g => g.slug === slug || g.slug === q)
    ?? glossary.find(g => normalizeGloss(g.term) === normalizeGloss(q))

  if (row) {
    const target = row.href
    const m = target.match(/^\/community\/(codex|resources)\/([^/]+)\/([^/?#]+)$/)
    if (m && m[2] !== 'term') {
      const r = byId.get(decodeURIComponent(m[3]))
      if (r) return finish(resourceCard(r), r.category, r.id, r.title)
      const e = entry(decodeURIComponent(m[3]))
      if (e) {
        const rr = RESOURCES.find(x => x.codexId === e.id)
        if (rr) return finish(resourceCard(rr), rr.category, rr.id, rr.title)
        const art = glossCategoryArt(e.collection)
        const base: Omit<CompendiumCard, 'shop' | 'saved'> = {
          key: row.slug, kind: 'entry', name: e.title, category: collection(e.collection)?.name ?? 'Compendium',
          image: photoFor(e) ?? art.src, alt: e.title + ' — illustration from The Purple Door Compendium',
          summary: sentences(e.summary), basics: basicsFor(e.collection, e.fields),
          toxic: !!pdCodexFlags(e.id).toxic, warning: pdCodexFlags(e.id).warning ?? null, cultureNotice: pdCodexFlags(e.id).cultureNotice ?? null,
          href: '/community/codex/' + e.collection + '/' + e.id, bookmarkId: e.id, requestSlug: null,
        }
        return finish(base, e.collection, e.id, e.title)
      }
    }
    const g = published.find(x => '/community/codex/term/' + x.slug === target) ?? gen
    if (g && !row.needsPage) return finish(generatedCard(g), g.category, 'generated-' + g.slug, g.name)

    if (row.needsPage) {
      const src = glossaryBySlug(row.slug)
      void src
      const base: Omit<CompendiumCard, 'shop' | 'saved'> = {
        key: row.slug,
        kind: 'pending',
        name: row.term,
        category: 'Glossarium',
        image: row.image,
        alt: row.alt,
        summary: row.definition,
        basics: [],
        toxic: false,
        warning: null,
        cultureNotice: null,
        href: '/community/codex/term/' + row.slug,
        bookmarkId: null,
        requestSlug: row.slug,
      }
      return { ...base, shop: null, saved: false }
    }
  }

  if (gen) return finish(generatedCard(gen), gen.category, 'generated-' + gen.slug, gen.name)

  // Fall back to an exact title match.
  const named = RESOURCES.filter(r => normalizeGloss(r.title) === normalizeGloss(q))
  if (named.length) {
    const match = matchGlossaryTerm({ term: q, definition: '' })
    const r = match.target?.r ?? (named.length === 1 ? named[0] : undefined)
    if (r) return finish(resourceCard(r), r.category, r.id, r.title)
  }
  return null
}

async function finish(base: Omit<CompendiumCard, 'shop' | 'saved'>, category: string, shopId: string, shopName: string): Promise<CompendiumCard> {
  const [shop, saved] = await Promise.all([
    shopFor(category, shopId, shopName),
    savedFor(base.bookmarkId),
  ])
  return { ...base, shop, saved }
}

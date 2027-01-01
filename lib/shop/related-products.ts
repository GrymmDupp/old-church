import 'server-only'
import { unstable_cache } from 'next/cache'
import { createServiceSupabase } from '@/lib/supabase/server'
import { getPrivacySettings } from '@/lib/data/pagan-features'
import { formatPriceCents } from '@/lib/beyond-the-veil/types'
import resourcesJson from '@/data/community/resources/resources.json'
import purpleDoorJson from '@/data/community/purple-door/entries.json'
import codexJson from '@/data/community/codex/codex.json'

import type { RelatedShopProduct, RelatedShopResult, SupplyItem, SupplyList } from './related-types'
export type { RelatedShopProduct, RelatedShopResult, SupplyItem, SupplyList }

type TopicInput =
  | string
  | {
      id?: string | null
      name?: string | null
      aliases?: string[]
      text?: string | null
      linkedIds?: string[]
    }

type CatalogProduct = {
  id: string
  slug: string
  title: string
  priceLabel: string
  makerName: string
  photo: string | null
  artisan: boolean
  haystack: string
  relatedIds: string[]
  botanicalTags: string[]
  category: string
  automaticMatch: boolean
}

type EntryRef = {
  ids: Set<string>
  names: string[]
  title: string
}

const STOPWORDS = new Set([
  'a', 'an', 'and', 'the', 'of', 'for', 'with', 'to', 'in', 'on', 'or', 'by', 'from',
  'herb', 'herbs', 'plant', 'plants', 'tree', 'trees', 'stone', 'stones', 'crystal', 'crystals',
  'magic', 'majick', 'magick', 'oil', 'soap', 'tea', 'bath', 'moon', 'full', 'new',
  'day', 'week', 'color', 'colour', 'tool', 'tools', 'spell', 'ritual', 'offering',
  'love', 'protection', 'luck', 'peace', 'healing', 'energy', 'power', 'work', 'working',
  'witch', 'wytch', 'shop', 'item', 'natural', 'handmade', 'small', 'batch',
])

type ResourceEntry = {
  id: string
  category: string
  title: string
  codexId?: string
  wortsId?: string
  plantId?: string
  pdId?: string
}

type PdEntry = {
  id: string
  name: string
  aliases?: string[]
  codexIds?: string[]
  resourceIds?: string[]
}

type CodexEntry = { id: string; collection: string; title: string }

const resources = ((resourcesJson as { entries: ResourceEntry[] }).entries ?? [])
const purple = ((purpleDoorJson as { entries: PdEntry[] }).entries ?? [])
const codexRaw = codexJson as unknown
const codexEntries: CodexEntry[] = Array.isArray(codexRaw)
  ? (codexRaw as CodexEntry[])
  : (((codexRaw as { entries?: CodexEntry[] }).entries) ?? [])

function norm(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, ' ')
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function hasWholeWord(haystack: string, term: string): boolean {
  const t = norm(term)
  if (t.length < 3) return false
  const re = new RegExp('(?<![\\p{L}\\p{N}])' + escapeRegExp(t) + '(?![\\p{L}\\p{N}])', 'iu')
  return re.test(haystack)
}

function usableTerm(term: string, primary: boolean): boolean {
  const t = norm(term)
  if (t.length < 3) return false
  if (!primary && !t.includes(' ') && STOPWORDS.has(t)) return false
  return true
}

const index: EntryRef[] = []
const byKey = new Map<string, EntryRef>()

function remember(ref: EntryRef, keys: string[]) {
  for (const key of keys) {
    const k = norm(key)
    if (k && !byKey.has(k)) byKey.set(k, ref)
  }
}

function buildIndex() {
  if (index.length) return
  const groups = new Map<string, EntryRef>()

  function groupFor(ids: string[], title: string): EntryRef {
    for (const id of ids) {
      const found = groups.get(id)
      if (found) return found
    }
    const ref: EntryRef = { ids: new Set(ids.filter(Boolean)), names: [], title }
    for (const id of ids) if (id) groups.set(id, ref)
    index.push(ref)
    return ref
  }

  for (const r of resources) {
    const ids = [r.id, r.codexId, r.wortsId, r.plantId, r.pdId].filter((x): x is string => Boolean(x))
    const ref = groupFor(ids, r.title)
    for (const id of ids) ref.ids.add(id)
    if (r.title) ref.names.push(r.title)
    remember(ref, [...ids, r.title])
  }

  for (const e of codexEntries) {
    const ref = groupFor([e.id], e.title)
    ref.ids.add(e.id)
    if (e.title) ref.names.push(e.title)
    remember(ref, [e.id, e.title])
  }

  for (const p of purple) {
    const ids = [p.id, ...(p.codexIds ?? []), ...(p.resourceIds ?? [])]
    const ref = groupFor(ids, p.name)
    for (const id of ids) if (id) ref.ids.add(id)
    if (p.name) ref.names.push(p.name)
    for (const alias of p.aliases ?? []) ref.names.push(alias)
    remember(ref, [...ids, p.name, ...(p.aliases ?? [])])
  }
}

function resolveTopic(input: TopicInput): { term: string; ids: Set<string>; names: string[]; text: string } {
  buildIndex()
  const topic = typeof input === 'string' ? { name: input, id: input } : input
  const ids = new Set<string>()
  const names: string[] = []
  let term = (topic.name ?? '').trim()

  const candidates = [topic.id, topic.name, ...(topic.linkedIds ?? [])].filter((x): x is string => Boolean(x && x.trim()))
  for (const c of candidates) {
    const ref = byKey.get(norm(c))
    if (!ref) continue
    for (const id of Array.from(ref.ids)) ids.add(id)
    names.push(...ref.names)
    if (!term) term = ref.title
  }
  if (topic.name) names.push(topic.name)
  if (topic.aliases) names.push(...topic.aliases)
  if (!term && topic.id) term = topic.id
  const text = (topic.text ?? '').trim()
  return { term: term || names[0] || '', ids, names, text }
}

const AUTOMATIC_SUPPLY_CATEGORIES = new Set([
  'herbs & botanicals',
  'crystals & stones',
  'teas',
  'spell kits',
  'candles',
  'tools',
  'incense',
  'oils',
  // Existing combined category used by the shop's product import.
  'herbs & teas',
  'candles & ritual',
])
const NON_SUPPLY_TITLE = /\b(soaps?|bath bombs?|body butter|body lotion|lotion|jewelry|jewellery|necklace|bracelet|earrings?|clothing|t-shirt|fine art print)\b/i

async function loadCatalog(): Promise<CatalogProduct[]> {
  const sb = createServiceSupabase()
  if (!sb) return []
  const [productsRes, makersRes] = await Promise.all([
    sb
      .from('btv_products')
      .select('id, slug, title, subtitle, story, category, ingredients_materials, botanical_tags, moon_tags, photos, price_cents, price_note, online_qty, instore_qty, made_to_order, status, maker_id, related_compendium_ids, price_pending, listing_type')
      .eq('status', 'published')
      .eq('listing_type', 'retail'),
    sb.from('btv_makers').select('id, studio_name, display_name, artisan_guild_verified, user_id'),
  ])
  const makers = new Map<string, { name: string; artisan: boolean }>()
  for (const m of (makersRes.data ?? []) as Record<string, unknown>[]) {
    makers.set(String(m.id), {
      name: String(m.studio_name || m.display_name || 'Beyond the Veil'),
      artisan: Boolean(m.artisan_guild_verified),
    })
  }
  const out: CatalogProduct[] = []
  for (const r of (productsRes.data ?? []) as Record<string, unknown>[]) {
    const online = Number(r.online_qty ?? 0)
    const instore = Number(r.instore_qty ?? 0)
    // Exclude dormant supply listings even when they are explicitly linked.
    if (r.listing_type != null && r.listing_type !== 'retail') continue
    // Price-pending items are not offered as available supplies while their price is unconfirmed.
    if (r.price_pending === true) continue
    const made = Boolean(r.made_to_order)
    if (!(online > 0 || instore > 0 || made)) continue
    const botanical = Array.isArray(r.botanical_tags) ? r.botanical_tags.map(String) : []
    const moon = Array.isArray(r.moon_tags) ? r.moon_tags.map(String) : []
    const photos = Array.isArray(r.photos) ? r.photos.map(String).filter(Boolean) : []
    const maker = r.maker_id ? makers.get(String(r.maker_id)) : undefined
    const haystack = [
      r.title,
      r.subtitle,
      r.story,
      r.category,
      r.ingredients_materials,
      ...botanical,
      ...moon,
    ]
      .filter(Boolean)
      .join(' \n ')
    const related = Array.isArray(r.related_compendium_ids) ? r.related_compendium_ids.map(String) : []
    out.push({
      id: String(r.id),
      slug: String(r.slug),
      title: String(r.title),
      priceLabel: formatPriceCents(r.price_cents === null || r.price_cents === undefined ? null : Number(r.price_cents), r.price_note ? String(r.price_note) : 'Inquire for price'),
      makerName: maker?.name ?? 'Beyond the Veil',
      photo: photos[0] ?? null,
      artisan: Boolean(maker?.artisan),
      haystack,
      relatedIds: related,
      botanicalTags: botanical,
      category: String(r.category ?? ''),
      automaticMatch: AUTOMATIC_SUPPLY_CATEGORIES.has(norm(String(r.category ?? '').replace(/\s+and\s+/gi, ' & '))) && !NON_SUPPLY_TITLE.test(String(r.title ?? '')),
    })
  }
  return out
}

const cachedCatalog = unstable_cache(loadCatalog, ['btv-related-catalog-v3'], { revalidate: 60 })

function productMatches(product: CatalogProduct, ids: Set<string>, names: string[]): boolean {
  if (product.relatedIds.some(id => ids.has(id))) return true
  if (!product.automaticMatch) return false
  const primary = names[0] ?? ''
  for (const name of names) {
    if (!usableTerm(name, norm(name) === norm(primary))) continue
    if (hasWholeWord(product.haystack, name)) return true
  }
  return false
}

function textMentions(text: string, names: string[]): boolean {
  const primary = names[0] ?? ''
  for (const name of names) {
    if (!usableTerm(name, norm(name) === norm(primary))) continue
    if (hasWholeWord(text, name)) return true
  }
  return false
}

export async function findRelatedShopProducts(input: TopicInput | TopicInput[]): Promise<RelatedShopResult | null> {
  const topics = Array.isArray(input) ? input : [input]
  if (!topics.length) return null

  let privacyHidden = false
  try {
    const privacy = await getPrivacySettings()
    privacyHidden = privacy.neutralInApp
  } catch {
    privacyHidden = false
  }
  if (privacyHidden) return null

  const catalog = await cachedCatalog()
  if (!catalog.length) return null

  buildIndex()
  const picked: CatalogProduct[] = []
  const seen = new Set<string>()
  let term = ''

  for (const topic of topics) {
    const resolved = resolveTopic(topic)
    if (!term && resolved.term) term = resolved.term

    const mentionedIds = new Set(resolved.ids)
    const mentionedNames = [...resolved.names]

    if (resolved.text) {
      for (const ref of index) {
        if (textMentions(resolved.text, ref.names.length ? ref.names : [ref.title])) {
          for (const id of Array.from(ref.ids)) mentionedIds.add(id)
          mentionedNames.push(...ref.names)
          if (!term) term = ref.title
        }
      }
      // Also match product words directly against the private text, without storing it.
      for (const product of catalog) {
        if (seen.has(product.id) || !product.automaticMatch) continue
        const words = [product.title, ...product.botanicalTags]
        if (words.some(w => usableTerm(w, true) && hasWholeWord(resolved.text, w))) {
          seen.add(product.id)
          picked.push(product)
          if (!term) term = product.botanicalTags[0] || product.title
        }
      }
    }

    for (const product of catalog) {
      if (seen.has(product.id)) continue
      if (productMatches(product, mentionedIds, mentionedNames)) {
        seen.add(product.id)
        picked.push(product)
        if (!term) term = resolved.term
      }
    }
    if (picked.length >= 3) break
  }

  if (!picked.length) return null
  const searchTerm = term || picked[0].title
  return {
    term: searchTerm,
    products: picked.slice(0, 3).map(p => ({
      id: p.id,
      slug: p.slug,
      title: p.title,
      priceLabel: p.priceLabel,
      makerName: p.makerName,
      photo: p.photo,
      artisan: p.artisan,
    })),
    moreHref: '/beyond-the-veil?q=' + encodeURIComponent(searchTerm),
  }
}

export async function findGuildShopProducts(guildId: string): Promise<RelatedShopResult | null> {
  if (guildId === 'guilds-herbalist-guild') {
    return findRelatedShopProducts(['Lavender', 'Sage', 'Mugwort', 'Calendula', 'Lemon'])
  }
  if (guildId === 'guilds-artisan-guild') {
    let privacyHidden = false
    try {
      privacyHidden = (await getPrivacySettings()).neutralInApp
    } catch {
      privacyHidden = false
    }
    if (privacyHidden) return null
    const catalog = await cachedCatalog()
    if (!catalog.length) return null
    const products = catalog.slice(0, 3)
    return {
      term: 'handmade',
      products: products.map(p => ({
        id: p.id,
        slug: p.slug,
        title: p.title,
        priceLabel: p.priceLabel,
        makerName: p.makerName,
        photo: p.photo,
        artisan: p.artisan,
      })),
      moreHref: '/beyond-the-veil',
    }
  }
  if (guildId === 'guilds-divination-guild') {
    return findRelatedShopProducts(['Full Moon', 'New Moon', 'Tarot', 'Rune'])
  }
  return null
}

export function compendiumChoices(): { id: string; title: string; category: string }[] {
  return resources
    .map(r => ({ id: r.id, title: r.title, category: r.category }))
    .sort((a, b) => a.title.localeCompare(b.title))
}

const SUPPLY_CATEGORIES = new Set(['plants', 'worts', 'baneful', 'trees', 'minerals', 'tools'])

async function privacyHidesShop(): Promise<boolean> {
  try {
    return (await getPrivacySettings()).neutralInApp
  } catch {
    return false
  }
}

function supplyRefs(): { title: string; ids: string[]; names: string[] }[] {
  buildIndex()
  const out: { title: string; ids: string[]; names: string[] }[] = []
  const seen = new Set<string>()
  for (const r of resources) {
    if (!SUPPLY_CATEGORIES.has(r.category)) continue
    const key = norm(r.title)
    if (!key || seen.has(key) || STOPWORDS.has(key)) continue
    seen.add(key)
    const ref = byKey.get(key)
    out.push({
      title: r.title,
      ids: ref ? Array.from(ref.ids) : [r.id],
      names: ref?.names.length ? ref.names : [r.title],
    })
  }
  return out
}

function cleanSupplyLine(line: string): string {
  return line
    .replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '')
    .replace(/^\s*\[[ xX]\]\s*/, '')
    .trim()
    .slice(0, 120)
}

export function extractSupplyLabels(body: string, linkedIds: string[] = []): { label: string; id?: string }[] {
  buildIndex()
  const items: { label: string; id?: string }[] = []
  const seen = new Set<string>()
  const add = (label: string, id?: string) => {
    const clean = cleanSupplyLine(label)
    const key = norm(clean)
    if (!clean || key.length < 2 || seen.has(key)) return
    seen.add(key)
    items.push({ label: clean, id })
  }

  const lines = body.split(/\r?\n/)
  let inList = false
  for (const line of lines) {
    const heading = line.match(/^\s*(ingredients|materials|supplies|you will need|what you.?ll need)\s*:?\s*(.*)$/i)
    if (heading) {
      inList = true
      if (heading[2]?.trim()) {
        for (const part of heading[2].split(/,| and /i)) add(part)
      }
      continue
    }
    if (inList) {
      if (!line.trim()) {
        inList = false
        continue
      }
      if (/^\s*#{1,3}\s+/.test(line) || /^\s*(steps?|method|directions|instructions)\s*:/i.test(line)) {
        inList = false
        continue
      }
      add(line)
      continue
    }
    if (/^\s*(?:[-*•]|\d+[.)])\s+\S/.test(line)) add(line)
  }

  for (const id of linkedIds) {
    const ref = byKey.get(norm(id))
    if (ref) add(ref.title, id)
  }

  for (const ref of supplyRefs()) {
    if (ref.names.some(name => usableTerm(name, norm(name) === norm(ref.title)) && hasWholeWord(body, name))) {
      const already = items.some(item => ref.names.some(name => hasWholeWord(item.label, name)) || norm(item.label) === norm(ref.title))
      if (!already) add(ref.title, ref.ids[0])
    }
  }

  return items.slice(0, 24)
}

async function productsForSupply(label: string, id?: string): Promise<CatalogProduct[]> {
  const catalog = await cachedCatalog()
  if (!catalog.length) return []
  const resolved = resolveTopic({ id, name: label })
  const hits: CatalogProduct[] = []
  for (const product of catalog) {
    if (productMatches(product, resolved.ids, resolved.names.length ? resolved.names : [label])) {
      hits.push(product)
      continue
    }

    // A line such as "dried lavender" can still use an explicit link to Lavender.
    const explicitlyLinked = product.relatedIds.some(relatedId => {
      const ref = byKey.get(norm(relatedId))
      return Boolean(ref?.names.some(name =>
        name.trim().length >= 3 &&
        !STOPWORDS.has(norm(name)) &&
        hasWholeWord(label, name)
      ))
    })
    if (explicitlyLinked) {
      hits.push(product)
      continue
    }

    if (!product.automaticMatch) continue
    const terms = [product.title, ...product.botanicalTags]
    if (terms.some(term => !STOPWORDS.has(norm(term)) && usableTerm(term, true) && hasWholeWord(label, term))) hits.push(product)
  }
  return hits
}

export async function buildSupplyList(
  labels: { label: string; id?: string }[],
): Promise<SupplyList | null> {
  if (!labels.length) return null
  const hide = await privacyHidesShop()
  const items: SupplyItem[] = []
  const productIds: string[] = []
  for (const item of labels) {
    let shopHref: string | null = null
    if (!hide) {
      const hits = await productsForSupply(item.label, item.id)
      if (hits.length === 1) {
        shopHref = '/beyond-the-veil/p/' + encodeURIComponent(hits[0].slug)
        if (!productIds.includes(hits[0].id)) productIds.push(hits[0].id)
      } else if (hits.length > 1) {
        shopHref = '/beyond-the-veil?gather=' + hits.map(h => h.id).join(',')
        for (const hit of hits) if (!productIds.includes(hit.id)) productIds.push(hit.id)
      }
    }
    items.push({ label: item.label, shopHref })
  }
  return {
    items,
    gatherHref: !hide && productIds.length ? '/beyond-the-veil?gather=' + productIds.join(',') : null,
  }
}

export async function supplyListFromText(body: string, linkedIds: string[] = []): Promise<SupplyList | null> {
  return buildSupplyList(extractSupplyLabels(body, linkedIds))
}

export async function supplyListFromItems(
  items: { name: string; keeperId?: string | null }[],
): Promise<SupplyList | null> {
  return buildSupplyList(items.map(item => ({ label: item.name, id: item.keeperId ?? undefined })))
}

export async function compendiumShopLine(topic: { id: string; name: string }): Promise<{ text: string; href: string } | null> {
  const result = await findRelatedShopProducts(topic)
  if (!result) return null
  const name = topic.name.trim()
  const shown = name ? name.charAt(0).toLowerCase() + name.slice(1) : result.term
  return {
    text: 'You can find ' + shown + ' in our shop.',
    href: '/beyond-the-veil?gather=' + result.products.map(product => product.id).join(','),
  }
}

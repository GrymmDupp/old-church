// Typed access to the Purple Door Codex snapshot (data/community/codex/*.json).
// Source: https://theoldchurch.grok.me/ . Refresh with: node scripts/import-codex.mjs
// This module is read-only reference data. It holds no wedding or member data.
import { ELDER_GUILD_NOTE_PUBLIC } from '@/lib/features'
import codexJson from '@/data/community/codex/codex.json'
import eventsJson from '@/data/community/codex/events.json'
import collectionsJson from '@/data/community/codex/collections.json'
import descriptionsJson from '@/data/community/codex/collection-descriptions.json'
import guildShelvesJson from '@/data/community/codex/guild-shelves.json'
import snapshotJson from '@/data/community/codex/SNAPSHOT.json'
import { RESOURCES } from '@/lib/community/resources'
import { festivalNamesDeep } from './festival-names'
import { refreshCalendarFields, currentCalendarName, currentCalendarBlurb } from './calendar-dates'

export type Field = { label: string; value: string }

export type Entry = { id: string; collection: string; title: string; summary: string; fields: Field[]; when?: string }
export type Collection = { id: string; name: string; group: string; blurb: string }
export type ChurchEvent = { id: string; title: string; start: string; end: string; blurb: string; place: string }
export type GuideChapter = { id: string; chapter: string; heading: string; concept: string; items: string[] }

export const TZ = 'America/Detroit'
export const SNAPSHOT = snapshotJson as { source: string; bundle: string; fetchedAt: string; counts: Record<string, number> }

const RAW_ENTRIES = (codexJson as unknown as { entries: Entry[] }).entries
  .map(e => festivalNamesDeep({ ...e, fields: refreshCalendarFields(e.collection, e.id, e.title, e.fields) }))

// GEMINI-26 / GEMINI-32: keep one copy when the same shelf repeats the same title and summary.
const seenEntry = new Set<string>()
export const ENTRIES = RAW_ENTRIES.filter(e => {
  const key = e.collection + '|' + e.title.trim().toLowerCase() + '|' + (e.summary ?? '').trim().toLowerCase()
  if (seenEntry.has(key)) return false
  seenEntry.add(key)
  return true
})

// Resources lists two standalone guild-batch plants (Cleavers, Ground Ivy) on its Plant shelf.
// Include them in the Compendium Plant Majick shelf too, so both shelves list and count the same 252 plants.
const COMPENDIUM_COLLECTIONS = new Set((collectionsJson as Collection[]).map(c => c.id))
const codexIds = new Set(ENTRIES.map(e => e.id))
for (const r of RESOURCES) {
  if (r.category !== 'plants' || codexIds.has(r.id) || (r.codexId && codexIds.has(r.codexId))) continue
  if (!COMPENDIUM_COLLECTIONS.has(r.category)) continue
  ENTRIES.push({
    id: r.id,
    collection: 'plants',
    title: r.title,
    summary: r.summary,
    fields: r.fields.map(f => ({ label: f.label, value: f.value })),
  })
  codexIds.add(r.id)
}
export const GUIDE = (codexJson as unknown as { guide: { intro: string; chapters: GuideChapter[] } }).guide
export const COLLECTIONS = (collectionsJson as Collection[]).map(c => ({ ...c, name: currentCalendarName(c.name), blurb: currentCalendarBlurb(c.blurb) }))
export const DESCRIPTIONS = descriptionsJson as Record<string, string>
export const EVENTS = (eventsJson as ChurchEvent[]).map(e => festivalNamesDeep(e)).slice().sort((a, b) => a.start.localeCompare(b.start))
const GUILD_SHELVES = guildShelvesJson as Record<string, string[]>

export const GROUP_LABELS: Record<string, string> = {
  green: 'The green world', work: 'Workings', sacred: 'Sacred calendar', year: 'Through the year',
}

const byId = new Map(ENTRIES.map(e => [e.id, e]))
export const entry = (id: string) => byId.get(id)
export const collection = (id: string) => COLLECTIONS.find(c => c.id === id)
export const inCollection = (id: string) => ENTRIES.filter(e => e.collection === id)
export const GUILDS = inCollection('guilds').sort((a, b) => a.title.localeCompare(b.title))
export const shelvesForGuild = (guildId: string) => (GUILD_SHELVES[guildId] ?? []).map(collection).filter((c): c is Collection => !!c)

export const guildName = (e: Entry) => e.title.replace(/ Guild$/, '')

/** Where the church's own pages use a different name for the same festival (see SOURCE_NOTES). */
// The festival is written "Lughnasadh (Lammas)" everywhere, so no alias note is needed.
export const WHEEL_ALIASES: Record<string, string> = {}

export function search(q: string, only?: string, limit = 60): Entry[] {
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean)
  if (!terms.length) return []
  const scored: { e: Entry; s: number }[] = []
  for (const e of ENTRIES) {
    if (only && e.collection !== only) continue
    const title = e.title.toLowerCase()
    const summary = e.summary.toLowerCase()
    let s = 0
    let all = true
    for (const t of terms) {
      let ts = 0
      if (title === t) ts = 100
      else if (title.startsWith(t)) ts = 60
      else if (title.includes(t)) ts = 40
      else if (summary.includes(t)) ts = 15
      else if (publicFields(e).some(f => f.value.toLowerCase().includes(t))) ts = 5
      if (!ts) { all = false; break }
      s += ts
    }
    if (all) scored.push({ e, s })
  }
  return scored.sort((a, b) => b.s - a.s || a.e.title.localeCompare(b.e.title)).slice(0, limit).map(x => x.e)
}

// ---- dates (America/Detroit)
function parts(d: Date) {
  const f = new Intl.DateTimeFormat('en-US', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d)
  const get = (t: string) => f.find(p => p.type === t)!.value
  return { y: get('year'), m: get('month'), d: get('day') }
}
export const todayKey = (d = new Date()) => { const p = parts(d); return p.m + '-' + p.d }

export const fmtDay = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { timeZone: TZ, weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
export const fmtTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' })

export const upcomingEvents = (from = new Date(), limit = 50) => EVENTS.filter(e => new Date(e.end) >= from).slice(0, limit)

/** Pause for Peace: one line for every day of the year (the Codex stores them under 2025 dates). */
export function peaceFor(d = new Date()): Entry | undefined {
  const key = todayKey(d)
  return inCollection('peace').find(e => (e.when ?? '').slice(5) === key)
}

const MONTHS: Record<string, number> = { january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12 }
/** Druid tree month containing today, using each tree's "Modern dates" range. */
export function treeFor(d = new Date()): Entry | undefined {
  const p = parts(d)
  const today = Number(p.m) * 100 + Number(p.d)
  for (const e of inCollection('trees')) {
    const raw = e.fields.find(f => f.label === 'Modern dates')?.value ?? ''
    const m = raw.match(/([A-Za-z]+)\s+(\d+)\s*[-–]\s*([A-Za-z]+)\s+(\d+)/)
    if (!m) continue
    const a = MONTHS[m[1].toLowerCase()] * 100 + Number(m[2])
    const b = MONTHS[m[3].toLowerCase()] * 100 + Number(m[4])
    if (a <= b ? today >= a && today <= b : today >= a || today <= b) return e
  }
  return undefined
}

export const isSoulCareEvent = (e: ChurchEvent) => /^Soul Care Sunday|^Friends Giving/i.test(e.title)
export const isWheelEvent = (e: ChurchEvent) => /^Wheel of the Year/i.test(e.title)
export const isBondFyre = (e: ChurchEvent) => /^Bond Fyre/i.test(e.title)

const photoByCodexId = new Map<string, string>()
const photoByCatTitle = new Map<string, string>()
for (const r of RESOURCES) {
  const src = r.plate ?? r.photo
  if (!src) continue
  if (r.codexId) photoByCodexId.set(r.codexId, src)
  photoByCodexId.set(r.id, src)
  photoByCatTitle.set(r.category + '|' + r.title.toLowerCase(), src)
}
export const photoFor = (e: Entry): string | undefined =>
  photoByCodexId.get(e.id) ?? photoByCatTitle.get(e.collection + '|' + e.title.toLowerCase())

// Photographer / licence credit for verified Creative Commons photos (e.g. the replacement tool photos).
export type PhotoCredit = { imageCredit?: string; imageCreditUrl?: string; licenseUrl?: string }
const creditByCodexId = new Map<string, PhotoCredit>()
const creditByCatTitle = new Map<string, PhotoCredit>()
for (const r of RESOURCES) {
  if (!r.imageCredit) continue
  const c: PhotoCredit = { imageCredit: r.imageCredit, imageCreditUrl: r.imageCreditUrl, licenseUrl: r.licenseUrl }
  if (r.codexId) creditByCodexId.set(r.codexId, c)
  creditByCodexId.set(r.id, c)
  creditByCatTitle.set(r.category + '|' + r.title.toLowerCase(), c)
}
export const photoCreditFor = (e: Entry): PhotoCredit | undefined =>
  creditByCodexId.get(e.id) ?? creditByCatTitle.get(e.collection + '|' + e.title.toLowerCase())

export const COLOR_SWATCHES: Record<string, string> = {
  red: '#b91c1c', orange: '#ea580c', yellow: '#eab308', green: '#15803d', blue: '#1d4ed8',
  purple: '#6b21a8', pink: '#ec4899', white: '#f8fafc', black: '#18181b', brown: '#78350f',
  silver: '#cbd5e1', gold: '#d4af37', indigo: '#3730a3', violet: '#7c3aed', turquoise: '#14b8a6',
  magenta: '#c026d3', teal: '#0f766e', olive: '#65a30d', coral: '#fb7185', copper: '#b87333',
}
export const colorSwatch = (title: string): string | undefined => COLOR_SWATCHES[title.trim().toLowerCase()]

/** Fields shown to members. Hides the Elder Guild note while ELDER_GUILD_NOTE_PUBLIC is false. */
export function publicFields(e: Entry): Field[] {
  if (!ELDER_GUILD_NOTE_PUBLIC && e.id === 'guilds-elder-guild') return e.fields.filter(f => f.label !== 'Note')
  return e.fields
}

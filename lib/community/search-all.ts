// One search over everything on the community side. Community-only: never imported by couple, vendor or admin wedding views.
import { search as codexSearch, collection } from './codex'
import { searchResources, RESOURCES, rcategory } from './resources'
import { SECTIONS } from './site'
import { GUILD_INFO } from './guild-drive'
import { pdGuild } from './purple-door'
import { extraHits } from './search-extra'

export type Kind = 'resource' | 'codex' | 'guild' | 'page' | 'event' | 'library' | 'learning'
export type Hit = { kind: Kind; tag: string; title: string; summary: string; href: string; image?: string }
export const KINDS: { id: Kind; label: string }[] = [
  { id: 'resource', label: 'Resources' }, { id: 'guild', label: 'Guilds' }, { id: 'event', label: 'Events' },
  { id: 'library', label: 'Library' }, { id: 'learning', label: 'Learning' }, { id: 'codex', label: 'Compendium' }, { id: 'page', label: 'Pages' },
]

const linkedCodex = new Set(RESOURCES.map(r => r.codexId).filter(Boolean))
const terms = (q: string) => q.toLowerCase().split(/\s+/).filter(Boolean)
const hay = (s: string, ts: string[]) => ts.every(t => s.toLowerCase().includes(t))

export function searchAll(q: string, kind?: Kind): Hit[] {
  const ts = terms(q); if (!ts.length) return []
  const hits: Hit[] = []
  const want = (k: Kind) => !kind || kind === k
  if (want('resource')) for (const r of searchResources(q, undefined, 60)) hits.push({ kind: 'resource', tag: rcategory(r.category)?.name ?? 'Resource', title: r.title, summary: r.summary, href: '/community/resources/' + r.category + '/' + r.id, image: r.plate ?? r.photo })
  if (want('codex')) for (const e of codexSearch(q, undefined, 80)) if (!linkedCodex.has(e.id) && e.collection !== 'guilds') hits.push({ kind: 'codex', tag: collection(e.collection)?.name ?? 'Compendium', title: e.title, summary: e.summary, href: '/community/codex/' + e.collection + '/' + e.id })
  if (want('guild')) for (const g of GUILD_INFO) {
    const text = g.name + ' ' + g.description + ' ' + (g.charmQuest?.charms.map(c => c.name + ' ' + c.requirements.join(' ')).join(' ') ?? '')
    if (hay(text + ' ' + (pdGuild(g.id)?.links.map(l => l.label).join(' ') ?? ''), ts)) hits.push({ kind: 'guild', tag: 'Guild', title: g.name + ' Guild', summary: pdGuild(g.id)?.description ?? g.description, href: '/community/guilds/' + g.id })
  }
  if (want('page')) for (const s of SECTIONS) if (hay(s.title + ' ' + s.paragraphs.join(' '), ts)) hits.push({ kind: 'page', tag: 'Community page', title: s.title, summary: s.paragraphs[0] ?? '', href: '/community/' + s.slug })
  hits.push(...extraHits(q, kind))
  return hits
}

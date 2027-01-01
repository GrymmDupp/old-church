// One search over everything on the community side. Community-only: never imported by couple, vendor or admin wedding views.
import { search as codexSearch, collection } from './codex'
import { searchResources, RESOURCES, rcategory } from './resources'
import { compendiumHrefForResource } from './compendium-routes'
import { SECTIONS } from './site'
import { GUILD_INFO } from './guild-drive'
import { pdGuild } from './purple-door'
import { extraHits } from './search-extra'

export type Kind = 'codex' | 'guild' | 'page' | 'event' | 'library' | 'learning'
export type Hit = { kind: Kind; tag: string; title: string; summary: string; href: string; image?: string }
export const KINDS: { id: Kind; label: string }[] = [
  { id: 'codex', label: 'Compendium' }, { id: 'guild', label: 'Guilds' }, { id: 'event', label: 'Events' },
  { id: 'library', label: 'Library' }, { id: 'learning', label: 'Learning' }, { id: 'page', label: 'Pages' },
]

const terms = (q: string) => q.toLowerCase().split(/\s+/).filter(Boolean)
const hay = (s: string, ts: string[]) => ts.every(t => s.toLowerCase().includes(t))

export function searchAll(q: string, kind?: Kind): Hit[] {
  const ts = terms(q); if (!ts.length) return []
  const hits: Hit[] = []
  const want = (k: Kind) => !kind || kind === k
  if (want('codex')) {
    const seen = new Set<string>()
    for (const r of searchResources(q, undefined, 80)) {
      const href = compendiumHrefForResource(r)
      if (seen.has(href)) continue
      seen.add(href)
      hits.push({ kind: 'codex', tag: rcategory(r.category)?.name ?? 'Compendium', title: r.title, summary: r.summary, href, image: r.plate ?? r.photo })
    }
    for (const e of codexSearch(q, undefined, 80)) {
      if (e.collection === 'guilds') continue
      const href = '/community/codex/' + e.collection + '/' + e.id
      if (seen.has(href)) continue
      seen.add(href)
      hits.push({ kind: 'codex', tag: collection(e.collection)?.name ?? 'Compendium', title: e.title, summary: e.summary, href })
    }
  }
  if (want('guild')) for (const g of GUILD_INFO) {
    const text = g.name + ' ' + g.description + ' ' + (g.charmQuest?.charms.map(c => c.name + ' ' + c.requirements.join(' ')).join(' ') ?? '')
    if (hay(text + ' ' + (pdGuild(g.id)?.links.map(l => l.label).join(' ') ?? ''), ts)) hits.push({ kind: 'guild', tag: 'Guild', title: g.name + ' Guild', summary: pdGuild(g.id)?.description ?? g.description, href: '/community/guilds/' + g.id })
  }
  if (want('page')) for (const s of SECTIONS) if (hay(s.title + ' ' + s.paragraphs.join(' '), ts)) hits.push({ kind: 'page', tag: 'Community page', title: s.title, summary: s.paragraphs[0] ?? '', href: '/community/' + s.slug })
  hits.push(...extraHits(q, kind))
  return hits
}

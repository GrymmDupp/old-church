// Event, library and learning hits. Filled in as those sources are imported.
import type { Hit, Kind } from './search-all'
import { CEVENTS, dayLabel } from './events'

export function extraHits(q: string, kind?: Kind): Hit[] {
  const ts = q.toLowerCase().split(/\s+/).filter(Boolean)
  const out: Hit[] = []
  if (!kind || kind === 'event') for (const e of CEVENTS) {
    const text = [e.title, e.summary, e.pack?.title, e.pack?.body].join(' ').toLowerCase()
    if (ts.every(t => text.includes(t))) out.push({ kind: 'event', tag: 'Event · ' + dayLabel(e.date), title: e.title, summary: e.pack?.blurb || e.summary, href: '/community/events/' + e.id })
  }
  return out
}

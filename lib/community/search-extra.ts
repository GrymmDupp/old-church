import { ROOT_AND_REDE_ENABLED } from '@/lib/features'
// Event, library and learning hits. Filled in as those sources are imported.
import type { Hit, Kind } from './search-all'
import { CEVENTS, dayLabel } from './events'
import { ISSUES, PATH_JOURNAL, issueLabel } from './library'
import { ZINE_ISSUES, zineLabel, SABBATS_2027, sabbatDayLabel } from './purple-door'

export function extraHits(q: string, kind?: Kind): Hit[] {
  const ts = q.toLowerCase().split(/\s+/).filter(Boolean)
  const out: Hit[] = []
  if (!kind || kind === 'event') for (const e of CEVENTS) {
    const text = [e.title, e.summary, e.pack?.title, e.pack?.body].join(' ').toLowerCase()
    if (ts.every(t => text.includes(t))) out.push({ kind: 'event', tag: 'Event · ' + dayLabel(e.date), title: e.title, summary: e.pack?.blurb || e.summary, href: '/community/events/' + e.id })
  }
  if (!kind || kind === 'library') for (const i of ISSUES) {
    if (ts.every(t => (i.theme + ' ' + (i.topics ?? []).join(' ') + ' ' + issueLabel(i) + ' ezine').toLowerCase().includes(t)))
      out.push({ kind: 'library', tag: 'eZine · ' + issueLabel(i), title: i.theme, summary: i.topics ? 'In this issue: ' + i.topics.join(', ') : 'Purple Door eZine issue.', href: '/community/library' })
  }
  if (!kind || kind === 'library') for (const z of ZINE_ISSUES) {
    if (ts.every(t => (z.title + ' ' + z.edition + ' ' + zineLabel(z) + ' purple door magazine ezine zine published issue').toLowerCase().includes(t)))
      out.push({ kind: 'library', tag: 'eZine · ' + zineLabel(z), title: z.title, summary: 'Published Purple Door issue' + (z.edition ? ' (' + z.edition + ')' : '') + '. Opens in Google Drive from the eZine library.', href: '/community/library' })
  }
  if (!kind || kind === 'event') for (const s of SABBATS_2027) {
    const text = [s.title, s.description, sabbatDayLabel(s.date), s.date, 'wheel of the year sabbat 2027'].join(' ').toLowerCase()
    if (ts.every(t => text.includes(t))) out.push({ kind: 'event', tag: 'Wheel of the Year · ' + sabbatDayLabel(s.date), title: s.title + ' 2027', summary: s.description, href: '/community/wheel-of-the-year' })
  }
  if (!kind || kind === 'learning') {
    const items = [
      { title: 'Path journal', text: PATH_JOURNAL.intro + ' ' + PATH_JOURNAL.columns.join(', '), href: '/community/learning' },
      { title: 'Journal prompts', text: 'Prompts for your private journal: ' + PATH_JOURNAL.columns.slice(1).join(', '), href: '/community/journal' },
      ...(ROOT_AND_REDE_ENABLED ? [{ title: 'Root and Rede weekly rhythm', text: 'Tarot Tuesday, Wortcunning Wednesday, Theosophy Thursday, Weekly Focus', href: '/community/learning' }] : []),
      { title: 'Charm Quests', text: 'Three charms per guild: Herbalist and Astrology outlines', href: '/community/learning' },
    ]
    for (const it of items) if (ts.every(t => (it.title + ' ' + it.text).toLowerCase().includes(t))) out.push({ kind: 'learning', tag: 'Learning', title: it.title, summary: it.text, href: it.href })
  }
  return out
}

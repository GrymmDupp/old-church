// Build data/community/events/packs.json from the Drive folder "Event Media Packs" (read-only export).
// Only public-facing documents are used (00 copy pack, 02 Description, 03 Share Text). "05 - Details" run sheets, the ceremony
// script and the readings are internal and are filtered out of the raw export. No dates, times or links are invented:
// anything missing stays null and the app says so.
// Input : data/community/drive/raw/event-packs-public.json
// Output: data/community/events/packs.json
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const packs = JSON.parse(fs.readFileSync(path.join(root, 'data/community/drive/raw/event-packs-public.json'), 'utf8'))

const unesc = s => s.replace(/\\([|\-!.\[\]()#*_>+&"'])/g, '$1').replace(/\r/g, '')
const PLACEHOLDER = /insert|add rsvp|(ticket|tickets|registration|reserve your spot|link|save your spot)[^\n]*:\s*\**\s*file\b|find full details and save your spot here:\s*file/i

function section(t, startRe, endRe) {
  const a = t.search(startRe); if (a < 0) return ''
  const rest = t.slice(a); const nl = rest.indexOf('\n')
  const body = rest.slice(nl + 1)
  const b = endRe ? body.search(endRe) : -1
  return b < 0 ? body : body.slice(0, b)
}
function clean(md) {
  const lines = unesc(md).split('\n').map(l => l.replace(/\s+$/, ''))
  const out = []
  for (const l of lines) {
    if (PLACEHOLDER.test(l)) continue
    if (/^\|?\s*\*{0,2}(Date|Time|Location|Event Title|Event Name|Date & Time|Title)\b/i.test(l.replace(/^[|*\s-]+/, '')) && !/^[a-z]/.test(l)) continue
    if (/^(Date & Time|Location|Title|Event):/i.test(l)) continue
    if (/^\*\*(Event Title|Date & Time|Location|Tickets & RSVP|Tickets \/ Registration):?\*\*/i.test(l)) continue
    if (/^(Ticket|Tickets)\s*\/?\s*(RSVP )?Link:?\**\s*$/i.test(l.trim())) continue
    out.push(l)
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim()
}
const byDate = new Map()
for (const p of packs) {
  const m = p.folder.match(/^(\d{4}-\d{2}-\d{2}) - (.+)$/); if (!m) continue
  const g = byDate.get(m[1]) ?? { date: m[1], title: m[2], folders: [], files: [], texts: {} }
  g.folders.push({ name: p.folder, id: p.folderId })
  for (const f of p.files) if (!g.files.some(x => x.id === f.id)) g.files.push(f)
  for (const [k, v] of Object.entries(p.texts)) if (!g.texts[k] || v.length > g.texts[k].length) g.texts[k] = v
  byDate.set(m[1], g)
}
const rows = []
for (const g of [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date))) {
  const copy = g.texts['00_Event_Copy_and_Social_Media_Pack']
  const desc = g.texts['02 - Description']
  const src = copy ? 'Drive doc "00_Event_Copy_and_Social_Media_Pack"' : 'Drive doc "02 - Description"'
  const whole = unesc(copy ?? desc ?? '')
  const dt = whole.match(/(?:Date & Time\**[:|]*\s*\**\|?\s*|Date & Time:\*\*\s*)([A-Z][a-z]+day, [A-Z][a-z]+ \d{1,2}, \d{4})\s*[|•]\s*(\d{1,2}:\d\d [AP]M)\s*[–-]\s*(\d{1,2}:\d\d [AP]M)/) ??
    whole.match(/([A-Z][a-z]+day, [A-Z][a-z]+ \d{1,2}, \d{4})\s*[|•]\s*(\d{1,2}:\d\d [AP]M)\s*[–-]\s*(\d{1,2}:\d\d [AP]M)/)
  let body = ''
  if (copy) body = clean(section(copy, /^#+ \*\*2\\?\. Facebook Event Description/m, /^# \*\*3\\?\./m))
  else if (desc) body = clean(desc.replace(/^[\s\S]*?(?=^#+ \*\*(?:02 \\?- Description|About This Event|Description|Event Description|Overview))/m, '').replace(/^#+ \*\*(?:02 \\?- )?(Description|Event Description|About This Event)\*\*\s*$/m, ''))
  body = body.replace(/^#+ \*\*0?\d? ?\\?-? ?Schedule Outline\*\*[\s\S]*$/m, m => m)   // keep the schedule table if the host wrote one
  body = body.replace(/^\*\*About the Gathering:\*\*\n/m, '')
  const paras = body.split('\n\n').map(s => s.trim()).filter(s => s && !/^[#|*\-]/.test(s))
  const para = paras.find(s => s.length > 70) ?? paras[0]
  const _unused = body.split('\n\n').map(s => s.trim()).find(s => s.length > 70 && !/^[#|*\-]/.test(s) && !/^Description:|^About the Gathering/i.test(s))
  const sched = []
  for (const l of unesc(desc ?? '').split('\n')) {
    const m = l.match(/^\|\s*(\d{1,2}:\d\d [AP]M\s*[–-]\s*\d{1,2}:\d\d [AP]M)\s*\|\s*([^|]+)\|\s*([^|]*)\|/)
    if (m) sched.push({ time: m[1].trim(), what: m[2].trim(), where: m[3].trim() })
  }
  const images = g.files.filter(f => /image\//.test(f.mime)).map(f => ({ name: f.name, driveFileId: f.id }))
  const hasRsvp = /https?:\/\/(?!www\.instagram)/.test(unesc(desc ?? '') + unesc(copy ?? ''))
  rows.push({
    date: g.date, title: g.title, source: src, folders: g.folders, driveFolderName: g.folders[0].name,
    time: dt ? { day: dt[1], start: dt[2], end: dt[3] } : null,
    place: /101 Main St/.test(whole) ? 'The Old Church with the Purple Door, 101 Main St, Horton, MI' : null,
    blurb: (para ?? '').replace(/^Description:\s*/i, '').replace(/\*\*/g, '').slice(0, 420), body: body.replace(/^Description:\s*/m, '').trim(), schedule: sched,
    images, rsvpLink: hasRsvp ? 'see doc' : null, rsvpNote: 'The pack has a placeholder where the ticket / RSVP link goes; none has been set.',
  })
}
fs.writeFileSync(path.join(root, 'data/community/events/packs.json'), JSON.stringify(rows, null, 1))
for (const r of rows) console.log(r.date, '|', r.title.slice(0, 40), '|', JSON.stringify(r.time), '| body', r.body.length, '| blurb', r.blurb.length, '| sched', r.schedule.length, '| imgs', r.images.length)

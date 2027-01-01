// Build data/community/library/library.json: the eZine "Published Issues" catalog (titles and themes only)
// plus the Path Journal template. Input: data/community/drive/raw/published-issues.json, raw/path-journal.csv
// Issue contents (PDFs) are a paid product and stay in Drive: no text is copied, and no link is shown unless
// an entry has shared:true (none do; set it only after the owner makes that file link-shareable).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const raw = f => fs.readFileSync(path.join(root, 'data/community/drive/raw', f), 'utf8')
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const issues = JSON.parse(raw('published-issues.json')).map(x => {
  const m = x.name.match(/^(\d{1,2})?\s*([A-Za-z]+)\s*(\d{4})?\s*-?\s*The Alchemy of (.+)$/i)
  if (!m) return null
  const mon = MONTHS.findIndex(k => m[2].toLowerCase().startsWith(k)) + 1
  const theme = m[4].replace(/\s+/g, ' ').trim()
  // The second monthly series (folders 01 to 12) carries no year in its names, so none is shown.
  const year = m[3] ? Number(m[3]) : null
  return { year, series: year ? String(year) : 'second', month: mon, theme: 'The Alchemy of ' + theme, driveName: x.name, shared: false }
}).filter(Boolean)
issues.push(
  { year: 2025, series: 'bimonthly', month: 10, theme: 'The Alchemy of the Crossroads: Samhain Edition', driveName: 'Samhain Edition 2025 Purple Door Zine', shared: false },
  { year: 2026, series: 'bimonthly', month: 1, theme: 'Alchemy of Spark and Slumber', period: 'Jan/Feb 2026', topics: ["St. Brigid's Fire", 'The Awakening of Inner Wisdom', 'Sweeping Away Stagnant Energies'], driveName: 'JanFeb 2026 Alchemy of Spark and Slumber Purple Door Zine', shared: false },
  { year: 2026, series: 'bimonthly', month: 5, theme: 'Alchemy of Flame and Flourish', period: 'May/June 2026', driveName: 'MayJune 2026 Alchemy of Flame and Flourish Purple Door Zine', shared: false },
)
const ORDER = { bimonthly: 0, second: 1, '2023': 2 }
issues.sort((a, b) => ORDER[a.series] - ORDER[b.series] || b.month - a.month)
const pj = raw('path-journal.csv').split('\n').map(l => l.trim()).filter(Boolean)
const intro = pj[1].replace(/^"|"$/g, '')
const columns = pj[pj.length - 1].split(',').map(s => s.trim())
fs.mkdirSync(path.join(root, 'data/community/library'), { recursive: true })
fs.writeFileSync(path.join(root, 'data/community/library/library.json'), JSON.stringify({ source: 'Drive folder "Published Issues" (eZine); Data Base tab "Path journal"', issues, pathJournal: { intro, columns } }, null, 1))
console.log(issues.length + ' issues; path journal columns: ' + columns.join(' | '))

// eZine catalog (titles and themes only) and the Path Journal template. Built by scripts/build-library.mjs.
import libJson from '@/data/community/library/library.json'

export type Issue = { year: number | null; series: 'bimonthly' | 'second' | '2023'; month: number; theme: string; period?: string; topics?: string[]; driveName: string; shared: boolean }
const data = libJson as unknown as { source: string; issues: Issue[]; pathJournal: { intro: string; columns: string[] } }
export const ISSUES = data.issues
export const PATH_JOURNAL = data.pathJournal
export const LIBRARY_SOURCE = data.source
export const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const SERIES: { id: Issue['series']; label: string; note: string }[] = [
  { id: 'bimonthly', label: 'Six issues a year (2025 on)', note: 'The current eZine.' },
  { id: 'second', label: 'Second monthly series', note: 'Folders numbered 01 January to 12 December; the folder names carry no year.' },
  { id: '2023', label: 'First monthly series (2023)', note: 'February to December 2023.' },
]
export const issueLabel = (i: Issue) => i.period ?? (MONTH_NAMES[i.month - 1] + (i.year ? ' ' + i.year : ''))
export const issueHref = (i: Issue) => i.series + '-' + i.month

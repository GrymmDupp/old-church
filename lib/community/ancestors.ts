// Free Ancestor Core (ancestor-gedcom-addon-spec.md §2) — pure reference helpers.
// Strictly community-side only. No billing, no GEDCOM upload (Stage 5), no wedding references.
import { PD_ENTRIES } from './purple-door'

export type AncestorResourceKind = 'maps' | 'newspapers' | 'census' | 'local_history' | 'cemeteries'

export type AncestorArchiveResource = {
  id: string
  kind: AncestorResourceKind
  scope: 'national' | 'michigan_great_lakes'
  title: string
  url: string
  eraNote: string
  description: string
}

export const ANCESTOR_RESOURCE_KIND_LABEL: Record<AncestorResourceKind, string> = {
  maps: 'Maps & Sanborn Fire Insurance',
  newspapers: 'Historic Newspapers',
  census: 'Census & Vital Records',
  local_history: 'County & Local Historical Societies',
  cemeteries: 'Cemetery Stewardship & Records',
}

export const ANCESTOR_ARCHIVE_RESOURCES: AncestorArchiveResource[] = [
  {
    id: 'loc-sanborn',
    kind: 'maps',
    scope: 'national',
    title: 'Library of Congress — Sanborn Fire Insurance Maps',
    url: 'https://www.loc.gov/collections/sanborn-maps/',
    eraNote: '1867–1970s',
    description: 'Block-by-block historic town maps showing street names, businesses, churches, rail lines, and building materials.',
  },
  {
    id: 'loc-maps',
    kind: 'maps',
    scope: 'national',
    title: 'Library of Congress — Geography & Map Reading Room',
    url: 'https://www.loc.gov/rr/geogmap/',
    eraNote: '1700s–present',
    description: 'County atlases, panoramic town views, plat maps, and historical boundary references.',
  },
  {
    id: 'loc-chronicling',
    kind: 'newspapers',
    scope: 'national',
    title: 'Chronicling America (Library of Congress)',
    url: 'https://chroniclingamerica.loc.gov/',
    eraNote: '1756–1963',
    description: 'Free searchable digitized US newspapers — search by town, county, decade, storm, mill, or neighborhood.',
  },
  {
    id: 'nara-census',
    kind: 'census',
    scope: 'national',
    title: 'National Archives (NARA) — Census Research',
    url: 'https://www.archives.gov/research/census',
    eraNote: '1790–1950',
    description: 'Free guides to reading US federal census schedules, occupations, neighbors, and enumeration districts.',
  },
  {
    id: 'mi-seekmichigan',
    kind: 'local_history',
    scope: 'michigan_great_lakes',
    title: 'Archives of Michigan & Michiganology',
    url: 'https://michiganology.org/',
    eraNote: '1800s–1950s',
    description: 'Free Michigan death certificates, county records, Civil War service indexes, and Great Lakes local history.',
  },
  {
    id: 'mi-newspapers',
    kind: 'newspapers',
    scope: 'michigan_great_lakes',
    title: 'Central Michigan University — Digital Michigan Newspapers',
    url: 'https://digmichnews.cmich.edu/',
    eraNote: '1830s–2000s',
    description: 'Free searchable county newspapers across Jackson, Hillsdale, Lenawee, Washtenaw, and rural Michigan towns.',
  },
  {
    id: 'jackson-mi-hist',
    kind: 'local_history',
    scope: 'michigan_great_lakes',
    title: 'Jackson County Michigan Historical & Library Collections',
    url: 'https://myjdl.com/local-history/',
    eraNote: '1830s–present',
    description: 'Local histories, city directories, Horton & Hanover township context, and county atlases.',
  },
  {
    id: 'findagrave-etiquette',
    kind: 'cemeteries',
    scope: 'national',
    title: 'USGenWeb & Respectful Historic Cemetery Research',
    url: 'https://www.usgenweb.org/',
    eraNote: '1700s–present',
    description: 'Volunteer-transcribed county cemetery lists and township histories; always pair with respectful in-person visiting.',
  },
]

export type PlaceResearchPrompt = {
  id: string
  category: 'county_records' | 'cemeteries' | 'newspapers' | 'local_land' | 'oral_history'
  categoryLabel: string
  title: string
  prompt: string
  bosTemplate: string
  codexId: string
}

export const PLACE_RESEARCH_PROMPTS: PlaceResearchPrompt[] = [
  {
    id: 'county-boundaries',
    category: 'county_records',
    categoryLabel: 'County Records',
    title: 'Trace the County as It Existed Then',
    prompt: 'Check what county and township governed the town during your ancestor’s decade. Look up the county seat, courthouse fires, plat books, and local occupations.',
    bosTemplate: 'Place Portrait — County Records\nTown / County / State:\nDecade / Era:\nHistorical County Name (if boundaries changed):\nMain industries & everyday occupations:\nSources checked (plat maps, census, county history):\nOpen questions:',
    codexId: 'ancestor--county-histories-and-local-historical-societies',
  },
  {
    id: 'newspaper-week',
    category: 'newspapers',
    categoryLabel: 'Historic Newspapers',
    title: 'Read One Week of the Local Newspaper',
    prompt: 'Open Chronicling America or a state newspaper archive for the town and decade. Read local briefs, weather, market prices, church suppers, and train schedules — not just obituaries.',
    bosTemplate: 'Place Portrait — Newspaper Snapshot\nNewspaper Title & Date:\nTown / County:\nWhat people were talking about that week:\nEveryday details (prices, weather, harvests, gatherings):\nLink or citation:',
    codexId: 'ancestor--local-newspapers-and-chronicling-america-research',
  },
  {
    id: 'cemetery-visit',
    category: 'cemeteries',
    categoryLabel: 'Cemetery Stewardship',
    title: 'Respectful Cemetery & Headstone Observation',
    prompt: 'Note stone symbols (willow, lamb, clasped hands, fern), surrounding neighbors, and the landscape. Never rub fragile stones; photograph gently and leave the grounds cleaner than you found them.',
    bosTemplate: 'Place Portrait — Cemetery Visit\nCemetery Name & Location:\nDate Visited:\nSymbols & inscriptions observed (no rubbings):\nLandscape & surrounding community notes:\nRespectful offering or reflection:',
    codexId: 'ancestor--cemetery-and-headstone-symbolism',
  },
  {
    id: 'land-and-maps',
    category: 'local_land',
    categoryLabel: 'Local Land History',
    title: 'Walk the Streets on a Sanborn or Plat Map',
    prompt: 'Locate the street, crossroads, creek, or farmstead on a historical map. Who lived next door? How far was the nearest mill, schoolhouse, or rail depot?',
    bosTemplate: 'Place Portrait — Land & Maps\nPlace & Decade:\nMap Collection Used (Sanborn / Plat / Atlas):\nLandmarks, waterways, & neighbors noted:\nHow the landscape has changed today:\nReflections on the land:',
    codexId: 'ancestor--historical-maps-and-sanborn-fire-insurance-maps',
  },
  {
    id: 'oral-history',
    category: 'oral_history',
    categoryLabel: 'Oral History',
    title: 'Record a Living Elder’s Everyday Memories',
    prompt: 'With clear consent, ask about kitchen smells, winter chores, school walks, neighborhood nicknames, and favorite songs — the sensory history official records miss.',
    bosTemplate: 'Oral-History Interview Note\nPerson & Relationship (consent confirmed):\nDate:\nPlaces & decades remembered:\nStories, recipes, & everyday details:\nFollow-up questions:',
    codexId: 'ancestor--interviewing-living-elders-and-oral-history-prompts',
  },
]

export const REMEMBRANCE_KINDS = [
  { value: 'beloved_dead', label: 'Beloved Dead' },
  { value: 'birthday', label: 'Ancestor Birthday' },
  { value: 'anniversary', label: 'Passing Anniversary' },
  { value: 'samhain', label: 'Samhain Remembrance' },
  { value: 'supernatural_saturday', label: 'Supernatural Saturday' },
  { value: 'altar_refresh', label: 'Altar Refresh Reminder' },
  { value: 'place_milestone', label: 'Place / Family Milestone' },
] as const

export type RemembranceKind = (typeof REMEMBRANCE_KINDS)[number]['value']

export type AncestorRemembrance = {
  id: string
  honoredName: string
  relationship: string | null
  kind: RemembranceKind
  remembranceDate: string | null
  annualRecurrence: boolean
  placeNote: string | null
  eraNote: string | null
  offeringNote: string | null
  storyNote: string | null
  createdAt: string
}

export function getAncestorCodexGroups() {
  const entries = PD_ENTRIES.filter(e => e.id.startsWith('ancestor--') || e.sourceTab === 'Ancestor Guild Expansion')
  const historicalContext = entries.filter(e => (e.subtype || '').toLowerCase().includes('historical'))
  const ancestralPractice = entries.filter(e => !(e.subtype || '').toLowerCase().includes('historical'))
  return { total: entries.length, historicalContext, ancestralPractice }
}

function escapeIcs(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
}

export function buildRemembrancesIcs(items: AncestorRemembrance[]): string {
  const nowStamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z')
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//The Old Church With The Purple Door//Ancestor Core//EN',
    'CALSCALE:GREGORIAN',
    'X-WR-CALNAME:Private Ancestor Remembrances',
  ]
  for (const item of items) {
    if (!item.remembranceDate) continue
    const ymd = item.remembranceDate.replace(/-/g, '')
    if (!/^\d{8}$/.test(ymd)) continue
    const summary = item.relationship ? item.honoredName + ' (' + item.relationship + ')' : item.honoredName
    const descParts = [
      item.placeNote ? 'Place: ' + item.placeNote : '',
      item.eraNote ? 'Era: ' + item.eraNote : '',
      item.offeringNote ? 'Offering: ' + item.offeringNote : '',
      item.storyNote ? item.storyNote : '',
    ].filter(Boolean)
    lines.push('BEGIN:VEVENT')
    lines.push('UID:' + item.id + '@purple-door-ancestors')
    lines.push('DTSTAMP:' + nowStamp)
    lines.push('DTSTART;VALUE=DATE:' + ymd)
    if (item.annualRecurrence) lines.push('RRULE:FREQ=YEARLY')
    lines.push('SUMMARY:' + escapeIcs('Remembrance: ' + summary))
    if (descParts.length) lines.push('DESCRIPTION:' + escapeIcs(descParts.join('\n')))
    lines.push('END:VEVENT')
  }
  lines.push('END:VCALENDAR', '')
  return lines.join('\r\n')
}

// Personal Foraging Log helpers + 70 Toxic Look-Alike Codex reference.
// STRICT SAFETY RULE: No automated camera/photo plant identification is ever offered.
import { PD_ENTRIES, TOXIC_BADGE, type PdEntry } from './purple-door'
import { resource } from './resources'

export type ForagingKind = 'observed' | 'harvested'
export type ForagingHabitat = 'woodland' | 'meadow' | 'wetland' | 'waterside' | 'urban' | 'garden' | 'roadside' | 'coastal' | 'other'
export type ForagingSeason = 'spring' | 'summer' | 'autumn' | 'winter'
export type ForagingConfidence = 'certain' | 'likely' | 'unsure'

export const FORAGING_SAFETY_BANNER =
  'Never consume anything you are not 100% certain of. Identification is your responsibility — when in doubt, leave it untouched. This app never uses automated camera plant identification.'

export const HABITAT_OPTIONS: { value: ForagingHabitat; label: string }[] = [
  { value: 'woodland', label: 'Woodland' },
  { value: 'meadow', label: 'Meadow / Field' },
  { value: 'wetland', label: 'Wetland / Marsh' },
  { value: 'waterside', label: 'Waterside / Creek' },
  { value: 'garden', label: 'Garden / Yard' },
  { value: 'urban', label: 'Urban / Park' },
  { value: 'roadside', label: 'Roadside (observe only)' },
  { value: 'coastal', label: 'Coastal / Lakeshore' },
  { value: 'other', label: 'Other' },
]

export const SEASON_OPTIONS: { value: ForagingSeason; label: string }[] = [
  { value: 'spring', label: 'Spring' },
  { value: 'summer', label: 'Summer' },
  { value: 'autumn', label: 'Autumn' },
  { value: 'winter', label: 'Winter' },
]

export const CONFIDENCE_OPTIONS: { value: ForagingConfidence; label: string }[] = [
  { value: 'certain', label: '100% Certain (verified multiple traits)' },
  { value: 'likely', label: 'Likely (observe only — still studying)' },
  { value: 'unsure', label: 'Unsure (unidentified — do not consume)' },
]

export const VERIFICATION_CHECKLIST: { id: string; label: string }[] = [
  { id: 'field_guides', label: 'Cross-checked with 2+ trusted regional field guides' },
  { id: 'toxic_lookalikes', label: 'Checked known toxic look-alikes for this region & season' },
  { id: 'habitat_match', label: 'Confirmed habitat, soil, and seasonal timing match' },
  { id: 'clean_site', label: 'Site is free from runoff, road spray, and pesticides' },
  { id: 'ethical_patch', label: 'Observed only, or harvested ethically from an abundant patch' },
]

export interface ForageCodexOption {
  id: string
  name: string
  type: string
  toxic: boolean
  warning: string | null
  summary: string
  aliases: string[]
  href: string
}

const resourceCategory = (id: string) => resource(id)?.category

const VALID_PREFIXES = ['plant--', 'forager--', 'eco--', 'animal--']

function codexHrefFor(e: PdEntry): string {
  if (e.standalone && e.category) return '/community/resources/' + e.category + '/' + e.id
  if (e.resourceIds.length) {
    const rid = e.resourceIds[0]
    // Baneful plants live on the Baneful shelf, so use the resource's own category.
    if (e.id.startsWith('plant--')) return '/community/resources/' + (resourceCategory(rid) ?? 'plants') + '/' + rid
    return '/community/resources/' + (e.category ?? 'plants') + '/' + rid
  }
  return '/community/search?q=' + encodeURIComponent(e.name)
}

let _options: ForageCodexOption[] | null = null
let _toxic: ForageCodexOption[] | null = null
let _byId: Map<string, ForageCodexOption> | null = null

function ensureForageIndex() {
  if (_options && _toxic && _byId) return
  const opts: ForageCodexOption[] = []
  const tox: ForageCodexOption[] = []
  const map = new Map<string, ForageCodexOption>()
  for (const e of PD_ENTRIES) {
    if (!VALID_PREFIXES.some(p => e.id.startsWith(p))) continue
    const item: ForageCodexOption = {
      id: e.id,
      name: e.name,
      type: e.type,
      toxic: Boolean(e.toxic),
      warning: e.warning ?? (e.toxic ? TOXIC_BADGE : null),
      summary: e.summary,
      aliases: e.aliases ?? [],
      href: codexHrefFor(e),
    }
    opts.push(item)
    map.set(item.id, item)
    if (item.toxic) tox.push(item)
  }
  opts.sort((a, b) => a.name.localeCompare(b.name))
  tox.sort((a, b) => a.name.localeCompare(b.name))
  _options = opts
  _toxic = tox
  _byId = map
}

export function getForageCodexOptions(): ForageCodexOption[] {
  ensureForageIndex()
  return _options!
}

export function getToxicCodexPlants(): ForageCodexOption[] {
  ensureForageIndex()
  return _toxic!
}

export function getForageCodexEntry(id: string | null | undefined): ForageCodexOption | null {
  if (!id) return null
  ensureForageIndex()
  return _byId!.get(id) ?? null
}

export function seasonFromDate(dateIso: string, hemisphere: 'north' | 'south' = 'north'): ForagingSeason {
  const m = Number(dateIso.slice(5, 7)) || (new Date().getMonth() + 1)
  let s: ForagingSeason
  if (m >= 3 && m <= 5) s = 'spring'
  else if (m >= 6 && m <= 8) s = 'summer'
  else if (m >= 9 && m <= 11) s = 'autumn'
  else s = 'winter'
  if (hemisphere === 'south') {
    const flip: Record<ForagingSeason, ForagingSeason> = {
      spring: 'autumn',
      summer: 'winter',
      autumn: 'spring',
      winter: 'summer',
    }
    return flip[s]
  }
  return s
}

export interface ForagingLogEntry {
  id: string
  observedOn: string
  kind: ForagingKind
  codexEntryId: string | null
  unidentifiedName: string | null
  photoUploadId: string | null
  habitat: ForagingHabitat | null
  locationNote: string | null
  usdaZone: string | null
  season: ForagingSeason | null
  weatherNote: string | null
  confidence: ForagingConfidence | null
  verifiedChecks: string[]
  notes: string | null
  tags: string[]
  journalEntryId: string | null
  createdAt: string
  /** Private per-user foraging photos (short-lived signed URLs, owner only). Empty before migration. */
  photos: ForagingPhoto[]
}

export interface ForagingPhoto {
  path: string
  url: string
}

export const MAX_FORAGING_PHOTOS = 6
export const MAX_FORAGING_PHOTO_BYTES = 10 * 1024 * 1024
export const FORAGING_PHOTO_ACCEPT = 'image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif'
export const FORAGING_PHOTO_PRIVACY_NOTE = 'Private to your foraging log only'

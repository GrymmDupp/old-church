// Types for The Purple Door 2027 Daily Majickal Planner (planner_2027)
// Shared by server data layer, API routes, and client components.

export const PLANNER_2027_ADDON_KEY = 'planner_2027' as const
export const PLANNER_2027_YEAR = 2027 as const
export const PLANNER_2027_START_DATE = '2027-01-01' as const
export const PLANNER_2027_END_DATE = '2028-01-01' as const // Day 366 (reopen Letter to Self)

export type AddonStatus = 'active' | 'revoked' | 'gifted'

export interface PlannerEntitlement {
  addonKey: string
  unlocked: boolean
  status: AddonStatus | null
  source: string | null
  grantedAt: string | null
  notes: string | null
}

export interface ChecklistItem {
  id: string
  text: string
  done?: boolean
  date?: string
  note?: string
}

export interface PlannerLetter {
  plannerYear: number
  title: string
  body: string
  sealedAt: string | null
  unlockDate: string
  reflectionBody: string
  reopenedAt: string | null
  updatedAt: string | null
}

export interface PlannerMonthRecord {
  plannerYear: number
  month: number // 1..12
  appointments: ChecklistItem[]
  goals: ChecklistItem[]
  importantDates: ChecklistItem[]
  notes: string
  updatedAt: string | null
}

export interface PlannerDailyEntry {
  entryDate: string // YYYY-MM-DD in 2027-01-01..2028-01-01
  checkIn: string
  notes: string
  soulCareNote: string
  tarotCard: string
  tarotReflection: string
  wortOfWeekNote: string
  deepDiveNote: string
  reminders: ChecklistItem[]
  wishlist: ChecklistItem[]
  mood: string
  updatedAt: string | null
}

// ---------------------------------------------------------------------------
// Structured Canva 2027 export drop-in schema (lib/planner-2027/data.ts)
// When Purple Door Database Keeper delivers the finalized 2027 Canva JSON and
// extracted /planner-2027/* artwork, drop them into this exact shape.
// ---------------------------------------------------------------------------

export interface PlannerMoonEvent {
  date: string // YYYY-MM-DD (America/Detroit)
  phase: 'new' | 'full' | 'eclipse_solar' | 'eclipse_lunar'
  name: string
  timeLabel: string // e.g. "7:17 a.m. EST"
  zodiac?: string
  note?: string
  isSupermoon?: boolean
}

export interface PlannerSabbatEvent {
  date: string // YYYY-MM-DD
  name: string
  altName?: string
  theme: string
  ritualPrompt: string
  imagePath?: string
}

export interface PlannerAstroNote {
  date: string // YYYY-MM-DD (start or exact date)
  endDate?: string // YYYY-MM-DD
  kind: 'retrograde' | 'direct' | 'equinox' | 'solstice' | 'eclipse' | 'meteor' | 'astronomical'
  title: string
  note: string
}

export interface PlannerMonthMeta {
  month: number // 1..12
  name: string
  shortName: string
  mantra: string
  birthFlower: string
  birthFlowerMeaning: string
  birthFlowerImage?: string
  birthStone: string
  birthStoneMeaning: string
  birthStoneImage?: string
  zodiacNotes: string
  fullMoonName: string
  themeNote: string
  artworkPath?: string
}

export interface PlannerWortOfWeek {
  weekNumber: number // 1..53
  startDate: string // YYYY-MM-DD (Sunday or Jan 1 for W1)
  endDate: string // YYYY-MM-DD
  wort: string
  latinName?: string
  correspondence: string
  prompt: string
  imagePath?: string
}

export interface WeekdayCorrespondence {
  weekday: number // 0=Sunday .. 6=Saturday
  dayName: string
  themeTitle: string
  planet: string
  planetSymbol: string
  element: string
  colors: string[]
  metals: string[]
  herbs: string[]
  stones: string[]
  intentions: string[]
  promptLabel: string
  promptHint: string
  imagePath?: string
}

export interface MoonPhaseGuideItem {
  key: 'new' | 'waxing_crescent' | 'first_quarter' | 'waxing_gibbous' | 'full' | 'waning_gibbous' | 'last_quarter' | 'waning_crescent'
  name: string
  glyph: string
  imagePath: string // drop-in slot under /public/planner-2027/
  energy: string
  bestFor: string[]
  altarNote: string
}

export interface BirthFlowerRef {
  month: number
  monthName: string
  primary: string
  secondary?: string
  meaning: string
  folkloreNote: string
  imagePath?: string
}

export interface BirthStoneRef {
  month: number
  monthName: string
  primary: string
  secondary?: string
  meaning: string
  correspondenceNote: string
  imagePath?: string
}

export interface Planner2027AssetManifest {
  cover?: string
  waxSeal?: string
  nyxMotif?: string
  divider?: string
  wolfFullMoon?: string
  moonCycleStrip?: string
  wordmark?: string
  logo?: string
  pentacle?: string
  crescentMoonFace?: string
  spiderWebDrape?: string
  yaagImage?: string
  yaagDownload?: string
  borders?: {
    pageVines?: string
    left?: string
    right?: string
    lowerLeft?: string
    bottom?: string
    cornerTopLeft?: string
    cornerBottomLeft?: string
    cornerBottomRight?: string
    cornerTopLeftIvory?: string
    cornerBottomLeftIvory?: string
    cornerBottomRightIvory?: string
    filigreeSide?: string
  }
  moonPhases: Record<MoonPhaseGuideItem['key'], string>
  planetarySymbols?: Record<string, string>
}

export interface Planner2027DataBundle {
  year: number
  sourceVersion: string // e.g. "scaffold-2027-usno-v1" or "canva-export-2027-DAF1tY4Mh-I"
  months: PlannerMonthMeta[]
  moons: PlannerMoonEvent[]
  sabbats: PlannerSabbatEvent[]
  astroNotes: PlannerAstroNote[]
  wortsOfWeek: PlannerWortOfWeek[]
  dailyMajick: WeekdayCorrespondence[]
  moonGuide: MoonPhaseGuideItem[]
  birthFlowers: BirthFlowerRef[]
  birthStones: BirthStoneRef[]
  assets: Planner2027AssetManifest
}

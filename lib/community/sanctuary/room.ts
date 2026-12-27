// Walkable illustrated Sanctuary: stations, per-style hotspots, Wheel seasons, shelf privacy.
// Pure helpers (no React) so they can be unit-tested. Community side only.

import type { SabbatKey } from './archetypes'

export type Hemisphere = 'north' | 'south'
export type Season = 'winter' | 'spring' | 'summer' | 'autumn'

/** Stations a member can walk to. 'desk' is the legacy Writing Desk viewpoint (saved by earlier versions). */
export type RoomStation = 'overview' | 'shelf' | 'window' | 'altar' | 'desk' | 'hearth' | 'listening'

/** Order of the pill bar and the < > arrows. */
export const STATION_ORDER: RoomStation[] = ['overview', 'shelf', 'window', 'altar', 'hearth', 'listening']

export const STATION_PILL: Record<RoomStation, string> = {
  overview: 'Room',
  shelf: 'Bookshelves',
  window: 'Window',
  altar: 'Altar',
  desk: 'Writing Desk',
  hearth: 'Hearth',
  listening: 'Listening',
}

export const STATION_TITLE: Record<RoomStation, string> = {
  overview: 'The Sanctuary',
  shelf: 'The Bookshelves',
  window: 'The Window',
  altar: 'The Altar',
  desk: 'The Writing Desk',
  hearth: 'The Hearth',
  listening: 'The Listening Corner',
}

export const STATION_WHISPER: Record<RoomStation, string> = {
  overview: 'Tap a place in the room to walk to it.',
  shelf: 'Your Book of Shadows and pinned Compendium entries rest here.',
  window: 'The season and tonight’s moon, just outside the glass.',
  altar: 'Lay out a working, craft an intention, or open your projects.',
  desk: 'Your Book of Shadows, practice tools, and research storage.',
  hearth: 'Sit by the hearth and let the room play.',
  listening: 'The singing bowl and the gramophone wait for your touch.',
}

export type HotspotTarget = 'shelf' | 'window' | 'altar' | 'hearth' | 'listening'

export interface Hotspot {
  to: HotspotTarget
  /** Centre, percent of the 9:16 plate. */
  x: number
  y: number
  label: string
  /** True when the station is not actually painted in this room and the spot is a labelled stand-in. */
  standIn?: boolean
}

export type RoomStyleId = 'purple_door_house' | 'nature_witch' | 'kitchen_witch'

/**
 * Per-style hotspot positions, set by looking at each overview painting.
 * - Old Church: bookshelves left, altar desk centre, gothic window right. No hearth or listening corner.
 * - Green Witch: apothecary shelves upper left, worktable centre, arched window right. No hearth or listening corner.
 * - Hearth & Kitchen: mullioned window upper left, stone fireplace right, farmhouse table centre. No bookshelves or listening corner.
 */
export const ROOM_HOTSPOTS: Record<RoomStyleId, Hotspot[]> = {
  purple_door_house: [
    { to: 'shelf', x: 22, y: 33, label: 'Walk to the Bookshelves' },
    { to: 'window', x: 79, y: 25, label: 'Walk to the Window' },
    { to: 'altar', x: 50, y: 52, label: 'Walk to the Altar' },
    { to: 'hearth', x: 24, y: 76, label: 'Walk to the Hearth', standIn: true },
    { to: 'listening', x: 76, y: 76, label: 'Walk to the Listening Corner', standIn: true },
  ],
  nature_witch: [
    { to: 'shelf', x: 25, y: 36, label: 'Walk to the Bookshelves' },
    { to: 'window', x: 77, y: 40, label: 'Walk to the Window' },
    { to: 'altar', x: 42, y: 58, label: 'Walk to the Altar' },
    { to: 'hearth', x: 22, y: 72, label: 'Walk to the Hearth', standIn: true },
    { to: 'listening', x: 78, y: 72, label: 'Walk to the Listening Corner', standIn: true },
  ],
  kitchen_witch: [
    { to: 'window', x: 20, y: 29, label: 'Walk to the Window' },
    { to: 'hearth', x: 68, y: 43, label: 'Walk to the Hearth' },
    { to: 'altar', x: 48, y: 64, label: 'Walk to the Altar' },
    { to: 'shelf', x: 20, y: 74, label: 'Walk to the Bookshelves', standIn: true },
    { to: 'listening', x: 80, y: 74, label: 'Walk to the Listening Corner', standIn: true },
  ],
}

export function hotspotsForStyle(style: string | null | undefined): Hotspot[] {
  if (style === 'nature_witch' || style === 'kitchen_witch') return ROOM_HOTSPOTS[style]
  return ROOM_HOTSPOTS.purple_door_house
}

export function isRoomStation(v: unknown): v is RoomStation {
  return typeof v === 'string' && (STATION_ORDER.includes(v as RoomStation) || v === 'desk')
}

/** Next/previous station for the arrows. Legacy 'desk' sits where the Altar is in the ring. */
export function stepStation(current: RoomStation, dir: 1 | -1): RoomStation {
  const cur = current === 'desk' ? 'altar' : current
  const idx = STATION_ORDER.indexOf(cur)
  const n = STATION_ORDER.length
  return STATION_ORDER[(idx + dir + n) % n]
}

/** Which pill is gold. The legacy desk highlights the Altar pill (the desk's tools live on the altar table). */
export function activePill(current: RoomStation): RoomStation {
  return current === 'desk' ? 'altar' : current
}

const SABBAT_SEASON: Record<SabbatKey, Season> = {
  yule: 'winter',
  imbolc: 'winter',
  ostara: 'spring',
  beltane: 'spring',
  litha: 'summer',
  lammas: 'summer',
  mabon: 'autumn',
  samhain: 'autumn',
}

const OPPOSITE: Record<Season, Season> = { winter: 'summer', summer: 'winter', spring: 'autumn', autumn: 'spring' }

/** Astronomical season in the Northern Hemisphere for a month/day. */
export function northSeason(month: number, day: number): Season {
  const md = month * 100 + day
  if (md >= 1221 || md < 320) return 'winter'
  if (md < 621) return 'spring'
  if (md < 922) return 'summer'
  return 'autumn'
}

export interface SeasonInput {
  /** YYYY-MM-DD in the member's time zone. */
  localDate: string
  hemisphere?: Hemisphere
  seasonalMode?: 'auto' | 'pinned' | 'off'
  seasonalPin?: SabbatKey | null
}

/**
 * Season shown through the Window.
 * Follows the Wheel (solstices and equinoxes) in the member's hemisphere.
 * A pinned sabbat shows that sabbat's own season (Yule is winter in both hemispheres).
 */
export function windowSeason(input: SeasonInput): Season {
  if (input.seasonalMode === 'pinned' && input.seasonalPin && SABBAT_SEASON[input.seasonalPin]) {
    return SABBAT_SEASON[input.seasonalPin]
  }
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input.localDate || '')
  const now = new Date()
  const month = m ? Number(m[2]) : now.getMonth() + 1
  const day = m ? Number(m[3]) : now.getDate()
  const north = northSeason(month, day)
  return input.hemisphere === 'south' ? OPPOSITE[north] : north
}

export const SEASON_LABEL: Record<Season, string> = {
  winter: 'Winter',
  spring: 'Spring',
  summer: 'Summer',
  autumn: 'Autumn',
}

// ---------- Bookshelves ----------

export interface ShelfItem {
  id: string
  kind: 'bos' | 'compendium'
  title: string
  href: string
  /** Body shown in the reader for Book of Shadows entries. */
  body?: string
  pinned?: boolean
}

export interface LockLike {
  lockEnabled: boolean
  lockScope: 'book_of_shadows_and_sanctuary' | 'whole_community_app'
  lockAfterMinutes?: number
}

/**
 * Whether Book of Shadows titles may appear on the shelves.
 * Mirrors the app's lock: any enabled PIN/passphrase lock (account or this device) hides
 * Book of Shadows content until the session is unlocked. 'unknown' (before the client has
 * checked) hides titles too, so nothing flashes before the check.
 */
export function bosTitlesVisible(opts: {
  checked: boolean
  serverLock: LockLike | null
  deviceLockEnabled: boolean
  sessionUnlocked: boolean
}): boolean {
  if (!opts.checked) return false
  const lockOn = Boolean(opts.serverLock?.lockEnabled) || opts.deviceLockEnabled
  if (!lockOn) return true
  return opts.sessionUnlocked
}

/** Spine slots on the painted bookshelf: two rows of upright books, then the scroll cubbies. */
export const SPINE_SLOTS: { x: number; y: number; w: number; h: number; scroll?: boolean }[] = (() => {
  const slots: { x: number; y: number; w: number; h: number; scroll?: boolean }[] = []
  const rows = [
    { y: 19.5, h: 15 },
    { y: 38.5, h: 15 },
  ]
  for (const r of rows) {
    for (let i = 0; i < 7; i++) {
      slots.push({ x: 25.2 + i * 8.4, y: r.y, w: 7.4, h: r.h })
    }
  }
  return slots
})()

export function shortSpineTitle(title: string, max = 13): string {
  const t = (title || '').trim() || 'Untitled'
  if (t.length <= max) return t
  const cut = t.slice(0, max)
  const space = cut.lastIndexOf(' ')
  // Prefer ending on a whole word; fall back to a hard cut for one long word.
  const base = space >= 4 ? cut.slice(0, space) : cut
  return base.replace(/[\s&,:;\-]+$/, '') + '…'
}

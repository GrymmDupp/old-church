// Visual gathering guide for /community/events: artwork, categories, and full descriptions
// for the public Old Church gatherings. Artwork lives in public/events/ so the website can use it too.
import { CEVENTS, type CEvent } from './events'
import { festivalName } from './festival-names'

export type GatheringKind = 'soul-care' | 'bond-fyre' | 'wytch-craft' | 'wheel-of-the-year' | 'drum-sound' | 'classes' | 'community'

export const ART = {
  soulCare1227: '/events/soul-care-2026-12-27.jpg',
  bondFyre0108: '/events/bond-fyre-2027-01-08.jpg',
  wytchCraft0114: '/events/wytch-craft-2027-01-14.jpg',
  bondFyre0122: '/events/bond-fyre-2027-01-22.jpg',
  imbolc0131: '/events/imbolc-2027-01-31.jpg',
  drum0131: '/events/drum-sound-2027-01-31.jpg',
  soulCare: '/events/type-soul-care.jpg',
  wytchCraft: '/events/type-wytch-craft.jpg',
  bondFyre: '/events/type-bond-fyre.jpg',
  wheelOfTheYear: '/events/type-wheel-of-the-year.jpg',
  wheelOfTheWeek: '/events/type-wheel-of-the-week.jpg',
  drumCircle: '/events/type-drum-circle.jpg',
  imbolc: '/events/type-imbolc.jpg',
  ostara: '/events/type-ostara.jpg',
  litha: '/events/type-litha.jpg',
  samhain: '/events/type-samhain.jpg',
  yule: '/events/type-yule.jpg',
  classes: '/events/type-classes.jpg',
  chapelDoors: '/events/chapel-purple-doors.jpg',
  stainedGlass: '/events/chapel-stained-glass.jpg',
} as const

export const KIND_LABEL: Record<GatheringKind, string> = {
  'soul-care': 'Soul Care Sunday',
  'bond-fyre': 'Bond Fyre',
  'wytch-craft': 'WytchCraft Night',
  'wheel-of-the-year': 'Wheel of the Year',
  'drum-sound': 'Drum & Sound',
  classes: 'Classes & Workshops',
  community: 'Community Gathering',
}

export function kindOf(title: string): GatheringKind {
  const t = title.toLowerCase()
  if (/drum|sound/.test(t)) return 'drum-sound'
  if (/bond fyre|bond-fyre/.test(t)) return 'bond-fyre'
  if (/wytch ?craft|craft night/.test(t)) return 'wytch-craft'
  if (/wheel of the year|imbolc|ostara|beltane|litha|lughnasadh|lammas|mabon|samhain|yule|solstice|longest night/.test(t)) return 'wheel-of-the-year'
  if (/soul care|friends giving/.test(t)) return 'soul-care'
  if (/workshop|class|candlemaking/.test(t)) return 'classes'
  return 'community'
}

const TYPE_ART: Record<GatheringKind, string> = {
  'soul-care': ART.soulCare,
  'bond-fyre': ART.bondFyre,
  'wytch-craft': ART.wytchCraft,
  'wheel-of-the-year': ART.wheelOfTheYear,
  'drum-sound': ART.drumCircle,
  classes: ART.classes,
  community: ART.chapelDoors,
}

// Date-specific Facebook covers, used only on their own date.
const DATED_ART: Record<string, string> = {
  '2026-12-27|soul-care': ART.soulCare1227,
  '2027-01-08|bond-fyre': ART.bondFyre0108,
  '2027-01-14|wytch-craft': ART.wytchCraft0114,
  '2027-01-22|bond-fyre': ART.bondFyre0122,
  '2027-01-31|wheel-of-the-year': ART.imbolc0131,
  '2027-01-31|drum-sound': ART.drum0131,
}

export function artFor(e: { date: string; title: string }): { src: string; kind: GatheringKind } {
  const kind = kindOf(e.title)
  if (kind === 'wheel-of-the-year' && /imbolc/i.test(e.title) && !DATED_ART[e.date + '|' + kind]) return { src: ART.imbolc, kind }
  if (kind === 'wheel-of-the-year' && /ostara/i.test(e.title)) return { src: ART.ostara, kind }
  if (kind === 'wheel-of-the-year' && /litha/i.test(e.title)) return { src: ART.litha, kind }
  if (kind === 'wheel-of-the-year' && /samhain/i.test(e.title)) return { src: ART.samhain, kind }
  if (kind === 'wheel-of-the-year' && /yule|solstice|longest night/i.test(e.title)) return { src: ART.yule, kind }
  return { src: DATED_ART[e.date + '|' + kind] ?? TYPE_ART[kind], kind }
}

export type GatheringCopy = { description: string[]; notes?: string[] }

// Full descriptions drawn from the Old Church calendar and the Drive event media packs.
const COPY: Record<string, GatheringCopy> = {
  '2026-12-27|soul-care': {
    description: [
      'Gather with us as the calendar turns to close out 2026 in thoughtful, grounding company. This evening edition, Soul Care Sunday Supper, offers an intentional pause between the rush of the holidays and the arrival of the new year.',
      'Together we share a nourishing evening supper spread, with guided reflection to honor and integrate the lessons of the past twelve months, gentle seasonal divination to illuminate themes for the threshold ahead, and grounded goal mapping to anchor your intentions for 2027 into clear, sustainable steps.',
      'Step into a warm sanctuary designed for stillness, honest conversation, and empowered alignment as we welcome what lies ahead.',
    ],
    notes: [
      'Bring a journal or notebook and your favorite pen.',
      'A core supper spread is provided; bring a dish, pastry, or seasonal beverage to share if you feel called.',
      'Doors open at 4:45 PM; opening circle begins promptly at 5:00 PM.',
    ],
  },
  '2027-01-08|bond-fyre': {
    description: [
      'Gather with us at sunset to honor the Capricorn New Moon with a communal Bond Fyre. We circle the warmth of the fire to anchor practical magic, endurance, and steady intentions for the year ahead.',
      'Bond Fyres are open community fires: come as you are, bring a warm layer, and share the quiet of a winter evening with neighbors and friends. Outdoors weather permitting; moved indoors otherwise.',
    ],
  },
  '2027-01-14|wytch-craft': {
    description: [
      'Join us for our monthly Wytch Craft Night at The Old Church. Spend a cozy winter evening crafting, sharing seasonal folk traditions, and building alongside fellow makers in community.',
      'Drop-in rate is $20 per session. Bring your curiosity; settle in at the craft tables and leave with something handmade and a little more magic in your week.',
    ],
    notes: ['Drop-in: $20 per session.'],
  },
  '2027-01-22|bond-fyre': {
    description: [
      'Gather with us at sunset to honor the Full Wolf Moon with a communal Bond Fyre. Howl at the deep midwinter moon, share warmth, and celebrate the resilience of community around the fire.',
      'Outdoors weather permitting; moved indoors otherwise.',
    ],
  },
  '2027-01-31|wheel-of-the-year': {
    description: [
      'Doors open at noon and the gathering concludes when the embers of the ceremony fyre turn black. We gather for Brigid\'s blessings, candle consecration, kindling the sacred hearth flame and ceremony fyre, and celebrating the first subtle stirs of spring.',
      'Potluck theme: Imbolc Quickening Feast. Think dairy, artisan cheeses, seeded hearth breads, white winter soups, and herbal milk and honey. Bring a dish to share if you can.',
    ],
    notes: ['Doors open at noon.', 'Potluck: Imbolc Quickening Feast.'],
  },
  '2027-01-31|drum-sound': {
    description: [
      'Settle into a grounding evening of rhythm and resonance. Our monthly drumming and sound bath meditation is aligned with the Imbolc season, a gentle way to close the Imbolc gathering day and attune to the first stirrings of the returning light.',
      'Drums, percussion, and singing bowls carry you into rest. Come as you are; mats and seating are arranged for you.',
    ],
  },
  '2027-02-05|bond-fyre': {
    description: [
      'Gather with us at sunset to honor the Aquarius New Moon with a communal Bond Fyre. A midwinter fire for fresh vision, friendship, and the hopes we are ready to share with our community.',
      'Outdoors weather permitting; moved indoors otherwise.',
    ],
  },
  '2027-02-11|wytch-craft': {
    description: [
      'Our monthly Wytch Craft Night returns to The Old Church. Spend a cozy February evening crafting by candlelight, sharing seasonal folk traditions, and making alongside fellow makers in community.',
      'Drop-in rate is $20 per session.',
    ],
    notes: ['Drop-in: $20 per session.'],
  },
  '2027-02-20|bond-fyre': {
    description: [
      'Gather with us at sunset to honor the Full Snow Moon with a communal Bond Fyre. As winter begins to loosen its hold, we share warmth, stories, and good company around the fire.',
      'Outdoors weather permitting; moved indoors otherwise.',
    ],
  },
}

const KIND_COPY: Record<GatheringKind, string> = {
  'soul-care': 'A Soul Care Sunday potluck at The Old Church with the Purple Door: shared Brunch or Supper, reflection, and gentle practice in good company.',
  'bond-fyre': 'A communal Bond Fyre at sunset. Outdoors weather permitting; moved indoors otherwise.',
  'wytch-craft': 'Monthly Wytch Craft Night at The Old Church: a cozy evening of crafting and seasonal folk traditions. Drop-in rate $20 per session.',
  'wheel-of-the-year': 'A Wheel of the Year Ceremony Day at The Old Church with the Purple Door, with ritual, fellowship, and a shared feast.',
  'drum-sound': 'Drumming and sound bath meditation at The Old Church with the Purple Door.',
  classes: 'A class or workshop at The Old Church with the Purple Door.',
  community: 'A community gathering at The Old Church with the Purple Door.',
}

/** True when a hand-edited description exists for this gathering (so stored pack/body text is not repeated below it). */
export function hasCuratedCopy(e: CEvent): boolean {
  return !!COPY[e.date + '|' + kindOf(e.title)]
}

export function copyFor(e: CEvent): GatheringCopy {
  const kind = kindOf(e.title)
  const hit = COPY[e.date + '|' + kind]
  if (hit) return hit
  const body = e.pack?.body?.trim()
  if (body) return { description: body.split(/\n{2,}/).map(s => s.replace(/[#*]/g, '').trim()).filter(Boolean).slice(0, 4) }
  const s = (e.pack?.blurb || e.summary || '').trim()
  return { description: [s.length > 30 ? s : KIND_COPY[kind]] }
}

export type Series = {
  key: GatheringKind | 'wheel-of-the-week'
  filter?: GatheringKind
  title: string
  image: string
  rhythm: string
  description: string
  who: string
}

export const SERIES: Series[] = [
  {
    key: 'soul-care', filter: 'soul-care', title: 'Soul Care Sundays', image: ART.soulCare,
    rhythm: 'Sundays: Soul Care Sunday Brunch at noon or Soul Care Sunday Supper at 5:00 PM',
    description: 'Every Soul Care Sunday is a potluck. The noon gathering is Soul Care Sunday Brunch and the 5:00 PM gathering is Soul Care Sunday Supper, each built around soul care: guided reflection, seasonal themes, gentle divination, and honest conversation over a shared spread. Each Sunday carries its own theme, from moon magic to goal mapping.',
    who: 'For anyone craving rest, reflection, and kind company.',
  },
  {
    key: 'bond-fyre', filter: 'bond-fyre', title: 'Bond Fyres', image: ART.bondFyre,
    rhythm: 'Around the new and full moons, at sunset',
    description: 'Communal fires lit at sunset to honor each new and full moon. We gather around the flames for intentions, warmth, stories, and the simple bond of being together through the seasons. Outdoors weather permitting; moved indoors otherwise.',
    who: 'Open to the community. Dress warmly.',
  },
  {
    key: 'wytch-craft', filter: 'wytch-craft', title: 'WytchCraft Night', image: ART.wytchCraft,
    rhythm: 'Second Thursday, 6:00 to 9:00 PM',
    description: 'A monthly makers\' night of crafting, seasonal folk traditions, and building alongside fellow makers. Herbs, candles, twine, and good conversation fill the tables. Drop-in rate $20 per session.',
    who: 'For makers of every skill level.',
  },
  {
    key: 'wheel-of-the-year', filter: 'wheel-of-the-year', title: 'Wheel of the Year & Sabbats', image: ART.wheelOfTheYear,
    rhythm: 'Ceremony Days near the eight festivals',
    description: 'Imbolc, Ostara, Beltane, Litha, Lughnasadh (Lammas), Mabon, Samhain, and Yule. Our Ceremony Days run from Noon to 8:00 PM, with ritual, a full potluck feast, and an evening Ceremony Fyre with Drum & Sound, celebrating each turn of the seasonal wheel together.',
    who: 'For families, seekers, and longtime practitioners alike.',
  },
  {
    key: 'drum-sound', filter: 'drum-sound', title: 'Drum & Sound Meditation', image: ART.drumCircle,
    rhythm: 'Monthly, often on sabbat evenings',
    description: 'Grounding evenings of rhythm and resonance: community drumming and sound bath meditation aligned with the season. Settle in, breathe, and let the drums and bowls carry you into rest.',
    who: 'No experience needed. Come as you are.',
  },
  {
    key: 'classes', filter: 'classes', title: 'Classes & Workshops', image: ART.classes,
    rhythm: 'Seasonal',
    description: 'Hands-on workshops such as wand making, candlemaking, divination, and herbal crafts, taught in the warm rooms of the chapel.',
    who: 'For curious learners ready to try something new.',
  },
  {
    key: 'wheel-of-the-week', title: 'Wheel of the Week', image: ART.wheelOfTheWeek,
    rhythm: 'Soul Care Sundays through WytchCraft Night',
    description: 'Our weekly rhythm of gatherings and practices across the seven days, from Soul Care Sunday to Tarot Tuesday, Theosophy Thursday, and Folklore nights.',
    who: 'Find the day of the week that calls to you.',
  },
]

export const LOCATION = '101 Main Street, Horton, MI'

export function upcomingGatherings(from = new Date()): CEvent[] {
  const today = from.toLocaleDateString('en-CA', { timeZone: 'America/Detroit' })
  return CEVENTS.filter(e => e.date >= today)
}

// ---- Soul Care Sunday Brunch / Supper, potlucks, and Sunday special-event overlaps ----

export const SUNDAY_OVERLAP_NOTE =
  'When Drumming, Sound Healing, or another special event falls on a Sunday, the special event takes the lead and the Soul Care Sunday Brunch or Supper potluck folds right into it as part of that event.'

export const SOUL_CARE_POTLUCK_NOTE =
  'Every Soul Care Sunday is a potluck: the noon gathering is Soul Care Sunday Brunch, and the 5:00 PM gathering is Soul Care Sunday Supper.'

export const CEREMONY_DAY_TIMING = 'Noon to 8:00 PM, with a full potluck feast and an evening Ceremony Fyre / Drum & Sound.'

function startHour(label: string | null | undefined): number | null {
  const m = label?.match(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)/i)
  if (!m) return null
  let h = Number(m[1]) % 12
  if (/pm/i.test(m[3])) h += 12
  return h
}

/** "Soul Care Sunday Brunch" for noon gatherings, "Soul Care Sunday Supper" for 5 PM gatherings. */
export function soulCareMeal(e: { title: string; startLabel: string | null }): 'Brunch' | 'Supper' | null {
  if (kindOf(e.title) !== 'soul-care') return null
  const h = startHour(e.startLabel)
  if (h === null) return /supper|evening/i.test(e.title) ? 'Supper' : 'Brunch'
  return h >= 15 ? 'Supper' : 'Brunch'
}

/** Display title with the Soul Care Sunday meal named correctly and the festival written "Lughnasadh (Lammas)". */
export function displayTitle(e: { title: string; startLabel: string | null }): string {
  let t = e.title
  const meal = soulCareMeal(e)
  if (meal) {
    if (/^Soul Care Sunday Brunch\b/i.test(t)) t = t.replace(/^Soul Care Sunday Brunch/i, 'Soul Care Sunday ' + meal)
    else if (/^Soul Care Sunday\b/i.test(t) && !/^Soul Care Sunday (Brunch|Supper)\b/i.test(t)) t = t.replace(/^Soul Care Sunday/i, 'Soul Care Sunday ' + meal)
  }
  // Unify the event name spelling: "Wytch Craft Night" -> "WytchCraft Night".
  t = t.replace(/\bWytch Craft\b/g, 'WytchCraft')
  return festivalName(t)
}

/**
 * Rewrites Soul Care Sunday meal wording in stored descriptions so an evening (5 PM) gathering
 * never reads "Brunch" and a noon gathering never reads "Supper". Display-only; stored data is untouched.
 */
export function mealCopy(e: { title: string; startLabel: string | null }, text: string): string {
  const meal = soulCareMeal(e)
  if (!meal || !text) return text
  let t = text
  if (meal === 'Supper') {
    t = t.replace(/Soul Care Sunday Brunch/gi, 'Soul Care Sunday Supper')
    t = t.replace(/evening brunch/gi, 'evening supper')
    t = t.replace(/\bbrunch spread/gi, 'supper spread')
    t = t.replace(/core brunch/gi, 'core supper')
    t = t.replace(/favorite brunch dish/gi, 'favorite supper dish')
  } else {
    t = t.replace(/Soul Care Sunday Supper/gi, 'Soul Care Sunday Brunch')
  }
  return t.replace(/\bWytch Craft\b/g, 'WytchCraft')
}

/** Artwork for a gathering, swapping the Dec 27 flyer (which reads "Brunch") for the generic Soul Care art at supper time. */
export function displayArt(e: { date: string; title: string; startLabel: string | null; imageUrl?: string | null }): string {
  const a = artFor(e)
  const src = e.imageUrl || a.src
  if (src === ART.soulCare1227 && soulCareMeal(e) === 'Supper') return ART.soulCare
  return src
}

/** Gatherings with a shared potluck table, where members sign up for "What I'm Bringing to the Table". */
export function isPotluckGathering(e: { title: string }): boolean {
  const kind = kindOf(e.title)
  return kind === 'soul-care' || kind === 'wheel-of-the-year' || /potluck/i.test(e.title)
}

/** A Sunday gathering led by Drumming, Sound Healing, or another special event, with Soul Care Sunday folded in. */
export function isSundaySpecial(e: { date: string; title: string }): boolean {
  const sunday = new Date(e.date + 'T12:00:00').getDay() === 0
  if (!sunday) return false
  const kind = kindOf(e.title)
  return kind === 'drum-sound' || (kind !== 'soul-care' && kind !== 'bond-fyre' && kind !== 'wytch-craft')
}

// Shared Sanctuary archetypes, personal touches, soundscape defaults & validation.
// Strictly community-side. All user-facing copy uses "Compendium" / "The Purple Door Compendium".

export type ViewpointId = 'overview' | 'altar' | 'shelf' | 'desk' | 'window' | 'hearth' | 'listening'

export type AtmosphereMode = 'silent' | 'asmr_light' | 'full_sanctuary'

export type AltarAccent =
  | 'inherit_bos'
  | 'archetype_default'
  | 'purple_gold'
  | 'cream_beeswax'
  | 'moss_bark'
  | 'terracotta_copper'
  | 'indigo_silver'
  | 'charcoal_pewter'

export type LightingStyle =
  | 'archetype_default'
  | 'beeswax_tapers'
  | 'warm_lantern'
  | 'hearth_glow'
  | 'crystal_lamp'
  | 'calm_minimal'

export type SeasonalMode = 'auto' | 'pinned' | 'off'

export type SabbatKey =
  | 'samhain'
  | 'yule'
  | 'imbolc'
  | 'ostara'
  | 'beltane'
  | 'litha'
  | 'lammas'
  | 'mabon'

export type FamiliarId =
  | 'none'
  | 'black_cat'
  | 'barn_owl'
  | 'raven'
  | 'luna_moth'
  | 'potted_fern'
  | 'spider_corner'

export type WeatherOverride = 'auto' | 'seasonal' | 'clear' | 'rain' | 'snow' | 'fog' | 'storm'

export type StorageStyle = 'cluttered_desk' | 'filing_cabinet' | 'apothecary_cubbies' | 'folio_chest'

export type SoundLayerKey = 'fire' | 'rain' | 'wind' | 'kettle' | 'chimes' | 'bowl' | 'thunder' | 'foley'

export type SoundLevels = Record<SoundLayerKey, number>

export interface SoundMix {
  mode: 'archetype_default' | 'custom'
  levels: Partial<SoundLevels>
}

export interface SanctuarySettings {
  archetypeId: string
  sanctuaryName: string
  altarAccent: AltarAccent
  lightingStyle: LightingStyle
  seasonalMode: SeasonalMode
  seasonalPin: SabbatKey | null
  familiarId: FamiliarId
  candleLit: boolean
  soundMix: SoundMix
  weatherOverride: WeatherOverride
  keepsakeLayout: Record<string, string>
  lastViewpoint: ViewpointId
  introSeen: boolean
  sitDefaultMinutes: 0 | 5 | 10 | 15 | 20
  atmosphereMode: AtmosphereMode
  atmosphereVolume: number
  reduceMotion: boolean
  hapticsEnabled: boolean
  storageStyle: StorageStyle
}

export const VIEWPOINT_RING: ViewpointId[] = ['overview', 'altar', 'shelf', 'desk', 'window', 'hearth', 'listening']

export const SOUND_LAYERS: { key: SoundLayerKey; label: string; shortDesc: string }[] = [
  { key: 'fire', label: 'Hearth Fire', shortDesc: 'Warm low rumble & soft crackle' },
  { key: 'rain', label: 'Rain on Glass', shortDesc: 'Gentle steady rain & glass droplets' },
  { key: 'wind', label: 'Forest Wind', shortDesc: 'Soft wandering breeze through trees' },
  { key: 'kettle', label: 'Simmering Kettle', shortDesc: 'Quiet hearth kettle & soft bubbles' },
  { key: 'chimes', label: 'Wind Chimes', shortDesc: 'Sparse pentatonic chimes in the breeze' },
  { key: 'bowl', label: 'Singing Bowl', shortDesc: 'Occasional warm harmonic resonance' },
  { key: 'thunder', label: 'Distant Thunder', shortDesc: 'Far-off low roll during rain or storm' },
  { key: 'foley', label: 'Soft Room Foley', shortDesc: 'Footsteps, parchment rustle & match strike' },
]

export interface SanctuaryArchetype {
  id: string
  name: string
  shortName: string
  blurb: string
  phase: 1 | 2
  defaultMix: SoundLevels
  defaultLighting: Exclude<LightingStyle, 'archetype_default'>
  defaultAccent: Exclude<AltarAccent, 'inherit_bos' | 'archetype_default'>
  moteStyle: 'dust' | 'firefly' | 'pollen' | 'star'
  floor: 'stone' | 'wood' | 'tile' | 'rug'
  palette: {
    wallTop: string
    wallBottom: string
    wood: string
    accent: string
    glow: string
    windowFrame: string
    cloth: string
  }
  suggestedPathTags: string[]
}

// Phase 1 ships the first 3 room styles; registry architecture is ready for Stage 5's additional rooms.
export const SANCTUARY_ARCHETYPES: SanctuaryArchetype[] = [
  {
    id: 'purple_door_house',
    name: 'Old Church Sanctuary',
    shortName: 'Old Church',
    blurb: 'Warm chapel-meets-cottage room with dark wood, deep purple velvet, gold candlelight, and arched stained glass.',
    phase: 1,
    defaultMix: {
      fire: 0.55,
      rain: 0.35,
      wind: 0.25,
      kettle: 0.0,
      chimes: 0.2,
      bowl: 0.3,
      thunder: 0.45,
      foley: 0.5,
    },
    defaultLighting: 'beeswax_tapers',
    defaultAccent: 'purple_gold',
    moteStyle: 'dust',
    floor: 'wood',
    palette: {
      wallTop: '#16111c',
      wallBottom: '#12100e',
      wood: '#2b2019',
      accent: '#d4a496',
      glow: '#f0b865',
      windowFrame: '#3c2a4d',
      cloth: '#3f234f',
    },
    suggestedPathTags: ['Eclectic', 'Traditional', 'Ceremonial'],
  },
  {
    id: 'nature_witch',
    name: 'Nature / Green Witch Conservatory',
    shortName: 'Nature Witch',
    blurb: 'Sun-dappled woodland conservatory with drying herbs, moss and stone, terracotta pots, and rain-streaked garden glass.',
    phase: 1,
    defaultMix: {
      fire: 0.15,
      rain: 0.65,
      wind: 0.55,
      kettle: 0.0,
      chimes: 0.35,
      bowl: 0.1,
      thunder: 0.45,
      foley: 0.5,
    },
    defaultLighting: 'warm_lantern',
    defaultAccent: 'moss_bark',
    moteStyle: 'pollen',
    floor: 'stone',
    palette: {
      wallTop: '#111c17',
      wallBottom: '#121510',
      wood: '#2a261b',
      accent: '#8cb369',
      glow: '#cfe1a0',
      windowFrame: '#294033',
      cloth: '#264130',
    },
    suggestedPathTags: ['Green Witch', 'Herbalist', 'Earth-Centered'],
  },
  {
    id: 'kitchen_witch',
    name: 'Hearth & Kitchen Witch',
    shortName: 'Kitchen Witch',
    blurb: 'Warm farmhouse hearth kitchen with a simmering cast-iron kettle, drying herb bundles, spice jars, and scrubbed oak.',
    phase: 1,
    defaultMix: {
      fire: 0.7,
      rain: 0.3,
      wind: 0.2,
      kettle: 0.6,
      chimes: 0.1,
      bowl: 0.05,
      thunder: 0.35,
      foley: 0.5,
    },
    defaultLighting: 'hearth_glow',
    defaultAccent: 'terracotta_copper',
    moteStyle: 'dust',
    floor: 'tile',
    palette: {
      wallTop: '#1e1511',
      wallBottom: '#14100d',
      wood: '#3a2618',
      accent: '#d48c54',
      glow: '#ff9d4d',
      windowFrame: '#4a3222',
      cloth: '#5e2f20',
    },
    suggestedPathTags: ['Kitchen Witch', 'Hearth', 'Cottage'],
  },
]

export const ARCHETYPE_MAP: Record<string, SanctuaryArchetype> = Object.fromEntries(
  SANCTUARY_ARCHETYPES.map(a => [a.id, a])
)

export function getArchetype(id?: string | null): SanctuaryArchetype {
  if (id && ARCHETYPE_MAP[id]) return ARCHETYPE_MAP[id]
  return SANCTUARY_ARCHETYPES[0]
}

export const VIEWPOINT_META: Record<
  ViewpointId,
  { label: string; shortLabel: string; description: string; hotspot: { x: number; y: number } }
> = {
  overview: {
    label: 'Sanctuary Overview',
    shortLabel: 'Overview',
    description: 'Take in the whole room. Tap any glowing station to walk closer, or sit a while to rest.',
    hotspot: { x: 50, y: 50 },
  },
  altar: {
    label: 'Altar & Keepsake Mantle',
    shortLabel: 'Altar',
    description: 'Your candle, guild sigils, seasonal centerpiece, and doorway to the Community Altar.',
    hotspot: { x: 22, y: 58 },
  },
  shelf: {
    label: 'Apothecary & Compendium Shelf',
    shortLabel: 'Shelf',
    description: 'Saved herbs, crystals, deities, and almanacs from The Purple Door Compendium.',
    hotspot: { x: 78, y: 44 },
  },
  desk: {
    label: 'Writing Desk & Working Table',
    shortLabel: 'Desk',
    description: 'Your Book of Shadows, guild ledger, divination tools, and project storage.',
    hotspot: { x: 52, y: 72 },
  },
  hearth: {
    label: 'The Hearth',
    shortLabel: 'Hearth',
    description: 'Sit by the hearth and let the room play.',
    hotspot: { x: 50, y: 55 },
  },
  listening: {
    label: 'The Listening Corner',
    shortLabel: 'Listening',
    description: 'The singing bowl and gramophone play Audio Practices, chants, and sanctuary music.',
    hotspot: { x: 30, y: 40 },
  },
  window: {
    label: 'The Window',
    shortLabel: 'Window',
    description: 'Tonight’s live moon phase, seasonal sky, and gentle weather outside.',
    hotspot: { x: 50, y: 28 },
  },
}

// Proximity multipliers per viewpoint for spatial soundscape feel (§5.5)
export const VIEWPOINT_PROXIMITY: Record<ViewpointId, Partial<Record<SoundLayerKey, number>>> = {
  overview: { fire: 0.9, rain: 0.75, wind: 0.7, kettle: 0.85, chimes: 0.8, bowl: 0.9, thunder: 0.8 },
  altar: { fire: 1.0, rain: 0.55, wind: 0.5, kettle: 0.65, chimes: 0.7, bowl: 1.0, thunder: 0.7 },
  shelf: { fire: 0.75, rain: 0.65, wind: 0.6, kettle: 0.8, chimes: 0.75, bowl: 0.85, thunder: 0.7 },
  desk: { fire: 0.85, rain: 0.7, wind: 0.65, kettle: 0.95, chimes: 0.7, bowl: 0.8, thunder: 0.75 },
  hearth: { fire: 1.0, rain: 0.5, wind: 0.45, kettle: 0.9, chimes: 0.6, bowl: 0.8, thunder: 0.6 },
  listening: { fire: 0.7, rain: 0.6, wind: 0.55, kettle: 0.6, chimes: 0.9, bowl: 1.0, thunder: 0.65 },
  window: { fire: 0.55, rain: 1.0, wind: 1.0, kettle: 0.5, chimes: 1.0, bowl: 0.6, thunder: 1.0 },
}

export const ACCENT_PALETTES: Record<
  Exclude<AltarAccent, 'inherit_bos' | 'archetype_default'>,
  { label: string; cloth: string; trim: string }
> = {
  purple_gold: { label: 'Purple Velvet & Gold', cloth: '#3f234f', trim: '#c6a15b' },
  cream_beeswax: { label: 'Cream Linen & Beeswax', cloth: '#4a4033', trim: '#e2ba6a' },
  moss_bark: { label: 'Moss & Bark', cloth: '#253d2e', trim: '#98b878' },
  terracotta_copper: { label: 'Terracotta & Copper', cloth: '#592e20', trim: '#d88c51' },
  indigo_silver: { label: 'Indigo & Silver', cloth: '#202647', trim: '#b7c2d6' },
  charcoal_pewter: { label: 'Charcoal & Pewter', cloth: '#252427', trim: '#9fa3ab' },
}

export const LIGHTING_LABELS: Record<LightingStyle, string> = {
  archetype_default: 'Room Default',
  beeswax_tapers: 'Beeswax Tapers',
  warm_lantern: 'Warm Lantern',
  hearth_glow: 'Hearth Glow',
  crystal_lamp: 'Crystal Lamp',
  calm_minimal: 'Calm Minimal (Steady)',
}

export const FAMILIAR_OPTIONS: { id: FamiliarId; label: string; glyph: string; hint: string }[] = [
  { id: 'none', label: 'None', glyph: '·', hint: 'Quiet empty room' },
  { id: 'black_cat', label: 'Black Cat', glyph: '🐈‍⬛', hint: 'Curled softly near the warmth' },
  { id: 'barn_owl', label: 'Barn Owl', glyph: '🦉', hint: 'Perched quietly on a beam' },
  { id: 'raven', label: 'Raven', glyph: '🪶', hint: 'Resting near the windowsill' },
  { id: 'luna_moth', label: 'Luna Moth', glyph: '🦋', hint: 'Pale green wings by the glass' },
  { id: 'potted_fern', label: 'Potted Fern', glyph: '🌿', hint: 'Thriving woodland greenery' },
  { id: 'spider_corner', label: 'Window-Corner Spider', glyph: '🕸️', hint: 'A tiny, quiet nod in the upper pane' },
]

export const WEATHER_OPTIONS: { id: WeatherOverride; label: string }[] = [
  { id: 'auto', label: 'Auto (Seasonal)' },
  { id: 'seasonal', label: 'Seasonal' },
  { id: 'clear', label: 'Clear Night' },
  { id: 'rain', label: 'Gentle Rain' },
  { id: 'snow', label: 'Soft Snow' },
  { id: 'fog', label: 'Evening Mist' },
  { id: 'storm', label: 'Distant Storm' },
]

export const STORAGE_STYLE_OPTIONS: { id: StorageStyle; label: string; hint: string }[] = [
  { id: 'cluttered_desk', label: 'Cluttered Desk', hint: 'Warm stacks of parchment & pinned notes' },
  { id: 'filing_cabinet', label: 'Filing Cabinet', hint: 'Wooden & brass drawers for research' },
  { id: 'apothecary_cubbies', label: 'Apothecary Cubbies', hint: 'Labelled pigeonholes & wooden trays' },
  { id: 'folio_chest', label: 'Folio Chest', hint: 'Ribbon-tied folios kept in a cedar chest' },
]

export const SABBAT_CENTERPIECE: Record<SabbatKey, { label: string; detail: string; emoji: string }> = {
  samhain: { label: 'Samhain', detail: 'Apples, pomegranates & ancestor candles', emoji: '🍎' },
  yule: { label: 'Yule', detail: 'Evergreen boughs, pinecones & gold tapers', emoji: '🌲' },
  imbolc: { label: 'Imbolc', detail: 'White candles, snowdrops & woven rushes', emoji: '🕯️' },
  ostara: { label: 'Ostara', detail: 'Spring blossoms, seedlings & pastel linen', emoji: '🌱' },
  beltane: { label: 'Beltane', detail: 'Flower garlands, ribbons & hawthorn bloom', emoji: '🌸' },
  litha: { label: 'Litha', detail: 'Sunflowers, drying herbs & golden light', emoji: '☀️' },
  lammas: { label: 'Lughnasadh (Lammas)', detail: 'Wheat sheaves, warm loaf & harvest cloth', emoji: '🌾' },
  mabon: { label: 'Mabon', detail: 'Autumn leaves, gourds & harvest basket', emoji: '🍂' },
}

export const SANCTUARY_NAME_PRESETS = [
  'My Sanctuary',
  'The Hearth',
  'The Greenhouse',
  'The Cottage',
  'The Chapel Nook',
  'The Quiet Room',
]

export const DEFAULT_SANCTUARY_SETTINGS: SanctuarySettings = {
  archetypeId: 'purple_door_house',
  sanctuaryName: 'My Sanctuary',
  altarAccent: 'inherit_bos',
  lightingStyle: 'archetype_default',
  seasonalMode: 'auto',
  seasonalPin: null,
  familiarId: 'none',
  candleLit: false,
  soundMix: { mode: 'archetype_default', levels: {} },
  weatherOverride: 'auto',
  keepsakeLayout: {},
  lastViewpoint: 'overview',
  introSeen: false,
  sitDefaultMinutes: 10,
  atmosphereMode: 'silent',
  atmosphereVolume: 40,
  reduceMotion: false,
  hapticsEnabled: false,
  storageStyle: 'cluttered_desk',
}

export function resolveEffectiveMix(settings: SanctuarySettings): SoundLevels {
  const arch = getArchetype(settings.archetypeId)
  if (settings.soundMix.mode === 'archetype_default') {
    return { ...arch.defaultMix }
  }
  const out = { ...arch.defaultMix }
  for (const { key } of SOUND_LAYERS) {
    const v = settings.soundMix.levels?.[key]
    if (typeof v === 'number' && Number.isFinite(v)) {
      out[key] = Math.max(0, Math.min(1, v))
    }
  }
  return out
}

export function resolveEffectiveWeather(override: WeatherOverride, now: Date = new Date()): 'clear' | 'rain' | 'snow' | 'fog' | 'storm' {
  if (override !== 'auto' && override !== 'seasonal') return override
  const month = now.getMonth() + 1 // 1..12
  if (month === 12 || month === 1 || month === 2) return 'snow'
  if (month >= 3 && month <= 5) return 'rain'
  if (month >= 6 && month <= 8) return 'clear'
  return 'fog'
}

export function resolveAltarAccent(
  accent: AltarAccent,
  archetypeId: string,
  bosTheme?: string | null
): { label: string; cloth: string; trim: string } {
  const arch = getArchetype(archetypeId)
  if (accent === 'archetype_default') return ACCENT_PALETTES[arch.defaultAccent]
  if (accent === 'inherit_bos') {
    switch (bosTheme) {
      case 'candlelit_parchment': return ACCENT_PALETTES.cream_beeswax
      case 'moonlit_indigo': return ACCENT_PALETTES.indigo_silver
      case 'woodland_moss': return ACCENT_PALETTES.moss_bark
      case 'hearth_terracotta': return ACCENT_PALETTES.terracotta_copper
      case 'obsidian_silver': return ACCENT_PALETTES.charcoal_pewter
      default: return ACCENT_PALETTES.purple_gold
    }
  }
  return ACCENT_PALETTES[accent] ?? ACCENT_PALETTES.purple_gold
}

export function resolveCurrentSabbatKey(now: Date = new Date()): SabbatKey {
  const m = now.getMonth() + 1
  const d = now.getDate()
  const md = m * 100 + d
  if (md >= 1220 || md < 201) return 'yule'
  if (md < 320) return 'imbolc'
  if (md < 501) return 'ostara'
  if (md < 620) return 'beltane'
  if (md < 801) return 'litha'
  if (md < 922) return 'lammas'
  if (md < 1031) return 'mabon'
  return 'samhain'
}

const VALID_ACCENTS = new Set<string>(['inherit_bos', 'archetype_default', ...Object.keys(ACCENT_PALETTES)])
const VALID_LIGHTING = new Set<string>(Object.keys(LIGHTING_LABELS))
const VALID_SEASONAL = new Set<string>(['auto', 'pinned', 'off'])
const VALID_SABBATS = new Set<string>(Object.keys(SABBAT_CENTERPIECE))
const VALID_FAMILIARS = new Set<string>(FAMILIAR_OPTIONS.map(f => f.id))
const VALID_WEATHER = new Set<string>(WEATHER_OPTIONS.map(w => w.id))
const VALID_VIEWPOINTS = new Set<string>(VIEWPOINT_RING)
const VALID_ATMOS = new Set<string>(['silent', 'asmr_light', 'full_sanctuary'])
const VALID_STORAGE = new Set<string>(STORAGE_STYLE_OPTIONS.map(s => s.id))
const VALID_SIT_MINUTES = new Set<number>([0, 5, 10, 15, 20])
const VALID_LAYER_KEYS = new Set<string>(SOUND_LAYERS.map(l => l.key))

export function sanitizeSanctuaryPatch(
  cur: SanctuarySettings,
  input: Record<string, unknown>
): SanctuarySettings {
  const next: SanctuarySettings = { ...cur, soundMix: { ...cur.soundMix, levels: { ...cur.soundMix.levels } } }

  if (typeof input.archetypeId === 'string' && ARCHETYPE_MAP[input.archetypeId]) {
    next.archetypeId = input.archetypeId
  }
  if (typeof input.sanctuaryName === 'string') {
    const cleaned = input.sanctuaryName.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 40)
    if (cleaned.length >= 1) next.sanctuaryName = cleaned
  }
  if (typeof input.altarAccent === 'string' && VALID_ACCENTS.has(input.altarAccent)) {
    next.altarAccent = input.altarAccent as AltarAccent
  }
  if (typeof input.lightingStyle === 'string' && VALID_LIGHTING.has(input.lightingStyle)) {
    next.lightingStyle = input.lightingStyle as LightingStyle
  }
  if (typeof input.seasonalMode === 'string' && VALID_SEASONAL.has(input.seasonalMode)) {
    next.seasonalMode = input.seasonalMode as SeasonalMode
  }
  if (input.seasonalPin === null) {
    next.seasonalPin = null
  } else if (typeof input.seasonalPin === 'string' && VALID_SABBATS.has(input.seasonalPin)) {
    next.seasonalPin = input.seasonalPin as SabbatKey
  }
  if (next.seasonalMode === 'pinned' && !next.seasonalPin) {
    next.seasonalPin = resolveCurrentSabbatKey()
  }
  if (typeof input.familiarId === 'string' && VALID_FAMILIARS.has(input.familiarId)) {
    next.familiarId = input.familiarId as FamiliarId
  }
  if (typeof input.candleLit === 'boolean') next.candleLit = input.candleLit
  if (typeof input.weatherOverride === 'string' && VALID_WEATHER.has(input.weatherOverride)) {
    next.weatherOverride = input.weatherOverride as WeatherOverride
  }
  if (typeof input.lastViewpoint === 'string' && VALID_VIEWPOINTS.has(input.lastViewpoint)) {
    next.lastViewpoint = input.lastViewpoint as ViewpointId
  }
  if (typeof input.introSeen === 'boolean') next.introSeen = input.introSeen
  if (typeof input.sitDefaultMinutes === 'number' && VALID_SIT_MINUTES.has(input.sitDefaultMinutes)) {
    next.sitDefaultMinutes = input.sitDefaultMinutes as 0 | 5 | 10 | 15 | 20
  }
  if (typeof input.atmosphereMode === 'string' && VALID_ATMOS.has(input.atmosphereMode)) {
    next.atmosphereMode = input.atmosphereMode as AtmosphereMode
  }
  if (typeof input.atmosphereVolume === 'number' && Number.isFinite(input.atmosphereVolume)) {
    next.atmosphereVolume = Math.round(Math.max(0, Math.min(100, input.atmosphereVolume)))
  }
  if (typeof input.reduceMotion === 'boolean') next.reduceMotion = input.reduceMotion
  if (typeof input.hapticsEnabled === 'boolean') next.hapticsEnabled = input.hapticsEnabled
  if (typeof input.storageStyle === 'string' && VALID_STORAGE.has(input.storageStyle)) {
    next.storageStyle = input.storageStyle as StorageStyle
  }
  if (input.soundMix && typeof input.soundMix === 'object') {
    const raw = input.soundMix as { mode?: unknown; levels?: Record<string, unknown> }
    if (raw.mode === 'archetype_default' || raw.mode === 'custom') {
      next.soundMix.mode = raw.mode
    }
    if (raw.levels && typeof raw.levels === 'object') {
      const cleanLevels: Partial<SoundLevels> = {}
      for (const [k, v] of Object.entries(raw.levels)) {
        if (VALID_LAYER_KEYS.has(k) && typeof v === 'number' && Number.isFinite(v)) {
          cleanLevels[k as SoundLayerKey] = Math.round(Math.max(0, Math.min(1, v)) * 100) / 100
        }
      }
      next.soundMix.levels = cleanLevels
    }
  }

  return next
}

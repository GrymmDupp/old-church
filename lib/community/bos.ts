// Shared Book of Shadows, Experience Mode, Theme, and Locale configuration (client + server safe).

export type ExperienceMode = 'new_witch' | 'practitioner' | 'elder'
export type BosThemeKey =
  | 'candlelit_parchment'
  | 'moonlit_indigo'
  | 'woodland_moss'
  | 'hearth_terracotta'
  | 'obsidian_silver'
  | 'high_contrast'
export type BosFontKey = 'serif' | 'humanist_sans' | 'dyslexia_friendly'
export type BosTextSize = 's' | 'm' | 'l' | 'xl'
export type BosColorToken = 'parchment' | 'purple' | 'moss' | 'indigo' | 'terracotta' | 'silver' | 'ember' | 'rose'
export type WheelDay =
  | 'Majickal Monday'
  | 'Tarot Tuesday'
  | 'Wortcunning Wednesday'
  | 'Theosophy Thursday'
  | 'Folklore Friday'
  | 'Supernatural Saturday'
  | 'Soul Care Sunday'
export type HomeModuleKey =
  | 'sky'
  | 'quick_launch'
  | 'first_week'
  | 'my_guilds'
  | 'explore_cards'
  | 'events'

export const DEFAULT_HOME_LAYOUT: HomeModuleKey[] = [
  'sky',
  'quick_launch',
  'first_week',
  'my_guilds',
  'explore_cards',
  'events',
]

export const HOME_MODULES: Record<HomeModuleKey, { label: string; description: string }> = {
  sky: { label: 'Today’s Sky & Wheel', description: 'Moon phase, sun sign, and next Sabbat strip.' },
  quick_launch: { label: 'Quick Launch Bar', description: 'One-tap shortcuts for Compendium, Book of Shadows, Divination, and more.' },
  first_week: { label: 'New Witch First-Week Checklist', description: 'Gentle orientation steps (shown in New Witch mode until dismissed).' },
  my_guilds: { label: 'My Guilds & Learning', description: 'Your joined guilds, ranks, and quick links to study tracks.' },
  explore_cards: { label: 'Community & Compendium Directory', description: 'Cards linking to every community tool, Showcase, Audio Practices, and guilds.' },
  events: { label: 'Upcoming Gatherings', description: 'Soul Care Sunday, WytchCraft Night, and Wheel of the Year events.' },
}

export type HomeBlockKey = 'sky' | 'events' | 'my_guilds' | 'explore_cards'

export const HOME_BLOCKS: { key: HomeBlockKey; legacy: HomeModuleKey[]; label: string; description: string }[] = [
  { key: 'sky', legacy: ['sky'], label: 'Today at the Purple Door', description: 'The moon phase, planetary day, Word of the Day, and tree month.' },
  { key: 'events', legacy: ['events'], label: 'Next gathering', description: 'The next gatherings on our community calendar.' },
  { key: 'my_guilds', legacy: ['my_guilds', 'first_week'], label: 'Your path', description: 'Your first steps, joined guilds, ranks, and pinned guilds.' },
  { key: 'explore_cards', legacy: ['explore_cards', 'quick_launch'], label: 'Where would you like to go?', description: 'Doors to The Purple Door Compendium, Guilds, The Hearth, and Events.' },
]

export function homeBlockVisible(prefs: Pick<MemberPreferences, 'homeLayout' | 'homeLayoutCustom'>, key: HomeBlockKey): boolean {
  if (!prefs.homeLayoutCustom) return true
  const block = HOME_BLOCKS.find(b => b.key === key)
  return !!block && block.legacy.some(k => prefs.homeLayout.includes(k))
}

export type BioregionKey =
  | 'great_lakes_midwest'
  | 'northeast_appalachian'
  | 'southeast_gulf'
  | 'plains_prairie'
  | 'rocky_mountain_high_desert'
  | 'southwest_arid'
  | 'pacific_northwest_west_coast'

export interface MemberPreferences {
  experienceMode: ExperienceMode
  experienceChosenAt: string | null
  bosTitle: string
  bosSubtitle: string | null
  bosTheme: BosThemeKey
  applyThemeGlobally: boolean
  bosFont: BosFontKey
  bosTextSize: BosTextSize
  bosCoverUploadId: string | null
  bosBannerUploadId: string | null
  reduceMotion: boolean
  autoStampMoon: boolean
  autoStampWheel: boolean
  pathTags: string[]
  pinnedGuilds: string[]
  seasonalSabbats: boolean
  seasonalLunar: boolean
  seasonalLocal: boolean
  seasonalPersonal: boolean
  firstWeekProgress: Record<string, boolean>
  firstWeekDismissed: boolean
  homeLayout: HomeModuleKey[]
  homeLayoutCustom: boolean
}

export const DEFAULT_MEMBER_PREFERENCES: MemberPreferences = {
  experienceMode: 'practitioner',
  experienceChosenAt: null,
  bosTitle: 'Book of Shadows',
  bosSubtitle: null,
  bosTheme: 'candlelit_parchment',
  applyThemeGlobally: false,
  bosFont: 'serif',
  bosTextSize: 'm',
  bosCoverUploadId: null,
  bosBannerUploadId: null,
  reduceMotion: false,
  autoStampMoon: true,
  autoStampWheel: false,
  pathTags: [],
  pinnedGuilds: [],
  seasonalSabbats: true,
  seasonalLunar: true,
  seasonalLocal: false,
  seasonalPersonal: true,
  firstWeekProgress: {},
  firstWeekDismissed: false,
  homeLayout: [...DEFAULT_HOME_LAYOUT],
  homeLayoutCustom: false,
}

export interface MemberLocale {
  postalCode: string | null
  stateCode: string | null
  usdaZone: string | null
  bioregion: BioregionKey | null
  timezone: string | null
  useForMap: boolean
  updatedAt?: string | null
}

export const DEFAULT_MEMBER_LOCALE: MemberLocale = {
  postalCode: null,
  stateCode: null,
  usdaZone: null,
  bioregion: null,
  timezone: 'America/Detroit',
  useForMap: true,
  updatedAt: null,
}

export interface BosSection {
  id: string
  starterKey: string | null
  name: string
  icon: string
  colorToken: BosColorToken
  sortOrder: number
  archivedAt: string | null
}

export const STARTER_SECTIONS: {
  starterKey: 'journal' | 'spells_rituals' | 'herbal_kitchen' | 'dreams_divination' | 'ancestors_place' | 'altar_craft'
  name: string
  icon: string
  colorToken: BosColorToken
  sortOrder: number
}[] = [
  { starterKey: 'journal', name: 'Journal', icon: 'feather', colorToken: 'parchment', sortOrder: 1 },
  { starterKey: 'spells_rituals', name: 'Spells & Rituals', icon: 'candle', colorToken: 'purple', sortOrder: 2 },
  { starterKey: 'herbal_kitchen', name: 'Herbal & Kitchen Notes', icon: 'leaf', colorToken: 'moss', sortOrder: 3 },
  { starterKey: 'dreams_divination', name: 'Dreams & Divination', icon: 'moon', colorToken: 'indigo', sortOrder: 4 },
  { starterKey: 'ancestors_place', name: 'Ancestors & Place', icon: 'tree', colorToken: 'terracotta', sortOrder: 5 },
  { starterKey: 'altar_craft', name: 'Altar & Craft', icon: 'altar', colorToken: 'silver', sortOrder: 6 },
]

export const SECTION_COLOR_TOKENS: { key: BosColorToken; label: string; dot: string }[] = [
  { key: 'parchment', label: 'Parchment', dot: '#d6c3a5' },
  { key: 'purple', label: 'Purple Door', dot: '#9a7fd1' },
  { key: 'moss', label: 'Woodland Moss', dot: '#6f9c74' },
  { key: 'indigo', label: 'Moonlit Indigo', dot: '#7d8bd6' },
  { key: 'terracotta', label: 'Terracotta', dot: '#c97b5d' },
  { key: 'silver', label: 'Silver', dot: '#b4bcc8' },
  { key: 'ember', label: 'Ember Gold', dot: '#d4a656' },
  { key: 'rose', label: 'Rose Quartz', dot: '#cc899c' },
]

export const BOS_THEMES: Record<
  BosThemeKey,
  {
    name: string
    feel: string
    vars: Record<string, string>
    swatchBg: string
    swatchAccent: string
    swatchText: string
  }
> = {
  candlelit_parchment: {
    name: 'Candlelit Parchment',
    feel: 'Warm cream page, deep sepia ink, Purple Door accent',
    swatchBg: '#f6efe2',
    swatchAccent: '#5d3f7a',
    swatchText: '#2a211b',
    vars: {
      '--bg': '#f6efe2',
      '--surface': '#fcf8f0',
      '--raised': '#ede3d1',
      '--fg': '#261d17',
      '--muted': '#5c4e43',
      '--line': '#d4c5ae',
      '--accent': '#5d3f7a',
      '--btn-bg': '#5d3f7a',
      '--btn-fg': '#fcf8f0',
      '--danger': '#9b2c2c',
      '--warn': '#8a5a00',
    },
  },
  moonlit_indigo: {
    name: 'Moonlit Indigo',
    feel: 'Deep indigo night page, soft silver text, lavender accent',
    swatchBg: '#121526',
    swatchAccent: '#b8b0f0',
    swatchText: '#e9ecf7',
    vars: {
      '--bg': '#121526',
      '--surface': '#1a1f36',
      '--raised': '#242b48',
      '--fg': '#eef0fa',
      '--muted': '#b2b9d6',
      '--line': '#343e63',
      '--accent': '#c0b8f5',
      '--btn-bg': '#c0b8f5',
      '--btn-fg': '#121526',
      '--danger': '#f5a3a3',
      '--warn': '#ebd07e',
    },
  },
  woodland_moss: {
    name: 'Woodland Moss',
    feel: 'Soft sage and bark tones, forest-green accent',
    swatchBg: '#141c17',
    swatchAccent: '#98c9a3',
    swatchText: '#edf3ee',
    vars: {
      '--bg': '#141c17',
      '--surface': '#1c2620',
      '--raised': '#25332b',
      '--fg': '#edf3ee',
      '--muted': '#a8baa9',
      '--line': '#35483c',
      '--accent': '#98c9a3',
      '--btn-bg': '#98c9a3',
      '--btn-fg': '#141c17',
      '--danger': '#f0a3a3',
      '--warn': '#e6c77a',
    },
  },
  hearth_terracotta: {
    name: 'Hearth & Terracotta',
    feel: 'Warm clay and ember tones, deep plum accent',
    swatchBg: '#231614',
    swatchAccent: '#e2a384',
    swatchText: '#f7ece6',
    vars: {
      '--bg': '#231614',
      '--surface': '#2e1d1a',
      '--raised': '#3c2723',
      '--fg': '#f7ece6',
      '--muted': '#cbb4aa',
      '--line': '#523832',
      '--accent': '#e5a888',
      '--btn-bg': '#e5a888',
      '--btn-fg': '#231614',
      '--danger': '#f5a3a3',
      '--warn': '#ebd07e',
    },
  },
  obsidian_silver: {
    name: 'Obsidian & Silver',
    feel: 'Near-black page, crisp silver text, muted violet accent',
    swatchBg: '#0d0d10',
    swatchAccent: '#c4b5dc',
    swatchText: '#eceef2',
    vars: {
      '--bg': '#0d0d10',
      '--surface': '#15161b',
      '--raised': '#1f2028',
      '--fg': '#eceef2',
      '--muted': '#a6abb8',
      '--line': '#303340',
      '--accent': '#c4b5dc',
      '--btn-bg': '#c4b5dc',
      '--btn-fg': '#0d0d10',
      '--danger': '#f0a3a3',
      '--warn': '#e6c77a',
    },
  },
  high_contrast: {
    name: 'High-Contrast / Dyslexia-Friendly',
    feel: 'Pure light background, crisp black text, strong focus rings, no textures',
    swatchBg: '#ffffff',
    swatchAccent: '#1b3a8a',
    swatchText: '#000000',
    vars: {
      '--bg': '#ffffff',
      '--surface': '#f8f9fa',
      '--raised': '#eceff3',
      '--fg': '#000000',
      '--muted': '#2b2b2b',
      '--line': '#333333',
      '--accent': '#1b3a8a',
      '--btn-bg': '#1b3a8a',
      '--btn-fg': '#ffffff',
      '--danger': '#990000',
      '--warn': '#664400',
    },
  },
}

export const BOS_FONTS: Record<BosFontKey, { label: string; family: string; letterSpacing?: string; lineHeight?: string }> = {
  serif: {
    label: 'Book Serif',
    family: '"Newsreader", Georgia, "Times New Roman", serif',
  },
  humanist_sans: {
    label: 'Humanist Sans',
    family: '"Outfit", "Atkinson Hyperlegible", system-ui, -apple-system, sans-serif',
  },
  dyslexia_friendly: {
    label: 'Dyslexia-Friendly (Wide & Legible)',
    family: '"Atkinson Hyperlegible", Verdana, "Trebuchet MS", Arial, sans-serif',
    letterSpacing: '0.025em',
    lineHeight: '1.8',
  },
}

export const BOS_TEXT_SIZES: Record<BosTextSize, { label: string; size: string }> = {
  s: { label: 'Small (15px)', size: '0.9375rem' },
  m: { label: 'Medium (17px)', size: '1.0625rem' },
  l: { label: 'Large (19px)', size: '1.1875rem' },
  xl: { label: 'Extra Large (22px)', size: '1.375rem' },
}

export const EXPERIENCE_MODES: Record<
  ExperienceMode,
  { title: string; subtitle: string; summary: string }
> = {
  new_witch: {
    title: 'New Witch / Beginner',
    subtitle: 'Gentle guidance, plain-English tips & Start Here checklist',
    summary: 'Pins the Start Here guide and first-week checklist, adds gentle prompts in your Book of Shadows, and explains terms as you go. Nothing in the Compendium is ever locked.',
  },
  practitioner: {
    title: 'Practitioner (Default)',
    subtitle: 'Clean, balanced daily practice workspace',
    summary: 'Balanced view with Today’s Sky, custom Book of Shadows sections, Compendium links, and guild shelves without extra onboarding prompts.',
  },
  elder: {
    title: 'Elder / Advanced',
    subtitle: 'Uncluttered workspace with compact controls & quick tools',
    summary: 'Dense, streamlined layout with quick filtering, pinned entries, and fast jumps across your Book of Shadows, Compendium, and guilds.',
  },
}

export const BOS_TITLE_PRESETS = [
  'Book of Shadows',
  'Grimoire',
  'Field Journal',
  'Commonplace Book',
]

export const PATH_TAG_PRESETS = [
  'Eclectic',
  'Green / Kitchen',
  'Folk',
  'Appalachian / Regional',
  'Heathen',
  'Druidic',
  'Ceremonial',
  'Animist',
  'Secular / Nature-Based',
  'Solitary',
  'Coven / Community',
]

export const WHEEL_DAYS: WheelDay[] = [
  'Soul Care Sunday',
  'Majickal Monday',
  'Tarot Tuesday',
  'Wortcunning Wednesday',
  'Theosophy Thursday',
  'Folklore Friday',
  'Supernatural Saturday',
]

export function wheelDayForDate(date = new Date()): WheelDay {
  return WHEEL_DAYS[date.getDay()] ?? 'Soul Care Sunday'
}

export const BIOREGIONS: { key: BioregionKey; label: string }[] = [
  { key: 'great_lakes_midwest', label: 'Great Lakes & Midwest' },
  { key: 'northeast_appalachian', label: 'Northeast & Appalachian' },
  { key: 'southeast_gulf', label: 'Southeast & Gulf' },
  { key: 'plains_prairie', label: 'Plains & Prairie' },
  { key: 'rocky_mountain_high_desert', label: 'Rocky Mountain & High Desert' },
  { key: 'southwest_arid', label: 'Southwest Arid' },
  { key: 'pacific_northwest_west_coast', label: 'Pacific Northwest & West Coast' },
]

export const USDA_ZONES = [
  '3a', '3b', '4a', '4b', '5a', '5b', '6a', '6b', '7a', '7b',
  '8a', '8b', '9a', '9b', '10a', '10b', '11a', '11b', '12a', '12b', '13a', '13b',
]

export const COMMON_TIMEZONES = [
  'America/Detroit',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Phoenix',
  'America/Los_Angeles',
  'America/Anchorage',
  'Pacific/Honolulu',
  'UTC',
]

export const FIRST_WEEK_STEPS: { key: string; label: string; href: string }[] = [
  { key: 'start_here', label: 'Read the Start Here & Ethics guide', href: '/community/start-here' },
  { key: 'first_bos', label: 'Write your first Book of Shadows entry', href: '/community/book-of-shadows' },
  { key: 'explore_intentions', label: 'Browse Search by Intention', href: '/community/intentions' },
  { key: 'visit_guild', label: 'Explore the 16 Guilds', href: '/community/guilds' },
  { key: 'check_sky', label: 'Check Today’s Sky & Wheel of the Week', href: '/community/sky' },
]

export function isValidBosTheme(v: string): v is BosThemeKey {
  return v in BOS_THEMES
}

export function isValidBosFont(v: string): v is BosFontKey {
  return v in BOS_FONTS
}

export function isValidBosTextSize(v: string): v is BosTextSize {
  return v in BOS_TEXT_SIZES
}

export function isValidExperienceMode(v: string): v is ExperienceMode {
  return v in EXPERIENCE_MODES
}

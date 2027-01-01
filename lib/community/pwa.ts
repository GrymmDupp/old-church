// Shared PWA & Broom-Closet home-screen style metadata.
// Used by /manifest.webmanifest, root layout apple-touch-icon/title, and privacy settings.

export type HomeScreenStyleKey = 'purple_door' | 'field_notes' | 'botanical_journal' | 'quiet_notes'

export interface HomeScreenVariant {
  key: HomeScreenStyleKey
  label: string
  name: string
  shortName: string
  description: string
  themeColor: string
  backgroundColor: string
  iconPrefix: string
  neutral: boolean
}

export const HOME_SCREEN_VARIANTS: Record<HomeScreenStyleKey, HomeScreenVariant> = {
  purple_door: {
    key: 'purple_door',
    label: 'Purple Door (Standard)',
    name: 'The Old Church with the Purple Door',
    shortName: 'Purple Door',
    description: 'Community, Compendium and Book of Shadows from The Old Church with the Purple Door, Horton, Michigan.',
    themeColor: '#4b2366',
    backgroundColor: '#f6efe3',
    iconPrefix: 'pd',
    neutral: false,
  },
  field_notes: {
    key: 'field_notes',
    label: 'Field Notes (Neutral leaf)',
    name: 'Field Notes',
    shortName: 'Field Notes',
    description: 'Personal seasonal reference and notes.',
    themeColor: '#3d5a47',
    backgroundColor: '#f3efe6',
    iconPrefix: 'field',
    neutral: true,
  },
  botanical_journal: {
    key: 'botanical_journal',
    label: 'Botanical Journal (Pressed leaf)',
    name: 'Botanical Journal',
    shortName: 'Botanical',
    description: 'Botanical reference and personal journal.',
    themeColor: '#425c49',
    backgroundColor: '#f3efe6',
    iconPrefix: 'botanical',
    neutral: true,
  },
  quiet_notes: {
    key: 'quiet_notes',
    label: 'Notes (Plain notebook)',
    name: 'Notes',
    shortName: 'Notes',
    description: 'Personal notes and reference.',
    themeColor: '#526058',
    backgroundColor: '#f0f2ef',
    iconPrefix: 'notes',
    neutral: true,
  },
}

export function resolveHomeScreenStyle(raw?: string | null): HomeScreenVariant {
  if (raw && raw in HOME_SCREEN_VARIANTS) {
    return HOME_SCREEN_VARIANTS[raw as HomeScreenStyleKey]
  }
  return HOME_SCREEN_VARIANTS.purple_door
}

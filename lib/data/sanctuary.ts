import 'server-only'
import { dataSource } from './source'
import { createServerSupabase } from '@/lib/supabase/server'
import { getViewer, canUseCodex, getMyGuilds, type GuildMembership } from './community'
import { getMemberPreferences } from './bos'
import { listBookmarks, getPrivacySettings, type CommunityBookmark } from './pagan-features'
import { getSkySnapshot, type SkySnapshot } from '@/lib/community/sky'
import {
  DEFAULT_SANCTUARY_SETTINGS,
  sanitizeSanctuaryPatch,
  type SanctuarySettings,
} from '@/lib/community/sanctuary/archetypes'

interface DemoSanctuaryState {
  settings: SanctuarySettings
}

const g = globalThis as unknown as { __pdSanctuaryStage4A?: DemoSanctuaryState }

function demoSanctuary(): DemoSanctuaryState {
  if (!g.__pdSanctuaryStage4A) {
    g.__pdSanctuaryStage4A = {
      settings: { ...DEFAULT_SANCTUARY_SETTINGS, soundMix: { ...DEFAULT_SANCTUARY_SETTINGS.soundMix, levels: {} } },
    }
  }
  return g.__pdSanctuaryStage4A
}

function mapRow(data: Record<string, unknown>): SanctuarySettings {
  return sanitizeSanctuaryPatch(DEFAULT_SANCTUARY_SETTINGS, {
    archetypeId: data.archetype_id,
    sanctuaryName: data.sanctuary_name,
    altarAccent: data.altar_accent,
    lightingStyle: data.lighting_style,
    seasonalMode: data.seasonal_mode,
    seasonalPin: data.seasonal_pin,
    familiarId: data.familiar_id,
    candleLit: data.candle_lit,
    soundMix: data.sound_mix,
    weatherOverride: data.weather_override,
    lastViewpoint: data.last_viewpoint,
    introSeen: data.intro_seen,
    sitDefaultMinutes: Number(data.sit_default_minutes ?? 10),
    atmosphereMode: data.atmosphere_mode,
    atmosphereVolume: Number(data.atmosphere_volume ?? 40),
    reduceMotion: data.reduce_motion,
    hapticsEnabled: data.haptics_enabled,
    storageStyle: data.storage_style,
  })
}

export async function getSanctuarySettings(): Promise<SanctuarySettings> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ...DEFAULT_SANCTUARY_SETTINGS }
  if (dataSource() === 'mock') return { ...demoSanctuary().settings }

  const sb = await createServerSupabase()
  if (!sb) return { ...DEFAULT_SANCTUARY_SETTINGS }
  const { data } = await sb
    .from('sanctuary_settings')
    .select(
      'archetype_id, sanctuary_name, altar_accent, lighting_style, seasonal_mode, seasonal_pin, familiar_id, candle_lit, sound_mix, weather_override, keepsake_layout, last_viewpoint, intro_seen, sit_default_minutes, atmosphere_mode, atmosphere_volume, reduce_motion, haptics_enabled, storage_style'
    )
    .maybeSingle()

  if (!data) return { ...DEFAULT_SANCTUARY_SETTINGS }
  return mapRow(data as Record<string, unknown>)
}

export async function saveSanctuarySettings(
  patch: Record<string, unknown>
): Promise<{ ok: true; settings: SanctuarySettings } | { ok: false; message: string }> {
  const v = await getViewer()
  if (!canUseCodex(v)) {
    return { ok: false, message: 'Sign in as a community member to save Sanctuary settings.' }
  }

  const cur = await getSanctuarySettings()
  const next = sanitizeSanctuaryPatch(cur, patch)

  if (dataSource() === 'mock') {
    demoSanctuary().settings = next
    return { ok: true, settings: next }
  }

  const sb = await createServerSupabase()
  if (!sb) return { ok: false, message: 'We couldn’t reach our community records just now. Please try again in a moment.' }

  const { error } = await sb.from('sanctuary_settings').upsert(
    {
      archetype_id: next.archetypeId,
      sanctuary_name: next.sanctuaryName,
      altar_accent: next.altarAccent,
      lighting_style: next.lightingStyle,
      seasonal_mode: next.seasonalMode,
      seasonal_pin: next.seasonalPin,
      familiar_id: next.familiarId,
      candle_lit: next.candleLit,
      sound_mix: next.soundMix,
      weather_override: next.weatherOverride,
      keepsake_layout: next.keepsakeLayout,
      last_viewpoint: next.lastViewpoint,
      intro_seen: next.introSeen,
      sit_default_minutes: next.sitDefaultMinutes,
      atmosphere_mode: next.atmosphereMode,
      atmosphere_volume: next.atmosphereVolume,
      reduce_motion: next.reduceMotion,
      haptics_enabled: next.hapticsEnabled,
      storage_style: next.storageStyle,
    },
    { onConflict: 'user_id' }
  )

  if (error) {
    return { ok: false, message: 'We couldn’t save Sanctuary settings. Please try again.' }
  }
  return { ok: true, settings: next }
}

export interface SanctuaryPageContext {
  settings: SanctuarySettings
  bosTitle: string
  bosTheme: string
  experienceMode: string
  neutralInApp: boolean
  guilds: GuildMembership[]
  bookmarks: CommunityBookmark[]
  sky: SkySnapshot
}

export async function getSanctuaryContext(): Promise<SanctuaryPageContext> {
  const [settings, prefs, guilds, bookmarks, privacy] = await Promise.all([
    getSanctuarySettings(),
    getMemberPreferences(),
    getMyGuilds(),
    listBookmarks(),
    getPrivacySettings(),
  ])
  const sky = getSkySnapshot()
  return {
    settings,
    bosTitle: prefs.bosTitle || 'Book of Shadows',
    bosTheme: prefs.bosTheme || 'candlelit_parchment',
    experienceMode: prefs.experienceMode || 'practitioner',
    neutralInApp: privacy.neutralInApp,
    guilds,
    bookmarks,
    sky,
  }
}

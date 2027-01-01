import 'server-only'
import { randomUUID } from 'node:crypto'
import { dataSource } from './source'
import { createServerSupabase, createServiceSupabase } from '@/lib/supabase/server'
import { getViewer, canUseCodex } from './community'
import { getSkySnapshot, type MoonPhaseName } from '@/lib/community/sky'
import type { JournalEntryType } from './pagan-features'
import {
  DEFAULT_MEMBER_PREFERENCES,
  DEFAULT_HOME_LAYOUT,
  HOME_MODULES,
  DEFAULT_MEMBER_LOCALE,
  STARTER_SECTIONS,
  BOS_THEMES,
  BOS_FONTS,
  BOS_TEXT_SIZES,
  EXPERIENCE_MODES,
  WHEEL_DAYS,
  BIOREGIONS,
  wheelDayForDate,
  type MemberPreferences,
  type HomeModuleKey,
  type MemberLocale,
  type BosSection,
  type BosColorToken,
  type BosThemeKey,
  type BosFontKey,
  type BosTextSize,
  type ExperienceMode,
  type WheelDay,
  type BioregionKey,
} from '@/lib/community/bos'
import {
  MAX_MEMBER_QUOTA_BYTES,
  processUploadedBytes,
  sanitizeFilename,
} from '@/lib/community/uploads'

export interface MemberUploadItem {
  id: string
  kind: 'image' | 'pdf' | 'audio' | 'video_link' | 'bos_cover' | 'bos_banner'
  title: string | null
  description: string | null
  altText: string | null
  originalName: string | null
  mimeType: string | null
  byteSize: number
  status: 'pending' | 'ready' | 'rejected'
  createdAt: string
}

export interface BosEntryAttachment {
  uploadId: string
  caption: string | null
  sortOrder: number
  upload: MemberUploadItem
}

export interface BosGuildLink {
  lessonId: string
  guildId: string
}

export interface BosFullEntry {
  id: string
  title: string | null
  body: string
  entryType: JournalEntryType
  sectionId: string | null
  wheelDay: WheelDay | null
  bodyFormat: 'plain' | 'markdown'
  pinned: boolean
  moonPhase: string | null
  moonIllumination: number | null
  entryDate: string | null
  tags: string[]
  linkedEntryIds: string[]
  guildLinks: BosGuildLink[]
  attachments: BosEntryAttachment[]
  createdAt: string
  updatedAt: string
}

export interface PrivacyLockConfig {
  lockEnabled: boolean
  lockKind: 'pin' | 'passphrase' | null
  lockSalt: string | null
  lockHash: string | null
  lockIterations: number | null
  lockScope: 'book_of_shadows_and_sanctuary' | 'whole_community_app'
  lockAfterMinutes: 0 | 1 | 5 | 15 | 30
}

export const DEFAULT_PRIVACY_LOCK: PrivacyLockConfig = {
  lockEnabled: false,
  lockKind: null,
  lockSalt: null,
  lockHash: null,
  lockIterations: null,
  lockScope: 'book_of_shadows_and_sanctuary',
  lockAfterMinutes: 5,
}

// ---------- Demo in-memory state (used only when dataSource() === 'mock') ----------

interface DemoBosState {
  prefs: MemberPreferences
  locale: MemberLocale
  sections: BosSection[]
  entries: BosFullEntry[]
  uploads: (MemberUploadItem & { bytes?: Uint8Array })[]
  lock: PrivacyLockConfig
}

const g = globalThis as unknown as { __pdBosStage2?: DemoBosState }

function demoBos(): DemoBosState {
  if (!g.__pdBosStage2) {
    const now = new Date().toISOString()
    const sections: BosSection[] = STARTER_SECTIONS.map(s => ({
      id: 'sec-' + s.starterKey,
      starterKey: s.starterKey,
      name: s.name,
      icon: s.icon,
      colorToken: s.colorToken,
      sortOrder: s.sortOrder,
      archivedAt: null,
    }))
    g.__pdBosStage2 = {
      prefs: { ...DEFAULT_MEMBER_PREFERENCES },
      locale: { ...DEFAULT_MEMBER_LOCALE },
      sections,
      entries: [
        {
          id: 'bos-demo-1',
          title: 'Solstice Eve Candle & Mugwort Tea',
          body: '## Quiet vigil before the longest night\n\nLit a single beeswax candle on the hearth and steeped **mugwort** and **rosemary** while reviewing notes from the past cycle.\n\n- Cleared the altar cloth\n- Set intentions for patience through winter',
          entryType: 'sabbat',
          sectionId: sections[0].id,
          wheelDay: 'Supernatural Saturday',
          bodyFormat: 'markdown',
          pinned: true,
          moonPhase: 'Waxing Gibbous',
          moonIllumination: 83,
          entryDate: '2026-12-19',
          tags: ['yule', 'solstice', 'tea'],
          linkedEntryIds: ['plant--mugwort'],
          guildLinks: [],
          attachments: [],
          createdAt: now,
          updatedAt: now,
        },
      ],
      uploads: [],
      lock: { ...DEFAULT_PRIVACY_LOCK },
    }
  }
  return g.__pdBosStage2
}

// ---------- M06: member_preferences ----------

export async function getMemberPreferences(): Promise<MemberPreferences> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ...DEFAULT_MEMBER_PREFERENCES }
  if (dataSource() === 'mock') return { ...demoBos().prefs }

  const sb = await createServerSupabase()
  if (!sb) return { ...DEFAULT_MEMBER_PREFERENCES }
  const { data } = await sb
    .from('member_preferences')
    .select(
      'experience_mode, experience_chosen_at, bos_title, bos_subtitle, bos_theme, apply_theme_globally, bos_font, bos_text_size, bos_cover_upload_id, bos_banner_upload_id, reduce_motion, auto_stamp_moon, auto_stamp_wheel, path_tags, pinned_guilds, seasonal_sabbats, seasonal_lunar, seasonal_local, seasonal_personal, first_week_progress, first_week_dismissed, home_layout, home_layout_custom'
    )
    .maybeSingle()

  if (!data) return { ...DEFAULT_MEMBER_PREFERENCES }
  return {
    experienceMode: (data.experience_mode in EXPERIENCE_MODES ? data.experience_mode : 'practitioner') as ExperienceMode,
    experienceChosenAt: data.experience_chosen_at ?? null,
    bosTitle: data.bos_title || 'Book of Shadows',
    bosSubtitle: data.bos_subtitle ?? null,
    bosTheme: (data.bos_theme in BOS_THEMES ? data.bos_theme : 'candlelit_parchment') as BosThemeKey,
    applyThemeGlobally: !!data.apply_theme_globally,
    bosFont: (data.bos_font in BOS_FONTS ? data.bos_font : 'serif') as BosFontKey,
    bosTextSize: (data.bos_text_size in BOS_TEXT_SIZES ? data.bos_text_size : 'm') as BosTextSize,
    bosCoverUploadId: data.bos_cover_upload_id ?? null,
    bosBannerUploadId: data.bos_banner_upload_id ?? null,
    reduceMotion: !!data.reduce_motion,
    autoStampMoon: data.auto_stamp_moon !== false,
    autoStampWheel: !!data.auto_stamp_wheel,
    pathTags: Array.isArray(data.path_tags) ? data.path_tags : [],
    pinnedGuilds: Array.isArray(data.pinned_guilds) ? data.pinned_guilds : [],
    seasonalSabbats: data.seasonal_sabbats !== false,
    seasonalLunar: data.seasonal_lunar !== false,
    seasonalLocal: !!data.seasonal_local,
    seasonalPersonal: data.seasonal_personal !== false,
    firstWeekProgress: (data.first_week_progress && typeof data.first_week_progress === 'object') ? data.first_week_progress : {},
    firstWeekDismissed: !!data.first_week_dismissed,
    homeLayout: Array.isArray(data.home_layout) && data.home_layout.length > 0
      ? (data.home_layout.filter((k: unknown): k is HomeModuleKey => typeof k === 'string' && k in HOME_MODULES))
      : [...DEFAULT_HOME_LAYOUT],
    homeLayoutCustom: !!data.home_layout_custom,
  }
}

export async function saveMemberPreferences(
  input: Partial<MemberPreferences>
): Promise<{ ok: true } | { ok: false; message: string }> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ok: false, message: 'Sign in as a community member to save preferences.' }

  const cur = await getMemberPreferences()
  const experienceMode: ExperienceMode =
    input.experienceMode && input.experienceMode in EXPERIENCE_MODES ? input.experienceMode : cur.experienceMode
  const bosTitle = (input.bosTitle !== undefined ? input.bosTitle : cur.bosTitle).trim().slice(0, 60) || 'Book of Shadows'
  const bosSubtitleRaw = input.bosSubtitle !== undefined ? input.bosSubtitle : cur.bosSubtitle
  const bosSubtitle = bosSubtitleRaw?.trim() ? bosSubtitleRaw.trim().slice(0, 120) : null
  const bosTheme: BosThemeKey =
    input.bosTheme && input.bosTheme in BOS_THEMES ? input.bosTheme : cur.bosTheme
  const bosFont: BosFontKey =
    input.bosFont && input.bosFont in BOS_FONTS ? input.bosFont : cur.bosFont
  const bosTextSize: BosTextSize =
    input.bosTextSize && input.bosTextSize in BOS_TEXT_SIZES ? input.bosTextSize : cur.bosTextSize
  const pathTags = (input.pathTags ?? cur.pathTags)
    .map(t => t.trim().slice(0, 40))
    .filter(Boolean)
    .slice(0, 21)
  const pinnedGuilds = (input.pinnedGuilds ?? cur.pinnedGuilds)
    .map(g => g.trim())
    .filter(g => /^guild--[a-z0-9-]{1,60}$/.test(g) || /^guilds-[a-z0-9-]{1,60}$/.test(g))
    .slice(0, 4)

  const next: MemberPreferences = {
    ...cur,
    ...input,
    experienceMode,
    experienceChosenAt: input.experienceMode ? new Date().toISOString() : cur.experienceChosenAt,
    bosTitle,
    bosSubtitle,
    bosTheme,
    bosFont,
    bosTextSize,
    pathTags,
    pinnedGuilds,
  }

  if (dataSource() === 'mock') {
    demoBos().prefs = next
    return { ok: true }
  }

  const sb = await createServerSupabase()
  if (!sb) return { ok: false, message: 'We couldn’t reach our community records just now. Please try again in a moment.' }
  const { error } = await sb.from('member_preferences').upsert({
    experience_mode: next.experienceMode,
    experience_chosen_at: next.experienceChosenAt,
    bos_title: next.bosTitle,
    bos_subtitle: next.bosSubtitle,
    bos_theme: next.bosTheme,
    apply_theme_globally: next.applyThemeGlobally,
    bos_font: next.bosFont,
    bos_text_size: next.bosTextSize,
    reduce_motion: next.reduceMotion,
    auto_stamp_moon: next.autoStampMoon,
    auto_stamp_wheel: next.autoStampWheel,
    path_tags: next.pathTags,
    pinned_guilds: next.pinnedGuilds,
    seasonal_sabbats: next.seasonalSabbats,
    seasonal_lunar: next.seasonalLunar,
    seasonal_local: next.seasonalLocal,
    seasonal_personal: next.seasonalPersonal,
    first_week_progress: next.firstWeekProgress,
    first_week_dismissed: next.firstWeekDismissed,
    home_layout: next.homeLayout,
    home_layout_custom: next.homeLayoutCustom,
  }, { onConflict: 'user_id' })
  if (error) return { ok: false, message: error.message }
  return { ok: true }
}

// ---------- M05: community_member_locale ----------

export async function getMemberLocale(): Promise<MemberLocale> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ...DEFAULT_MEMBER_LOCALE }
  if (dataSource() === 'mock') return { ...demoBos().locale }

  const sb = await createServerSupabase()
  if (!sb) return { ...DEFAULT_MEMBER_LOCALE }
  const { data } = await sb
    .from('community_member_locale')
    .select('postal_code, state_code, usda_zone, bioregion, timezone, use_for_map, updated_at')
    .maybeSingle()
  if (!data) return { ...DEFAULT_MEMBER_LOCALE }
  return {
    postalCode: data.postal_code ?? null,
    stateCode: data.state_code ?? null,
    usdaZone: data.usda_zone ?? null,
    bioregion: (data.bioregion ?? null) as BioregionKey | null,
    timezone: data.timezone ?? 'America/Detroit',
    useForMap: data.use_for_map !== false,
    updatedAt: data.updated_at ?? null,
  }
}

export async function saveMemberLocale(input: {
  postalCode?: string
  stateCode?: string
  usdaZone?: string
  bioregion?: string
  timezone?: string
  useForMap?: boolean
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ok: false, message: 'Sign in as a community member.' }

  const postal = (input.postalCode ?? '').trim()
  if (postal && !/^[0-9]{5}$/.test(postal)) return { ok: false, message: 'ZIP code must be 5 digits (or leave blank).' }
  const state = (input.stateCode ?? '').trim().toUpperCase()
  if (state && !/^[A-Z]{2}$/.test(state)) return { ok: false, message: 'State code must be 2 letters like MI (or leave blank).' }
  const zone = (input.usdaZone ?? '').trim().toLowerCase()
  if (zone && !/^(1[0-3]|[1-9])[ab]?$/.test(zone)) return { ok: false, message: 'Invalid USDA hardiness zone.' }
  const validBios = new Set(BIOREGIONS.map(b => b.key))
  const bio = (input.bioregion ?? '').trim()
  if (bio && !validBios.has(bio as BioregionKey)) return { ok: false, message: 'Invalid bioregion.' }
  const tz = (input.timezone ?? '').trim().slice(0, 64) || null

  const row: MemberLocale = {
    postalCode: postal || null,
    stateCode: state || null,
    usdaZone: zone || null,
    bioregion: (bio || null) as BioregionKey | null,
    timezone: tz,
    useForMap: input.useForMap !== false,
    updatedAt: new Date().toISOString(),
  }

  if (dataSource() === 'mock') {
    demoBos().locale = row
    return { ok: true }
  }

  const sb = await createServerSupabase()
  if (!sb) return { ok: false, message: 'We couldn’t reach our community records just now. Please try again in a moment.' }
  const { error } = await sb.from('community_member_locale').upsert({
    postal_code: row.postalCode,
    state_code: row.stateCode,
    usda_zone: row.usdaZone,
    bioregion: row.bioregion,
    timezone: row.timezone,
    use_for_map: row.useForMap,
  }, { onConflict: 'user_id' })
  if (error) return { ok: false, message: error.message }
  return { ok: true }
}

export async function clearMemberLocale(): Promise<void> {
  const v = await getViewer()
  if (!canUseCodex(v)) return
  if (dataSource() === 'mock') {
    demoBos().locale = { ...DEFAULT_MEMBER_LOCALE }
    return
  }
  const sb = await createServerSupabase()
  if (!sb) return
  await sb.from('community_member_locale').delete().neq('user_id', '00000000-0000-0000-0000-000000000000')
}

// ---------- M06: bos_sections ----------

export async function listBosSections(includeArchived = false): Promise<BosSection[]> {
  const v = await getViewer()
  if (!canUseCodex(v)) return []
  if (dataSource() === 'mock') {
    const list = demoBos().sections.slice().sort((a, b) => a.sortOrder - b.sortOrder)
    return includeArchived ? list : list.filter(s => !s.archivedAt)
  }

  const sb = await createServerSupabase()
  if (!sb) return []
  const { data } = await sb
    .from('bos_sections')
    .select('id, starter_key, name, icon, color_token, sort_order, archived_at')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true })

  let rows = data ?? []
  // Lazily create starter sections the first time a member opens their Book of Shadows
  if (rows.length === 0) {
    const inserted = await sb
      .from('bos_sections')
      .insert(
        STARTER_SECTIONS.map(s => ({
          starter_key: s.starterKey,
          name: s.name,
          icon: s.icon,
          color_token: s.colorToken,
          sort_order: s.sortOrder,
        }))
      )
      .select('id, starter_key, name, icon, color_token, sort_order, archived_at')
      .order('sort_order', { ascending: true })
    if (inserted.data) rows = inserted.data
  }

  const mapped: BosSection[] = rows.map(r => ({
    id: r.id,
    starterKey: r.starter_key ?? null,
    name: r.name,
    icon: r.icon || 'book',
    colorToken: (r.color_token || 'parchment') as BosColorToken,
    sortOrder: r.sort_order ?? 0,
    archivedAt: r.archived_at ?? null,
  }))
  return includeArchived ? mapped : mapped.filter(s => !s.archivedAt)
}

export async function createBosSection(input: {
  name: string
  colorToken?: string
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ok: false, message: 'Sign in as a community member.' }
  const name = input.name.trim().slice(0, 60)
  if (!name) return { ok: false, message: 'Give the section a name.' }
  const validColors = new Set<BosColorToken>(['parchment', 'purple', 'moss', 'indigo', 'terracotta', 'silver', 'ember', 'rose'])
  const colorToken: BosColorToken = validColors.has(input.colorToken as BosColorToken) ? (input.colorToken as BosColorToken) : 'parchment'

  const existing = await listBosSections(true)
  if (existing.filter(s => !s.archivedAt).length >= 40) {
    return { ok: false, message: 'You can have up to 40 active sections.' }
  }
  const nextOrder = existing.reduce((max, s) => Math.max(max, s.sortOrder), 0) + 1

  if (dataSource() === 'mock') {
    demoBos().sections.push({
      id: 'sec-' + randomUUID().slice(0, 8),
      starterKey: null,
      name,
      icon: 'book',
      colorToken,
      sortOrder: nextOrder,
      archivedAt: null,
    })
    return { ok: true }
  }

  const sb = await createServerSupabase()
  if (!sb) return { ok: false, message: 'We couldn’t reach our community records just now. Please try again in a moment.' }
  const { error } = await sb.from('bos_sections').insert({
    name,
    color_token: colorToken,
    sort_order: nextOrder,
  })
  if (error) return { ok: false, message: error.message }
  return { ok: true }
}

export async function renameBosSection(id: string, name: string, colorToken?: string): Promise<{ ok: boolean; message?: string }> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ok: false, message: 'Sign in as a community member.' }
  const clean = name.trim().slice(0, 60)
  if (!clean) return { ok: false, message: 'Section name cannot be empty.' }
  const validColors = new Set<BosColorToken>(['parchment', 'purple', 'moss', 'indigo', 'terracotta', 'silver', 'ember', 'rose'])
  const color = colorToken && validColors.has(colorToken as BosColorToken) ? colorToken : undefined

  if (dataSource() === 'mock') {
    const s = demoBos().sections.find(x => x.id === id)
    if (s) { s.name = clean; if (color) s.colorToken = color as BosColorToken }
    return { ok: true }
  }

  const sb = await createServerSupabase()
  if (!sb) return { ok: false, message: 'We couldn’t reach our community records just now. Please try again in a moment.' }
  const patch: Record<string, unknown> = { name: clean }
  if (color) patch.color_token = color
  const { error } = await sb.from('bos_sections').update(patch).eq('id', id)
  if (error) return { ok: false, message: error.message }
  return { ok: true }
}

export async function reorderBosSection(id: string, direction: 'up' | 'down'): Promise<void> {
  const sections = await listBosSections(false)
  const idx = sections.findIndex(s => s.id === id)
  if (idx < 0) return
  const swapIdx = direction === 'up' ? idx - 1 : idx + 1
  if (swapIdx < 0 || swapIdx >= sections.length) return

  const a = sections[idx]
  const b = sections[swapIdx]
  if (dataSource() === 'mock') {
    const tmp = a.sortOrder
    a.sortOrder = b.sortOrder
    b.sortOrder = tmp
    return
  }
  const sb = await createServerSupabase()
  if (!sb) return
  await Promise.all([
    sb.from('bos_sections').update({ sort_order: b.sortOrder }).eq('id', a.id),
    sb.from('bos_sections').update({ sort_order: a.sortOrder }).eq('id', b.id),
  ])
}

export async function toggleArchiveBosSection(id: string, archive: boolean): Promise<void> {
  const v = await getViewer()
  if (!canUseCodex(v)) return
  if (dataSource() === 'mock') {
    const s = demoBos().sections.find(x => x.id === id)
    if (s) s.archivedAt = archive ? new Date().toISOString() : null
    return
  }
  const sb = await createServerSupabase()
  if (!sb) return
  await sb.from('bos_sections').update({ archived_at: archive ? new Date().toISOString() : null }).eq('id', id)
}

export async function deleteBosSection(id: string): Promise<void> {
  const v = await getViewer()
  if (!canUseCodex(v)) return
  if (dataSource() === 'mock') {
    demoBos().sections = demoBos().sections.filter(s => !(s.id === id && !s.starterKey))
    for (const e of demoBos().entries) if (e.sectionId === id) e.sectionId = null
    return
  }
  const sb = await createServerSupabase()
  if (!sb) return
  // Custom sections only; entries move to Unsorted via ON DELETE SET NULL
  await sb.from('bos_sections').delete().eq('id', id).is('starter_key', null)
}

// ---------- M06: Book of Shadows Entries (extended journal_entries) ----------

export async function listBosEntries(filters?: {
  q?: string
  sectionId?: string // 'all' | 'unsorted' | uuid
  type?: string
  moonPhase?: string
  tag?: string
  pinnedOnly?: boolean
}): Promise<BosFullEntry[]> {
  const v = await getViewer()
  if (!canUseCodex(v)) return []

  const filterList = (list: BosFullEntry[]) => {
    const q = (filters?.q ?? '').trim().toLowerCase()
    const tag = (filters?.tag ?? '').trim().toLowerCase()
    return list
      .filter(e => {
        if (filters?.sectionId && filters.sectionId !== 'all') {
          if (filters.sectionId === 'unsorted' && e.sectionId !== null) return false
          if (filters.sectionId !== 'unsorted' && e.sectionId !== filters.sectionId) return false
        }
        if (filters?.type && filters.type !== 'all' && e.entryType !== filters.type) return false
        if (filters?.moonPhase && filters.moonPhase !== 'all' && e.moonPhase !== filters.moonPhase) return false
        if (filters?.pinnedOnly && !e.pinned) return false
        if (tag && !e.tags.some(t => t.toLowerCase() === tag)) return false
        if (q) {
          const hay = ((e.title ?? '') + ' ' + e.body + ' ' + e.tags.join(' ')).toLowerCase()
          if (!hay.includes(q)) return false
        }
        return true
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
        return b.createdAt.localeCompare(a.createdAt)
      })
  }

  if (dataSource() === 'mock') return filterList(demoBos().entries)

  const sb = await createServerSupabase()
  if (!sb) return []
  const { data } = await sb
    .from('journal_entries')
    .select('id, title, body, entry_type, section_id, wheel_day, body_format, pinned, moon_phase, moon_illumination, entry_date, tags, created_at, updated_at')
    .order('pinned', { ascending: false })
    .order('created_at', { ascending: false })

  const rows = data ?? []
  const ids = rows.map(r => r.id)

  const [codexLinksRes, guildLinksRes, attachRes] = ids.length
    ? await Promise.all([
        sb.from('journal_entry_links').select('journal_id, entry_id').in('journal_id', ids),
        sb.from('bos_entry_guild_links').select('journal_id, lesson_id, guild_id').in('journal_id', ids),
        sb.from('bos_entry_uploads')
          .select('journal_id, upload_id, sort_order, caption, member_uploads(id, kind, title, description, alt_text, original_name, mime_type, byte_size, status, created_at)')
          .in('journal_id', ids)
          .order('sort_order', { ascending: true }),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }]

  const codexMap = new Map<string, string[]>()
  for (const l of codexLinksRes.data ?? []) {
    const arr = codexMap.get(l.journal_id) ?? []
    arr.push(l.entry_id)
    codexMap.set(l.journal_id, arr)
  }

  const guildMap = new Map<string, BosGuildLink[]>()
  for (const l of guildLinksRes.data ?? []) {
    const arr = guildMap.get(l.journal_id) ?? []
    arr.push({ lessonId: l.lesson_id, guildId: l.guild_id })
    guildMap.set(l.journal_id, arr)
  }

  const attachMap = new Map<string, BosEntryAttachment[]>()
  for (const a of (attachRes.data ?? []) as unknown as {
    journal_id: string
    upload_id: string
    sort_order: number
    caption: string | null
    member_uploads: {
      id: string
      kind: MemberUploadItem['kind']
      title: string | null
      description: string | null
      alt_text: string | null
      original_name: string | null
      mime_type: string | null
      byte_size: number | null
      status: MemberUploadItem['status']
      created_at: string
    } | null
  }[]) {
    if (!a.member_uploads || a.member_uploads.status !== 'ready') continue
    const arr = attachMap.get(a.journal_id) ?? []
    arr.push({
      uploadId: a.upload_id,
      caption: a.caption,
      sortOrder: a.sort_order ?? 0,
      upload: {
        id: a.member_uploads.id,
        kind: a.member_uploads.kind,
        title: a.member_uploads.title,
        description: a.member_uploads.description,
        altText: a.member_uploads.alt_text,
        originalName: a.member_uploads.original_name,
        mimeType: a.member_uploads.mime_type,
        byteSize: Number(a.member_uploads.byte_size ?? 0),
        status: a.member_uploads.status,
        createdAt: a.member_uploads.created_at,
      },
    })
    attachMap.set(a.journal_id, arr)
  }

  const mapped: BosFullEntry[] = rows.map(r => ({
    id: r.id,
    title: r.title,
    body: r.body,
    entryType: (r.entry_type ?? 'note') as JournalEntryType,
    sectionId: r.section_id ?? null,
    wheelDay: (r.wheel_day ?? null) as WheelDay | null,
    bodyFormat: (r.body_format === 'plain' ? 'plain' : 'markdown'),
    pinned: !!r.pinned,
    moonPhase: r.moon_phase ?? null,
    moonIllumination: r.moon_illumination ?? null,
    entryDate: r.entry_date ?? null,
    tags: Array.isArray(r.tags) ? r.tags : [],
    linkedEntryIds: codexMap.get(r.id) ?? [],
    guildLinks: guildMap.get(r.id) ?? [],
    attachments: attachMap.get(r.id) ?? [],
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }))

  return filterList(mapped)
}

export async function upsertBosEntry(input: {
  id?: string
  title?: string
  body: string
  entryType?: string
  sectionId?: string | null
  wheelDay?: string | null
  bodyFormat?: 'plain' | 'markdown'
  pinned?: boolean
  moonPhase?: string
  moonIllumination?: number | null
  entryDate?: string
  tagsRaw?: string
  linkedEntryIds?: string[]
  guildId?: string
  uploadIds?: string[]
  baseUpdatedAt?: string | null
}): Promise<
  | { ok: true; id: string; updatedAt: string }
  | { ok: false; conflict: true; serverUpdatedAt: string; message: string }
  | { ok: false; conflict?: false; message: string }
> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ok: false, message: 'Sign in as a community member to save Book of Shadows entries.' }

  const body = input.body.trim()
  if (!body) return { ok: false, message: 'Write something before saving.' }
  if (body.length > 100000) return { ok: false, message: 'Entry exceeds the 100,000-character limit.' }

  const title = input.title?.trim() ? input.title.trim().slice(0, 200) : null
  const validTypes = new Set<JournalEntryType>(['ritual', 'tarot', 'dream', 'sabbat', 'study', 'note'])
  const entryType: JournalEntryType = validTypes.has(input.entryType as JournalEntryType) ? (input.entryType as JournalEntryType) : 'note'

  const sky = getSkySnapshot()
  const moonPhase = input.moonPhase === '' ? null : ((input.moonPhase as MoonPhaseName) || sky.moon.phase)
  const moonIllumination = input.moonPhase === '' ? null : (typeof input.moonIllumination === 'number' ? input.moonIllumination : sky.moon.illuminationPct)
  const entryDate = input.entryDate && /^d{4}-d{2}-d{2}$/.test(input.entryDate) ? input.entryDate : sky.localDate
  const wheelDay: WheelDay | null =
    input.wheelDay === ''
      ? null
      : WHEEL_DAYS.includes(input.wheelDay as WheelDay)
        ? (input.wheelDay as WheelDay)
        : wheelDayForDate()
  const bodyFormat: 'plain' | 'markdown' = input.bodyFormat === 'plain' ? 'plain' : 'markdown'
  const pinned = !!input.pinned
  const sectionId = input.sectionId && input.sectionId !== 'unsorted' ? input.sectionId : null
  const tags = (input.tagsRaw ?? '')
    .split(',')
    .map(t => t.trim().toLowerCase().slice(0, 40))
    .filter(Boolean)
    .slice(0, 12)
  const linkedEntryIds = (input.linkedEntryIds ?? [])
    .map(s => s.trim())
    .filter(s => /^[a-z-]+--[a-z0-9-]{1,120}$/.test(s))
    .slice(0, 10)
  const uploadIds = (input.uploadIds ?? []).filter(u => /^[0-9a-f-]{36}$/i.test(u)).slice(0, 10)

  const entryId = input.id && /^[0-9a-f-]{36}$/i.test(input.id) ? input.id : randomUUID()

  if (dataSource() === 'mock') {
    const now = new Date().toISOString()
    const existingIdx = demoBos().entries.findIndex(e => e.id === entryId)
    if (existingIdx >= 0 && input.baseUpdatedAt && demoBos().entries[existingIdx].updatedAt > input.baseUpdatedAt) {
      return { ok: false, conflict: true, serverUpdatedAt: demoBos().entries[existingIdx].updatedAt, message: 'Server version is newer.' }
    }
    const attachments: BosEntryAttachment[] = []
    uploadIds.forEach((uid, idx) => {
      const up = demoBos().uploads.find(u => u.id === uid)
      if (up) attachments.push({ uploadId: uid, caption: null, sortOrder: idx, upload: up })
    })
    const item: BosFullEntry = {
      id: entryId,
      title,
      body,
      entryType,
      sectionId,
      wheelDay,
      bodyFormat,
      pinned,
      moonPhase,
      moonIllumination,
      entryDate,
      tags,
      linkedEntryIds,
      guildLinks: input.guildId && /^guild--[a-z0-9-]{1,60}$/.test(input.guildId)
        ? [{ lessonId: randomUUID(), guildId: input.guildId }]
        : [],
      attachments,
      createdAt: existingIdx >= 0 ? demoBos().entries[existingIdx].createdAt : now,
      updatedAt: now,
    }
    if (existingIdx >= 0) demoBos().entries[existingIdx] = item
    else demoBos().entries.unshift(item)
    return { ok: true, id: entryId, updatedAt: now }
  }

  const sb = await createServerSupabase()
  if (!sb) return { ok: false, message: 'We couldn’t reach our community records just now. Please try again in a moment.' }

  // Conflict check for offline draft updates
  if (input.id && input.baseUpdatedAt) {
    const { data: existing } = await sb
      .from('journal_entries')
      .select('updated_at')
      .eq('id', entryId)
      .maybeSingle()
    if (existing && existing.updated_at > input.baseUpdatedAt) {
      return { ok: false, conflict: true, serverUpdatedAt: existing.updated_at, message: 'A newer version exists on the server.' }
    }
  }

  const { data: saved, error } = await sb
    .from('journal_entries')
    .upsert({
      id: entryId,
      title,
      body,
      entry_type: entryType,
      section_id: sectionId,
      wheel_day: wheelDay,
      body_format: bodyFormat,
      pinned,
      moon_phase: moonPhase,
      moon_illumination: moonIllumination,
      entry_date: entryDate,
      tags,
    }, { onConflict: 'id' })
    .select('id, updated_at')
    .single()

  if (error || !saved) return { ok: false, message: error?.message ?? 'Could not save entry.' }

  if (linkedEntryIds.length) {
    await sb.from('journal_entry_links').upsert(
      linkedEntryIds.map(entry_id => ({ journal_id: saved.id, entry_id })),
      { onConflict: 'journal_id,entry_id' }
    )
  }

  if (input.guildId && /^guild--[a-z0-9-]{1,60}$/.test(input.guildId)) {
    await sb.from('bos_entry_guild_links').insert({
      journal_id: saved.id,
      lesson_id: randomUUID(),
      guild_id: input.guildId,
    })
  }

  if (uploadIds.length) {
    await sb.from('bos_entry_uploads').upsert(
      uploadIds.map((upload_id, sort_order) => ({ journal_id: saved.id, upload_id, sort_order })),
      { onConflict: 'journal_id,upload_id' }
    )
  }

  return { ok: true, id: saved.id, updatedAt: saved.updated_at }
}

export async function toggleBosEntryPin(id: string, pinned: boolean): Promise<void> {
  const v = await getViewer()
  if (!canUseCodex(v)) return
  if (dataSource() === 'mock') {
    const e = demoBos().entries.find(x => x.id === id)
    if (e) e.pinned = pinned
    return
  }
  const sb = await createServerSupabase()
  if (!sb) return
  await sb.from('journal_entries').update({ pinned }).eq('id', id)
}

export async function deleteBosEntry(id: string): Promise<void> {
  const v = await getViewer()
  if (!canUseCodex(v)) return
  if (dataSource() === 'mock') {
    demoBos().entries = demoBos().entries.filter(x => x.id !== id)
    return
  }
  const sb = await createServerSupabase()
  if (!sb) return
  await sb.from('journal_entries').delete().eq('id', id)
}

// ---------- M06: Member Uploads (private member-work bucket, EXIF stripping, <= 5 min signed URLs) ----------

export async function listMemberUploads(): Promise<{ uploads: MemberUploadItem[]; usedBytes: number; quotaBytes: number }> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { uploads: [], usedBytes: 0, quotaBytes: MAX_MEMBER_QUOTA_BYTES }
  if (dataSource() === 'mock') {
    const list = demoBos().uploads.filter(u => u.status === 'ready')
    const usedBytes = list.reduce((sum, u) => sum + u.byteSize, 0)
    return { uploads: list, usedBytes, quotaBytes: MAX_MEMBER_QUOTA_BYTES }
  }

  const sb = await createServerSupabase()
  if (!sb) return { uploads: [], usedBytes: 0, quotaBytes: MAX_MEMBER_QUOTA_BYTES }
  const { data } = await sb
    .from('member_uploads')
    .select('id, kind, title, description, alt_text, original_name, mime_type, byte_size, status, created_at')
    .eq('status', 'ready')
    .order('created_at', { ascending: false })
    .limit(100)

  const uploads: MemberUploadItem[] = (data ?? []).map(r => ({
    id: r.id,
    kind: r.kind as MemberUploadItem['kind'],
    title: r.title,
    description: r.description,
    altText: r.alt_text,
    originalName: r.original_name,
    mimeType: r.mime_type,
    byteSize: Number(r.byte_size ?? 0),
    status: r.status as MemberUploadItem['status'],
    createdAt: r.created_at,
  }))
  const usedBytes = uploads.reduce((sum, u) => sum + u.byteSize, 0)
  return { uploads, usedBytes, quotaBytes: MAX_MEMBER_QUOTA_BYTES }
}

export async function createAndStoreMemberUpload(input: {
  bytes: Uint8Array
  originalName: string
  title?: string
  altText?: string
  journalId?: string
}): Promise<
  | { ok: true; upload: MemberUploadItem; exifStripped: boolean }
  | { ok: false; status: number; message: string }
> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ok: false, status: 401, message: 'Sign in as a community member to upload work.' }

  const processed = processUploadedBytes(input.bytes)
  if (!processed.ok) return { ok: false, status: 400, message: processed.message }

  const { sniffed, cleaned, exifStripped } = processed
  const uploadId = randomUUID()
  const safeName = sanitizeFilename(input.originalName, sniffed.ext)
  const title = input.title?.trim() ? input.title.trim().slice(0, 200) : safeName
  const altText = input.altText?.trim() ? input.altText.trim().slice(0, 300) : null

  if (dataSource() === 'mock') {
    const item: MemberUploadItem & { bytes?: Uint8Array } = {
      id: uploadId,
      kind: sniffed.kind,
      title,
      description: null,
      altText,
      originalName: input.originalName.slice(0, 255),
      mimeType: sniffed.mime,
      byteSize: cleaned.length,
      status: 'ready',
      createdAt: new Date().toISOString(),
      bytes: cleaned,
    }
    demoBos().uploads.unshift(item)
    if (input.journalId) {
      const entry = demoBos().entries.find(e => e.id === input.journalId)
      if (entry) {
        entry.attachments.push({ uploadId, caption: null, sortOrder: entry.attachments.length, upload: item })
      }
    }
    return { ok: true, upload: item, exifStripped }
  }

  const sb = await createServerSupabase()
  if (!sb) return { ok: false, status: 500, message: 'We couldn’t reach our community records just now. Please try again in a moment.' }
  const { data: authData } = await sb.auth.getUser()
  const userId = authData.user?.id
  if (!userId) return { ok: false, status: 401, message: 'Session expired. Please sign in again.' }

  const storagePath = userId + '/' + uploadId + '/' + safeName

  // 1. Insert metadata row via RLS-bound client (enforces 1 GB quota + 60/day rate limit + community role)
  const { data: row, error: insertErr } = await sb
    .from('member_uploads')
    .insert({
      id: uploadId,
      kind: sniffed.kind,
      title,
      alt_text: altText,
      original_name: input.originalName.slice(0, 255),
      storage_path: storagePath,
      mime_type: sniffed.mime,
      byte_size: cleaned.length,
      status: 'pending',
    })
    .select('id, kind, title, description, alt_text, original_name, mime_type, byte_size, status, created_at')
    .single()

  if (insertErr || !row) {
    return { ok: false, status: 400, message: insertErr?.message ?? 'Could not record upload.' }
  }

  // 2. Upload EXIF-stripped bytes into private member-work bucket under caller's folder
  const { error: upErr } = await sb.storage.from('member-work').upload(storagePath, cleaned, {
    contentType: sniffed.mime,
    upsert: false,
  })
  if (upErr) {
    await sb.from('member_uploads').update({ status: 'rejected', reject_reason: upErr.message }).eq('id', uploadId)
    return { ok: false, status: 500, message: 'Storage upload failed: ' + upErr.message }
  }

  // 3. Mark ready & optionally attach to BoS entry
  await sb.from('member_uploads').update({ status: 'ready' }).eq('id', uploadId)
  if (input.journalId && /^[0-9a-f-]{36}$/i.test(input.journalId)) {
    await sb.from('bos_entry_uploads').upsert(
      { journal_id: input.journalId, upload_id: uploadId, sort_order: 0 },
      { onConflict: 'journal_id,upload_id' }
    )
  }

  return {
    ok: true,
    exifStripped,
    upload: {
      id: row.id,
      kind: row.kind as MemberUploadItem['kind'],
      title: row.title,
      description: row.description,
      altText: row.alt_text,
      originalName: row.original_name,
      mimeType: row.mime_type,
      byteSize: Number(row.byte_size ?? cleaned.length),
      status: 'ready',
      createdAt: row.created_at,
    },
  }
}

export async function getUploadForServing(uploadId: string): Promise<
  | { ok: true; signedUrl?: string; bytes?: Uint8Array; mime: string; filename: string; asAttachment: boolean }
  | { ok: false; status: number; message: string }
> {
  const v = await getViewer()
  if (v.kind === 'signed_out') return { ok: false, status: 401, message: 'Sign in to access this file.' }
  const isAdmin = v.kind === 'member' && v.role === 'admin'
  if (!canUseCodex(v) && !isAdmin) {
    return { ok: false, status: 403, message: 'Access denied.' }
  }

  if (dataSource() === 'mock') {
    const up = demoBos().uploads.find(u => u.id === uploadId && u.status === 'ready')
    if (!up || !up.bytes) return { ok: false, status: 404, message: 'We couldn’t find that file. Please go back and try again.' }
    return {
      ok: true,
      bytes: up.bytes,
      mime: up.mimeType ?? 'application/octet-stream',
      filename: up.originalName ?? 'upload',
      asAttachment: up.kind === 'pdf',
    }
  }

  // Check access using the CALLER'S RLS-bound Supabase client (owner OR active share)
  const sb = await createServerSupabase()
  if (!sb) return { ok: false, status: 500, message: 'We couldn’t reach our community records just now. Please try again in a moment.' }
  const { data: row } = await sb
    .from('member_uploads')
    .select('id, kind, storage_path, mime_type, original_name, status')
    .eq('id', uploadId)
    .eq('status', 'ready')
    .maybeSingle()

  if (!row || !row.storage_path) {
    return { ok: false, status: 404, message: 'File not found or you do not have permission to view it.' }
  }

  // Mint short-lived signed URL (<= 5 minutes = 300s) using service client ONLY after RLS check succeeded
  const svc = createServiceSupabase()
  const signer = svc ?? sb
  const asAttachment = row.kind === 'pdf'
  const { data: signed, error } = await signer.storage
    .from('member-work')
    .createSignedUrl(row.storage_path, 300, asAttachment ? { download: row.original_name || 'document.pdf' } : undefined)

  if (error || !signed?.signedUrl) {
    return { ok: false, status: 500, message: 'Could not generate temporary file link.' }
  }
  return {
    ok: true,
    signedUrl: signed.signedUrl,
    mime: row.mime_type ?? 'application/octet-stream',
    filename: row.original_name ?? 'upload',
    asAttachment,
  }
}

// ---------- M02: App PIN / Passphrase Lock metadata (stored only as PBKDF2 salted hash) ----------

export async function getPrivacyLockSettings(): Promise<PrivacyLockConfig> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ...DEFAULT_PRIVACY_LOCK }
  if (dataSource() === 'mock') return { ...demoBos().lock }

  const sb = await createServerSupabase()
  if (!sb) return { ...DEFAULT_PRIVACY_LOCK }
  const { data } = await sb
    .from('member_privacy_settings')
    .select('lock_enabled, lock_kind, lock_salt, lock_hash, lock_iterations, lock_scope, lock_after_minutes')
    .maybeSingle()
  if (!data) return { ...DEFAULT_PRIVACY_LOCK }
  const mins = Number(data.lock_after_minutes ?? 5)
  const lockAfterMinutes = ([0, 1, 5, 15, 30].includes(mins) ? mins : 5) as PrivacyLockConfig['lockAfterMinutes']
  return {
    lockEnabled: !!data.lock_enabled,
    lockKind: (data.lock_kind === 'pin' || data.lock_kind === 'passphrase') ? data.lock_kind : null,
    lockSalt: data.lock_salt ?? null,
    lockHash: data.lock_hash ?? null,
    lockIterations: data.lock_iterations ?? null,
    lockScope: data.lock_scope === 'whole_community_app' ? 'whole_community_app' : 'book_of_shadows_and_sanctuary',
    lockAfterMinutes,
  }
}

export async function savePrivacyLockMaterial(input: {
  lockKind: 'pin' | 'passphrase'
  lockSalt: string
  lockHash: string
  lockIterations: number
  lockScope: 'book_of_shadows_and_sanctuary' | 'whole_community_app'
  lockAfterMinutes: 0 | 1 | 5 | 15 | 30
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ok: false, message: 'Sign in as a community member.' }
  if (!/^[A-Za-z0-9+/=]{16,64}$/.test(input.lockSalt) || !/^[A-Za-z0-9+/=]{32,128}$/.test(input.lockHash)) {
    return { ok: false, message: 'Invalid lock hash material.' }
  }
  if (input.lockIterations < 100000 || input.lockIterations > 5000000) {
    return { ok: false, message: 'Invalid PBKDF2 iteration count.' }
  }
  const mins = [0, 1, 5, 15, 30].includes(input.lockAfterMinutes) ? input.lockAfterMinutes : 5

  if (dataSource() === 'mock') {
    demoBos().lock = {
      lockEnabled: true,
      lockKind: input.lockKind,
      lockSalt: input.lockSalt,
      lockHash: input.lockHash,
      lockIterations: input.lockIterations,
      lockScope: input.lockScope,
      lockAfterMinutes: mins as PrivacyLockConfig['lockAfterMinutes'],
    }
    return { ok: true }
  }

  const sb = await createServerSupabase()
  if (!sb) return { ok: false, message: 'We couldn’t reach our community records just now. Please try again in a moment.' }
  const { error } = await sb.from('member_privacy_settings').upsert({
    lock_enabled: true,
    lock_kind: input.lockKind,
    lock_salt: input.lockSalt,
    lock_hash: input.lockHash,
    lock_iterations: input.lockIterations,
    lock_scope: input.lockScope,
    lock_after_minutes: mins,
  }, { onConflict: 'user_id' })
  if (error) return { ok: false, message: error.message }
  return { ok: true }
}

export async function clearPrivacyLock(): Promise<{ ok: boolean; message?: string }> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ok: false, message: 'Sign in as a community member.' }
  if (dataSource() === 'mock') {
    demoBos().lock = { ...DEFAULT_PRIVACY_LOCK }
    return { ok: true }
  }
  const sb = await createServerSupabase()
  if (!sb) return { ok: false, message: 'We couldn’t reach our community records just now. Please try again in a moment.' }
  const { error } = await sb.from('member_privacy_settings').upsert({
    lock_enabled: false,
    lock_kind: null,
    lock_salt: null,
    lock_hash: null,
    lock_iterations: null,
  }, { onConflict: 'user_id' })
  if (error) return { ok: false, message: error.message }
  return { ok: true }
}


export async function getMemberUploadBytes(uploadId: string): Promise<
  | { ok: true; bytes: Uint8Array; upload: MemberUploadItem & { storagePath: string } }
  | { ok: false; status: number; message: string }
> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ok: false, status: 401, message: 'Unauthorized' }

  if (dataSource() === 'mock') {
    const item = demoBos().uploads.find(u => u.id === uploadId && u.status === 'ready')
    if (!item || !item.bytes) return { ok: false, status: 404, message: 'We couldn’t find that upload. Please go back and try again.' }
    return {
      ok: true,
      bytes: item.bytes,
      upload: { ...item, storagePath: 'demo/' + item.id + '/' + (item.originalName || 'file') },
    }
  }

  const sb = await createServerSupabase()
  if (!sb) return { ok: false, status: 500, message: 'We couldn’t reach our community records just now. Please try again in a moment.' }
  const { data: authData } = await sb.auth.getUser()
  const userId = authData.user?.id
  if (!userId) return { ok: false, status: 401, message: 'Session expired.' }

  const { data: row } = await sb
    .from('member_uploads')
    .select('id, user_id, kind, title, description, alt_text, original_name, mime_type, byte_size, status, storage_path, created_at')
    .eq('id', uploadId)
    .eq('user_id', userId)
    .eq('status', 'ready')
    .maybeSingle()

  if (!row || !row.storage_path) return { ok: false, status: 404, message: 'We couldn’t find that upload. Please go back and try again.' }

  const svc = createServiceSupabase()
  const client = svc ?? sb
  const { data: blob, error } = await client.storage.from('member-work').download(row.storage_path)
  if (error || !blob) return { ok: false, status: 500, message: error?.message || 'Could not read upload bytes.' }
  const bytes = new Uint8Array(await blob.arrayBuffer())
  return {
    ok: true,
    bytes,
    upload: {
      id: row.id,
      kind: row.kind as MemberUploadItem['kind'],
      title: row.title,
      description: row.description,
      altText: row.alt_text,
      originalName: row.original_name,
      mimeType: row.mime_type,
      byteSize: Number(row.byte_size ?? bytes.length),
      status: row.status as MemberUploadItem['status'],
      createdAt: row.created_at,
      storagePath: row.storage_path,
    },
  }
}

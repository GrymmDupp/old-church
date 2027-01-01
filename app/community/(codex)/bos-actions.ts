'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import {
  saveMemberPreferences,
  saveMemberLocale,
  clearMemberLocale,
  createBosSection,
  renameBosSection,
  reorderBosSection,
  toggleArchiveBosSection,
  deleteBosSection,
  upsertBosEntry,
  toggleBosEntryPin,
  deleteBosEntry,
  getMemberPreferences,
} from '@/lib/data/bos'
import { DEFAULT_HOME_LAYOUT, HOME_MODULES, HOME_BLOCKS, FIRST_WEEK_STEPS, type BosFontKey, type BosTextSize, type BosThemeKey, type ExperienceMode, type HomeModuleKey } from '@/lib/community/bos'

export async function savePracticeSettingsAction(form: FormData) {
  const experienceMode = String(form.get('experienceMode') ?? 'practitioner') as ExperienceMode
  const bosTitle = String(form.get('bosTitle') ?? 'Book of Shadows')
  const bosSubtitle = String(form.get('bosSubtitle') ?? '')
  const bosTheme = String(form.get('bosTheme') ?? 'candlelit_parchment') as BosThemeKey
  const bosFont = String(form.get('bosFont') ?? 'serif') as BosFontKey
  const bosTextSize = String(form.get('bosTextSize') ?? 'm') as BosTextSize
  const applyThemeGlobally = form.get('applyThemeGlobally') === 'on'
  const reduceMotion = form.get('reduceMotion') === 'on'
  const autoStampMoon = form.get('autoStampMoon') === 'on'
  const autoStampWheel = form.get('autoStampWheel') === 'on'
  const seasonalSabbats = form.get('seasonalSabbats') === 'on'
  const seasonalLunar = form.get('seasonalLunar') === 'on'
  const seasonalLocal = form.get('seasonalLocal') === 'on'
  const seasonalPersonal = form.get('seasonalPersonal') === 'on'

  const presetTags = form.getAll('pathTags').map(v => String(v))
  const customTags = String(form.get('customPathTags') ?? '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean)
  const pathTags = Array.from(new Set([...presetTags, ...customTags])).slice(0, 21)
  const pinnedGuilds = form.getAll('pinnedGuilds').map(v => String(v)).slice(0, 4)
  const homeLayoutCustom = form.get('homeLayoutCustom') === 'on'
  const rawHomeModules = form
    .getAll('homeLayout')
    .map(v => String(v))
    .filter((k): k is HomeModuleKey => k in HOME_MODULES)
  const expandedHomeModules = Array.from(new Set(rawHomeModules.flatMap(k => HOME_BLOCKS.find(b => b.key === k)?.legacy ?? [k])))
  const homeLayout: HomeModuleKey[] = expandedHomeModules.length > 0 ? expandedHomeModules : [...DEFAULT_HOME_LAYOUT]

  const r = await saveMemberPreferences({
    experienceMode,
    bosTitle,
    bosSubtitle,
    bosTheme,
    bosFont,
    bosTextSize,
    applyThemeGlobally,
    reduceMotion,
    autoStampMoon,
    autoStampWheel,
    pathTags,
    pinnedGuilds,
    seasonalSabbats,
    seasonalLunar,
    seasonalLocal,
    seasonalPersonal,
    homeLayout,
    homeLayoutCustom,
  })
  revalidatePath('/community')
  revalidatePath('/community/book-of-shadows')
  revalidatePath('/community/settings/practice')
  redirect('/community/settings/practice?' + (r.ok ? 'saved=prefs' : 'error=' + encodeURIComponent(r.message)))
}

export async function saveLocaleAction(form: FormData) {
  const r = await saveMemberLocale({
    postalCode: String(form.get('postalCode') ?? ''),
    stateCode: String(form.get('stateCode') ?? ''),
    usdaZone: String(form.get('usdaZone') ?? ''),
    bioregion: String(form.get('bioregion') ?? ''),
    timezone: String(form.get('timezone') ?? 'America/Detroit'),
    useForMap: form.get('useForMap') === 'on',
  })
  revalidatePath('/community/settings/practice')
  revalidatePath('/community/sky')
  redirect('/community/settings/practice?' + (r.ok ? 'saved=locale' : 'error=' + encodeURIComponent(r.message)))
}

export async function clearLocaleAction() {
  await clearMemberLocale()
  revalidatePath('/community/settings/practice')
  redirect('/community/settings/practice?saved=locale_cleared')
}

export async function saveBosEntryAction(form: FormData) {
  const linkedRaw = String(form.get('linkedEntryIds') ?? '')
  const linkedEntryIds = linkedRaw.split(',').map(s => s.trim()).filter(Boolean)
  const uploadIdsRaw = String(form.get('uploadIds') ?? '')
  const uploadIds = uploadIdsRaw.split(',').map(s => s.trim()).filter(Boolean)
  const illumStr = String(form.get('moonIllumination') ?? '')
  const moonIllumination = illumStr ? Number(illumStr) : null

  const r = await upsertBosEntry({
    title: String(form.get('title') ?? ''),
    body: String(form.get('body') ?? ''),
    entryType: String(form.get('entryType') ?? 'note'),
    sectionId: String(form.get('sectionId') ?? '') || null,
    wheelDay: String(form.get('wheelDay') ?? ''),
    bodyFormat: form.get('bodyFormat') === 'plain' ? 'plain' : 'markdown',
    pinned: form.get('pinned') === 'on',
    moonPhase: String(form.get('moonPhase') ?? ''),
    moonIllumination: Number.isFinite(moonIllumination) ? moonIllumination : null,
    entryDate: String(form.get('entryDate') ?? ''),
    tagsRaw: String(form.get('tags') ?? ''),
    linkedEntryIds,
    guildId: String(form.get('guildId') ?? '') || undefined,
    uploadIds,
  })
  revalidatePath('/community/book-of-shadows')
  redirect('/community/book-of-shadows?' + (r.ok ? 'saved=1' : 'error=' + encodeURIComponent(r.message)))
}

export async function togglePinBosEntryAction(form: FormData) {
  const id = String(form.get('id') ?? '')
  const nextPinned = form.get('pinned') === 'true'
  if (id) await toggleBosEntryPin(id, nextPinned)
  revalidatePath('/community/book-of-shadows')
}

export async function deleteBosEntryAction(form: FormData) {
  const id = String(form.get('id') ?? '')
  if (id) await deleteBosEntry(id)
  revalidatePath('/community/book-of-shadows')
}

export async function createBosSectionAction(form: FormData) {
  const r = await createBosSection({
    name: String(form.get('name') ?? ''),
    colorToken: String(form.get('colorToken') ?? 'parchment'),
  })
  revalidatePath('/community/book-of-shadows')
  if (!r.ok) redirect('/community/book-of-shadows?error=' + encodeURIComponent(r.message))
}

export async function renameBosSectionAction(form: FormData) {
  const id = String(form.get('id') ?? '')
  const name = String(form.get('name') ?? '')
  const colorToken = String(form.get('colorToken') ?? '') || undefined
  if (id) await renameBosSection(id, name, colorToken)
  revalidatePath('/community/book-of-shadows')
}

export async function reorderBosSectionAction(form: FormData) {
  const id = String(form.get('id') ?? '')
  const dir = form.get('direction') === 'down' ? 'down' : 'up'
  if (id) await reorderBosSection(id, dir)
  revalidatePath('/community/book-of-shadows')
}

export async function archiveBosSectionAction(form: FormData) {
  const id = String(form.get('id') ?? '')
  const archive = form.get('archive') === 'true'
  if (id) await toggleArchiveBosSection(id, archive)
  revalidatePath('/community/book-of-shadows')
}

export async function deleteBosSectionAction(form: FormData) {
  const id = String(form.get('id') ?? '')
  if (id) await deleteBosSection(id)
  revalidatePath('/community/book-of-shadows')
}

export async function toggleFirstWeekAction(form: FormData) {
  const step = String(form.get('step') ?? '')
  const dismiss = form.get('dismiss') === 'true'
  const resume = form.get('resume') === 'true'
  const prefs = await getMemberPreferences()
  if (dismiss) {
    await saveMemberPreferences({ firstWeekDismissed: true })
  } else if (resume) {
    await saveMemberPreferences({ firstWeekDismissed: false })
  } else if (FIRST_WEEK_STEPS.some(item => item.key === step)) {
    await saveMemberPreferences({
      firstWeekProgress: { ...prefs.firstWeekProgress, [step]: !prefs.firstWeekProgress[step] },
    })
  }
  revalidatePath('/community')
  revalidatePath('/community/start-here')
}

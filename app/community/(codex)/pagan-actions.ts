'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { cookies } from 'next/headers'
import {
  addBosJournal,
  toggleBookmark,
  lightAltarCandle,
  extinguishAltarCandle,
  reportAltarCandle,
  upsertEventRsvp,
  withdrawEventRsvp,
  savePrivacySettings,
  type BookmarkKind,
  type HomeScreenStyle,
  type RsvpStatus,
} from '@/lib/data/pagan-features'

export async function saveBosJournalAction(form: FormData) {
  const linkedRaw = String(form.get('linkedEntryIds') ?? '')
  const linkedEntryIds = linkedRaw.split(',').map(s => s.trim()).filter(Boolean)
  const illumStr = String(form.get('moonIllumination') ?? '')
  const moonIllumination = illumStr ? Number(illumStr) : null

  const r = await addBosJournal({
    title: String(form.get('title') ?? ''),
    body: String(form.get('body') ?? ''),
    entryType: String(form.get('entryType') ?? 'note'),
    moonPhase: String(form.get('moonPhase') ?? ''),
    moonIllumination: Number.isFinite(moonIllumination) ? moonIllumination : null,
    entryDate: String(form.get('entryDate') ?? ''),
    tagsRaw: String(form.get('tags') ?? ''),
    linkedEntryIds,
  })
  revalidatePath('/community/journal')
  redirect('/community/journal?' + (r.ok ? 'saved=1' : 'error=' + encodeURIComponent(r.message)))
}

export async function toggleBookmarkAction(form: FormData) {
  const kind = String(form.get('targetKind') ?? '') as BookmarkKind
  const targetId = String(form.get('targetId') ?? '')
  const returnTo = String(form.get('returnTo') ?? '/community/journal')
  if (kind === 'codex' || kind === 'guild' || kind === 'zine') {
    await toggleBookmark(kind, targetId)
  }
  revalidatePath(returnTo)
  revalidatePath('/community/journal')
}

export async function lightCandleAction(form: FormData) {
  const r = await lightAltarCandle({
    intentionType: String(form.get('intentionType') ?? 'blessing'),
    candleColor: String(form.get('candleColor') ?? 'white'),
    message: String(form.get('message') ?? ''),
    isAnonymous: form.get('isAnonymous') === 'on',
  })
  revalidatePath('/community/altar')
  redirect('/community/altar?' + (r.ok ? 'lit=1' : 'error=' + encodeURIComponent(r.message)))
}

export async function extinguishCandleAction(form: FormData) {
  const id = String(form.get('id') ?? '')
  if (id) await extinguishAltarCandle(id)
  revalidatePath('/community/altar')
}

export async function reportCandleAction(form: FormData) {
  const id = String(form.get('id') ?? '')
  const reason = String(form.get('reason') ?? '')
  if (id) await reportAltarCandle(id, reason)
  revalidatePath('/community/altar')
  redirect('/community/altar?reported=1')
}

// Append a flag to the query string, keeping any #fragment at the end.
function withRsvpFlag(returnTo: string, flag: string): string {
  const [path, hash] = returnTo.split('#', 2)
  return path + (path.includes('?') ? '&' : '?') + flag + (hash ? '#' + hash : '')
}

export async function saveRsvpAction(form: FormData) {
  const eventId = String(form.get('eventId') ?? '')
  const status = String(form.get('status') ?? 'going') as RsvpStatus
  const returnTo = String(form.get('returnTo') ?? ('/community/events/' + eventId))
  if (status !== 'going' && status !== 'interested' && status !== 'maybe' && status !== 'waitlist') return
  const r = await upsertEventRsvp({
    eventId,
    status: status === 'maybe' ? 'interested' : status,
    guestCount: Number(form.get('guestCount') ?? 0),
    note: String(form.get('note') ?? ''),
    shareName: form.get('shareName') === 'on',
  })
  revalidatePath('/community/events')
  revalidatePath('/community/events/' + eventId)
  revalidatePath('/admin/events')
  revalidatePath('/admin/events/' + eventId)
  const flag = r.ok ? (r.status === 'waitlist' ? 'rsvp=waitlisted' : 'rsvp=saved') : 'rsvpError=' + encodeURIComponent(r.message)
  redirect(withRsvpFlag(returnTo, flag))
}

export async function withdrawRsvpAction(form: FormData) {
  const eventId = String(form.get('eventId') ?? '')
  const returnTo = String(form.get('returnTo') ?? ('/community/events/' + eventId))
  if (eventId) await withdrawEventRsvp(eventId)
  revalidatePath('/community/events')
  revalidatePath('/community/events/' + eventId)
  redirect(withRsvpFlag(returnTo, 'rsvp=withdrawn'))
}

export async function savePrivacyAction(form: FormData) {
  const style = String(form.get('homeScreenStyle') ?? 'purple_door') as HomeScreenStyle
  const r = await savePrivacySettings({
    homeScreenStyle: style,
    neutralInApp: form.get('neutralInApp') === 'on',
    quickHideEnabled: form.get('quickHideEnabled') === 'on',
    autoHideOnBackground: form.get('autoHideOnBackground') === 'on',
    discreetNotifications: form.get('discreetNotifications') === 'on',
  })
  if (r.ok) {
    const cookieStore = cookies()
    cookieStore.set('pd_hs', r.settings.homeScreenStyle, {
      path: '/',
      maxAge: 60 * 60 * 24 * 365,
      sameSite: 'lax',
    })
  }
  revalidatePath('/community/settings/privacy')
  revalidatePath('/community')
  redirect('/community/settings/privacy?' + (r.ok ? 'saved=1' : 'error=' + encodeURIComponent(r.message)))
}

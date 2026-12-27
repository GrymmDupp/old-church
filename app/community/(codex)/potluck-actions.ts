'use server'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { addPotluckDish, updatePotluckDish, removePotluckDish } from '@/lib/data/potluck'

function back(form: FormData, eventId: string): string {
  const r = String(form.get('returnTo') ?? '')
  // Only return to community pages.
  return r.startsWith('/community/') && !r.startsWith('//') ? r : '/community/events/' + eventId + '#potluck'
}

function withFlag(returnTo: string, flag: string): string {
  const [path, hash] = returnTo.split('#', 2)
  return path + (path.includes('?') ? '&' : '?') + flag + (hash ? '#' + hash : '')
}

function done(eventId: string, returnTo: string, r: { ok: true } | { ok: false; message: string }, flag: string): never {
  revalidatePath('/community/events/' + eventId)
  revalidatePath('/community/events')
  revalidatePath('/admin/events')
  redirect(withFlag(returnTo, r.ok ? 'dish=' + flag : 'dishError=' + encodeURIComponent(r.message)))
}

export async function addPotluckDishAction(form: FormData) {
  const eventId = String(form.get('eventId') ?? '')
  const r = await addPotluckDish({
    eventId,
    dishName: String(form.get('dishName') ?? ''),
    category: String(form.get('category') ?? 'other'),
    dietaryNote: String(form.get('dietaryNote') ?? ''),
  })
  done(eventId, back(form, eventId), r, 'added')
}

export async function updatePotluckDishAction(form: FormData) {
  const eventId = String(form.get('eventId') ?? '')
  const r = await updatePotluckDish({
    id: String(form.get('id') ?? ''),
    dishName: String(form.get('dishName') ?? ''),
    category: String(form.get('category') ?? 'other'),
    dietaryNote: String(form.get('dietaryNote') ?? ''),
  })
  done(eventId, back(form, eventId), r, 'updated')
}

export async function removePotluckDishAction(form: FormData) {
  const eventId = String(form.get('eventId') ?? '')
  const r = await removePotluckDish(String(form.get('id') ?? ''))
  done(eventId, back(form, eventId), r, 'removed')
}

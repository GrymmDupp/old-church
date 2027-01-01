'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { addJournal, deleteJournal, joinGuild, leaveGuild } from '@/lib/data/community'
import { postMessage, deleteMessage } from '@/lib/data/chat'

export async function saveJournal(form: FormData) {
  const r = await addJournal(String(form.get('title') ?? ''), String(form.get('body') ?? ''))
  revalidatePath('/community/journal')
  redirect('/community/journal?' + (r.ok ? 'saved=1' : 'error=' + encodeURIComponent(r.message)))
}

export async function removeJournal(form: FormData) {
  await deleteJournal(String(form.get('id') ?? ''))
  revalidatePath('/community/journal')
}

export async function join(form: FormData) {
  const id = String(form.get('guildId') ?? '')
  const result = await joinGuild(id)
  revalidatePath('/community/guilds')
  revalidatePath('/community/guilds/' + id)
  if (id === 'guilds-teen-seekers') revalidatePath('/community/guilds/teen-seekers')
  const rawReturn = String(form.get('returnTo') ?? '')
  const back =
    rawReturn === '/community/guilds' || rawReturn === '/community/guilds/teen-seekers'
      ? rawReturn
      : id === 'guilds-teen-seekers'
        ? '/community/guilds/teen-seekers'
        : '/community/guilds/' + id
  if (!result.ok) redirect(back + '?guildError=' + encodeURIComponent(result.message))
  redirect(back + '?joined=' + encodeURIComponent(id))
}

export async function leave(form: FormData) {
  const id = String(form.get('guildId') ?? '')
  // Leave only this guild; other guild memberships stay.
  await leaveGuild(id || undefined)
  revalidatePath('/community/guilds')
  if (id === 'guilds-teen-seekers') revalidatePath('/community/guilds/teen-seekers')
  const rawReturn = String(form.get('returnTo') ?? '')
  const back =
    rawReturn === '/community/guilds/teen-seekers' || id === 'guilds-teen-seekers'
      ? '/community/guilds/teen-seekers'
      : id
        ? '/community/guilds/' + id
        : '/community/guilds'
  redirect(back)
}

export async function sendChat(form: FormData) {
  const channel = String(form.get('channel') ?? '')
  const r = await postMessage(channel, String(form.get('body') ?? ''))
  revalidatePath('/community/chat/' + channel)
  redirect('/community/chat/' + encodeURIComponent(channel) + (r.ok ? '' : '?error=' + encodeURIComponent(r.message)))
}

export async function removeChat(form: FormData) {
  const channel = String(form.get('channel') ?? '')
  await deleteMessage(String(form.get('id') ?? ''))
  revalidatePath('/community/chat/' + channel)
}

'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { addJournal, deleteJournal, joinGuild, leaveGuild } from '@/lib/data/community'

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
  await joinGuild(id)
  redirect('/community/guilds/' + id)
}

export async function leave() {
  await leaveGuild()
  redirect('/community/guilds')
}

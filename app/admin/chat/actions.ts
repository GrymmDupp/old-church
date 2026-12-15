'use server'
import { revalidatePath } from 'next/cache'
import { adminDeleteMessage } from '@/lib/data/chat'

export async function removeAdminChat(form: FormData) {
  await adminDeleteMessage(String(form.get('id') ?? ''))
  revalidatePath('/admin/chat')
}

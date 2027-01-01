'use server'

import { revalidatePath } from 'next/cache'
import { uploadGuestPhoto } from '@/lib/data/shares'

export async function uploadGuestPhotoAction(token: string, form: FormData) {
  const r = await uploadGuestPhoto(token, form)
  revalidatePath('/guest/' + token)
  return r
}

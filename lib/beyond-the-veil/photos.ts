import 'server-only'
import { randomBytes } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'

export const BTV_PHOTO_MAX_BYTES = 10 * 1024 * 1024
export const BTV_PHOTO_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
}

export type PhotoUploadResult =
  | { ok: true; url: string | null }
  | { ok: false; message: string }

/** Uploads one optional photo from a form into the public Beyond the Veil photo bucket. */
export async function uploadBtvPhoto(
  sb: SupabaseClient,
  userId: string,
  file: FormDataEntryValue | null,
  kind: 'logo' | 'product',
): Promise<PhotoUploadResult> {
  if (!file || typeof file === 'string' || file.size === 0) return { ok: true, url: null }
  if (file.size > BTV_PHOTO_MAX_BYTES) {
    return { ok: false, message: 'That photo is larger than 10 MB. Please choose a smaller photo.' }
  }
  const ext = BTV_PHOTO_TYPES[file.type]
  if (!ext) {
    return { ok: false, message: 'Please choose a JPG, PNG, WebP, or GIF photo.' }
  }
  const path = userId + '/' + kind + '-' + Date.now() + '-' + randomBytes(3).toString('hex') + '.' + ext
  const bytes = Buffer.from(await file.arrayBuffer())
  const { error } = await sb.storage.from('btv-product-photos').upload(path, bytes, {
    contentType: file.type,
    upsert: false,
  })
  if (error) {
    return { ok: false, message: 'We could not save that photo. Please try again.' }
  }
  const { data } = sb.storage.from('btv-product-photos').getPublicUrl(path)
  return { ok: true, url: data.publicUrl }
}

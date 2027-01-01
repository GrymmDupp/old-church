'use server'
import { revalidatePath } from 'next/cache'
import { getBtvViewerContext } from '@/lib/data/beyond-the-veil'
import { createServerSupabase } from '@/lib/supabase/server'

export async function saveMakerOwnerEmailAction(
  makerId: string,
  email: string,
): Promise<{ ok: boolean; message: string }> {
  const viewer = await getBtvViewerContext()
  if (!viewer.signedIn || !viewer.isShopAdmin) {
    return { ok: false, message: 'Please sign in with a shop admin account to save this email.' }
  }
  const normalized = String(email ?? '').trim().toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized) || normalized.length > 254) {
    return { ok: false, message: 'Please enter a complete email address, such as name@example.com.' }
  }
  if (typeof makerId !== 'string' || !/^[0-9a-f-]{36}$/i.test(makerId)) {
    return { ok: false, message: 'We could not find that shop. Please refresh the page and try again.' }
  }
  const sb = createServerSupabase()
  if (!sb) return { ok: false, message: 'We could not save the email right now. Please try again.' }
  const { data, error } = await sb.rpc('btv_set_maker_owner_email', {
    p_maker_id: makerId,
    p_owner_email: normalized,
  })
  if (error) return { ok: false, message: 'We could not save the email right now. Please try again.' }
  revalidatePath('/beyond-the-veil/admin/makers')
  switch (data) {
    case 'saved':
      return { ok: true, message: 'The email is saved. They will be able to look after this shop when they sign in.' }
    case 'linked':
      return { ok: true, message: 'The email is saved, and this shop is now linked to their account.' }
    case 'duplicate':
      return { ok: false, message: 'This email is already saved for another shop. Please use a different email.' }
    case 'claimed':
      return { ok: false, message: 'This shop is already linked to an account, so we kept its current owner.' }
    case 'other_shop':
      return { ok: false, message: 'The email is saved, but this person already looks after another shop. Each account can look after one shop.' }
    case 'invalid':
      return { ok: false, message: 'Please enter a complete email address, such as name@example.com.' }
    default:
      return { ok: false, message: 'We could not save the email right now. Please refresh the page and try again.' }
  }
}

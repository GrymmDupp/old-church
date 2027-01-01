'use server'

import { revalidatePath } from 'next/cache'
import { createServerSupabase } from '@/lib/supabase/server'
import { getSession } from '@/lib/auth/session'

export async function toggleWishlistAction(productId: string, save: boolean): Promise<{ ok: boolean }> {
  const session = await getSession()
  if (!session) return { ok: false }
  const sb = createServerSupabase()
  if (!sb || !productId) return { ok: false }

  if (save) {
    const { error } = await sb.from('btv_altar_wishlist').upsert(
      { user_id: session.userId, product_id: productId },
      { onConflict: 'user_id,product_id', ignoreDuplicates: true },
    )
    if (error) return { ok: false }
  } else {
    const { error } = await sb.from('btv_altar_wishlist').delete().eq('user_id', session.userId).eq('product_id', productId)
    if (error) return { ok: false }
  }
  revalidatePath('/community/profile/wishlist')
  revalidatePath('/beyond-the-veil')
  return { ok: true }
}

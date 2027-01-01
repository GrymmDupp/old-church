import 'server-only'
import { createServerSupabase } from '@/lib/supabase/server'
import { getSession } from '@/lib/auth/session'

export async function getWishlistProductIds(): Promise<string[]> {
  const session = await getSession()
  if (!session) return []
  const sb = createServerSupabase()
  if (!sb) return []
  const { data, error } = await sb
    .from('btv_altar_wishlist')
    .select('product_id')
    .eq('user_id', session.userId)
  if (error || !data) return []
  return data.map(row => String(row.product_id))
}

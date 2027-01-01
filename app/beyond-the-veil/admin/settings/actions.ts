'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createServiceSupabase } from '@/lib/supabase/server'
import { getBtvViewerContext } from '@/lib/data/beyond-the-veil'

export async function saveDisplaySettingsAction(form: FormData) {
  const viewer = await getBtvViewerContext()
  if (!viewer.signedIn || !viewer.isShopAdmin) redirect('/beyond-the-veil')
  const sb = createServiceSupabase()
  if (sb) {
    await sb.from('btv_shop_settings').update({
      hours_text: String(form.get('hoursText') ?? '').trim().slice(0, 160) || null,
      banner_line: String(form.get('bannerLine') ?? '').trim().slice(0, 240) || null,
      seasonal_shelf_enabled: form.get('seasonalShelf') === 'on',
      updated_at: new Date().toISOString(),
    }).eq('id', 1)
  }
  revalidatePath('/beyond-the-veil')
  revalidatePath('/beyond-the-veil/admin/settings')
  redirect('/beyond-the-veil/admin/settings?saved=1')
}

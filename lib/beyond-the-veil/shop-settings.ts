import 'server-only'
import { createServiceSupabase } from '@/lib/supabase/server'

export type BtvDisplaySettings = {
  hoursText: string
  bannerLine: string
  seasonalShelfEnabled: boolean
}

export const DEFAULT_HOURS = 'Mon–Sat 11–7 · Sun 12–2'
export const DEFAULT_BANNER = 'Prices are coming soon. Stop by the shop or ask us about any piece.'

export async function getBtvDisplaySettings(): Promise<BtvDisplaySettings> {
  const sb = createServiceSupabase()
  if (!sb) return { hoursText: DEFAULT_HOURS, bannerLine: DEFAULT_BANNER, seasonalShelfEnabled: true }
  const { data } = await sb
    .from('btv_shop_settings')
    .select('hours_text, banner_line, seasonal_shelf_enabled')
    .eq('id', 1)
    .maybeSingle()
  return {
    hoursText: (data?.hours_text || '').trim() || DEFAULT_HOURS,
    bannerLine: (data?.banner_line || '').trim() || DEFAULT_BANNER,
    seasonalShelfEnabled: data?.seasonal_shelf_enabled !== false,
  }
}

import 'server-only'
import { isSupabaseConfigured, getServiceRoleKey } from '@/lib/supabase/env'

export type DataSource = 'supabase' | 'mock'

/**
 * 'supabase' only when the URL, anon key AND service role key are set (share links need the
 * service role). Otherwise the app uses typed mock data.
 */
export function dataSource(): DataSource {
  return isSupabaseConfigured() && getServiceRoleKey() ? 'supabase' : 'mock'
}

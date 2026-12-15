import 'server-only'
import { createServerSupabase } from '@/lib/supabase/server'
import { dataSource } from './source'

export type AdminCheck = { ok: true; demo: boolean } | { ok: false; reason: 'signed_out' | 'not_admin' }

/**
 * Admin gate. Mock mode (no Supabase configured) is open for local development only.
 * With Supabase, the signed-in user must be listed in public.admins.
 */
export async function checkAdmin(): Promise<AdminCheck> {
  if (dataSource() === 'mock') return { ok: true, demo: true }
  const sb = createServerSupabase()!
  const { data: { user } } = await sb.auth.getUser()
  if (!user) return { ok: false, reason: 'signed_out' }
  const { data } = await sb.from('admins').select('user_id').eq('user_id', user.id).maybeSingle()
  return data ? { ok: true, demo: false } : { ok: false, reason: 'not_admin' }
}

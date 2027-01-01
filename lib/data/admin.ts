import 'server-only'
import { createServerSupabase } from '@/lib/supabase/server'
import { dataSource } from './source'

export type AdminCheck = { ok: true; demo: boolean } | { ok: false; reason: 'signed_out' | 'not_admin' }

export type OfficeCheck =
  | { ok: true; role: 'admin' | 'steward'; userId: string; email: string | null; displayName: string | null; demo: boolean }
  | { ok: false; reason: 'signed_out' | 'not_office' }

/**
 * Strict Admin-only gate. Mock mode (no Supabase configured) is open for local development only.
 * With Supabase, the signed-in user must be listed in public.admins.
 * Stewards NEVER pass checkAdmin().
 */
export async function checkAdmin(): Promise<AdminCheck> {
  if (dataSource() === 'mock') return { ok: true, demo: true }
  const sb = createServerSupabase()!
  const { data: { user } } = await sb.auth.getUser()
  if (!user) return { ok: false, reason: 'signed_out' }
  const { data } = await sb.from('admins').select('user_id').eq('user_id', user.id).maybeSingle()
  return data ? { ok: true, demo: false } : { ok: false, reason: 'not_admin' }
}

/**
 * Office staff gate: allows both full admin (public.admins) and Steward (profiles.role = 'steward').
 * Use ONLY on Steward-allowed community-office routes (Fundraisers, Office Messages, Feedback,
 * Community Sources, Events, Beta Pulse). Wedding/settings routes must keep using checkAdmin().
 */
export async function checkOfficeAccess(): Promise<OfficeCheck> {
  if (dataSource() === 'mock') {
    return { ok: true, role: 'admin', userId: 'mock-admin', email: 'demo@example.com', displayName: 'Owner', demo: true }
  }
  const sb = createServerSupabase()!
  const { data: { user } } = await sb.auth.getUser()
  if (!user) return { ok: false, reason: 'signed_out' }
  const [{ data: adminRow }, { data: profile }] = await Promise.all([
    sb.from('admins').select('user_id').eq('user_id', user.id).maybeSingle(),
    sb.from('profiles').select('role, display_name').eq('user_id', user.id).maybeSingle(),
  ])
  if (adminRow) {
    return {
      ok: true,
      role: 'admin',
      userId: user.id,
      email: user.email ?? null,
      displayName: profile?.display_name ?? null,
      demo: false,
    }
  }
  if (profile?.role === 'steward') {
    return {
      ok: true,
      role: 'steward',
      userId: user.id,
      email: user.email ?? null,
      displayName: profile?.display_name ?? null,
      demo: false,
    }
  }
  return { ok: false, reason: 'not_office' }
}

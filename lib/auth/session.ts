import 'server-only'
import { createServerSupabase } from '@/lib/supabase/server'
import { dataSource } from '@/lib/data/source'
import type { Role } from './access'

export type Session = { userId: string; email: string | null; role: Role; displayName: string | null }

/** Current signed-in user and role (server side). null when signed out or in demo mode. */
export async function getSession(): Promise<Session | null> {
  if (dataSource() === 'mock') return null
  const sb = createServerSupabase()!
  const { data: { user } } = await sb.auth.getUser()
  if (!user) return null
  const { data } = await sb.from('profiles').select('role, display_name').eq('user_id', user.id).maybeSingle()
  return {
    userId: user.id,
    email: user.email ?? null,
    role: (data?.role as Role | undefined) ?? 'community',
    displayName: data?.display_name ?? null,
  }
}

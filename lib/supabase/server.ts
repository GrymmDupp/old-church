import 'server-only'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { getPublicSupabaseEnv, getServiceRoleKey } from './env'

/**
 * Server client bound to the current user's session cookies (anon key + RLS).
 * Use for admin and couple pages / server actions. Returns null if not configured.
 */
export function createServerSupabase() {
  const env = getPublicSupabaseEnv()
  if (!env) return null
  const cookieStore = cookies()
  return createServerClient(env.url, env.anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[]) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options))
        } catch {
          // Called from a Server Component: cookies can't be written there; middleware refreshes sessions.
        }
      },
    },
  })
}

/**
 * Service-role client. Bypasses RLS. SERVER ONLY.
 * Used exclusively for tokenized guest/vendor share-link lookups, guest uploads,
 * and couple invites. Never expose to the browser.
 */
export function createServiceSupabase() {
  const env = getPublicSupabaseEnv()
  const key = getServiceRoleKey()
  if (!env || !key) return null
  return createSupabaseClient(env.url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

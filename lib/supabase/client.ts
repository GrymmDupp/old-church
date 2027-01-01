'use client'
import { createBrowserClient } from '@supabase/ssr'
import { getPublicSupabaseEnv } from './env'

/** Browser client (anon key + the signed-in user's cookies). Returns null if not configured. */
export function createClient() {
  const env = getPublicSupabaseEnv()
  if (!env) return null
  return createBrowserClient(env.url, env.anonKey)
}

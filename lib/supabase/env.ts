// Environment helpers. The app falls back to typed mock data when Supabase isn't configured,
// so it still runs locally without keys.

export function getPublicSupabaseEnv(): { url: string; anonKey: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !anonKey) return null
  return { url, anonKey }
}

export function isSupabaseConfigured(): boolean {
  return getPublicSupabaseEnv() !== null
}

/** Server-only. Never import from a client component. */
export function getServiceRoleKey(): string | null {
  if (typeof window !== 'undefined') {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY must never be read in the browser')
  }
  return process.env.SUPABASE_SERVICE_ROLE_KEY || null
}

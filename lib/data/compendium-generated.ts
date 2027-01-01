import 'server-only'
import { cache } from 'react'
import { createClient } from '@supabase/supabase-js'
import { getPublicSupabaseEnv } from '@/lib/supabase/env'
import type { GeneratedEntry } from '@/lib/community/glossarium'

const COLUMNS = 'slug, name, category, plate_image_url, fields, sources, status, created_at, updated_at'

// Use the anonymous client so only published entries are returned, including to administrators.
export const loadPublishedCompendiumEntries = cache(async (): Promise<{ entries: GeneratedEntry[]; ok: boolean }> => {
  const env = getPublicSupabaseEnv()
  if (!env) return { entries: [], ok: true }
  try {
    const sb = createClient(env.url, env.anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }) },
    })
    const entries: GeneratedEntry[] = []
    for (let from = 0; ; from += 1000) {
      const { data, error } = await sb.from('compendium_generated_entries')
        .select(COLUMNS).eq('status', 'published').order('slug').range(from, from + 999)
      if (error) return { entries: [], ok: false }
      entries.push(...((data ?? []) as GeneratedEntry[]))
      if (!data || data.length < 1000) break
    }
    return { entries, ok: true }
  } catch {
    return { entries: [], ok: false }
  }
});

export async function publishedCompendiumEntries(): Promise<GeneratedEntry[]> {
  return (await loadPublishedCompendiumEntries()).entries
}

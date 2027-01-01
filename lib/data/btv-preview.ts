import 'server-only'
import { notFound, redirect } from 'next/navigation'
import { getSession } from '@/lib/auth/session'
import { createServiceSupabase } from '@/lib/supabase/server'
import { loadPublicScenes } from '@/lib/data/btv-scenes'
import type { Metadata } from 'next'

export function previewMetadata(title: string): Metadata {
  return {
    title: title + ' · Beyond the Veil preview',
    robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  }
}

export async function loadPreview(path: string) {
  const session = await getSession()
  if (!session) redirect('/login?next=' + encodeURIComponent(path))

  if (session.role !== 'admin') {
    const sb = createServiceSupabase()
    if (!sb) notFound()
    const { data, error } = await sb
      .from('btv_shop_admins')
      .select('id')
      .eq('user_id', session.userId)
      .eq('is_active', true)
      .maybeSingle()
    if (error || !data) notFound()
  }

  return loadPublicScenes()
}

import { NextResponse } from 'next/server'
import { getViewer, canUseCodex } from '@/lib/data/community'
import { createServerSupabase } from '@/lib/supabase/server'
import { buildGlossary, glossaryBySlug } from '@/lib/community/glossarium'
import { loadPublishedCompendiumEntries } from '@/lib/data/compendium-generated'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  try {
    const origin = request.headers.get('origin')
    const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host')
    if (origin && host && new URL(origin).host !== host) return NextResponse.json({ recorded: false }, { status: 403 })
    const viewer = await getViewer()
    if (!canUseCodex(viewer)) return NextResponse.json({ recorded: false }, { status: 403 })
    const body = await request.json() as { slug?: unknown }
    if (typeof body.slug !== 'string') return NextResponse.json({ recorded: false }, { status: 400 })
    const g = glossaryBySlug(body.slug)
    if (!g) return NextResponse.json({ recorded: false })
    const loaded = await loadPublishedCompendiumEntries()
    if (!loaded.ok) return NextResponse.json({ recorded: false })
    const row = buildGlossary(loaded.entries).find(e => e.term === g.term)
    if (!row?.needsPage) return NextResponse.json({ recorded: false })
    const sb = createServerSupabase()
    if (!sb) return NextResponse.json({ recorded: false })
    const { data: { user } } = await sb.auth.getUser()
    if (!user) return NextResponse.json({ recorded: false })
    const { error } = await sb.rpc('request_compendium_page', {
      p_slug: row.slug,
      p_term: g.term,
      p_glossary_definition: g.definition,
      p_category_guess: row.category,
    })
    return NextResponse.json({ recorded: !error })
  } catch {
    return NextResponse.json({ recorded: false })
  }
}

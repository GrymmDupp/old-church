import { NextResponse } from 'next/server'
import { getViewer, canUseCodex } from '@/lib/data/community'
import { loadPublishedCompendiumEntries } from '@/lib/data/compendium-generated'
import { loadCompendiumCard } from '@/lib/community/compendium-card'
import { toggleBookmark } from '@/lib/data/pagan-features'
import { resource } from '@/lib/community/resources'
import { getMinorProfileStatus } from '@/lib/data/teen-seekers'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const viewer = await getViewer()
  if (!canUseCodex(viewer)) return NextResponse.json({ error: 'Sign in to open the Compendium.' }, { status: 403 })
  const entry = new URL(request.url).searchParams.get('entry') ?? ''
  const loaded = await loadPublishedCompendiumEntries()
  const card = await loadCompendiumCard(entry, loaded.entries)
  if (!card) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (card.href.startsWith('/community/resources/traditions-paths/')) {
    const r = resource(card.href.split('/').pop() ?? '')
    if ((!r || r.teen_safe !== true || r.toxic) && (await getMinorProfileStatus())?.isMinor) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }
  }
  return NextResponse.json(card)
}

export async function POST(request: Request) {
  try {
    const origin = request.headers.get('origin')
    const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host')
    if (origin && host && new URL(origin).host !== host) return NextResponse.json({ error: 'We couldn’t save that just now.' }, { status: 403 })
    const viewer = await getViewer()
    if (!canUseCodex(viewer)) return NextResponse.json({ error: 'Sign in to save to your Book of Shadows.' }, { status: 403 })
    const body = await request.json() as { bookmarkId?: unknown }
    if (typeof body.bookmarkId !== 'string') return NextResponse.json({ error: 'We couldn’t save that just now.' }, { status: 400 })
    const result = await toggleBookmark('codex', body.bookmarkId)
    if (result.error) return NextResponse.json({ error: result.error, saved: result.saved }, { status: 400 })
    return NextResponse.json({ saved: result.saved })
  } catch {
    return NextResponse.json({ error: 'We couldn’t save that just now. Please try again.' }, { status: 500 })
  }
}

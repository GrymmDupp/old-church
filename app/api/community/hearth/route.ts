import { NextResponse, type NextRequest } from 'next/server'
import { getViewer, canUseCodex } from '@/lib/data/community'
import { listHearthPosts, createHearthPost } from '@/lib/data/social'
import type { HearthSourceKind } from '@/lib/community/social'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const sp = req.nextUrl.searchParams
  const posts = await listHearthPosts({
    guildSlug: sp.get('guild') || null,
    wheelTag: sp.get('wheel') || null,
    authorId: sp.get('author') || null,
    limit: Math.min(100, Math.max(1, Number(sp.get('limit') || 40))),
  })
  return NextResponse.json({ ok: true, posts }, { headers: { 'Cache-Control': 'private, no-store' } })
}

export async function POST(req: NextRequest) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const b = await req.json().catch(() => null)
  if (!b || typeof b !== 'object') return NextResponse.json({ ok: false, message: 'Invalid JSON body.' }, { status: 400 })
  const allowedSources = ['manual', 'divination', 'foraging', 'showcase', 'altar']
  const sk = allowedSources.includes(String(b.sourceKind)) ? (String(b.sourceKind) as HearthSourceKind) : 'manual'
  const r = await createHearthPost({
    body: String(b.body ?? ''),
    guildSlug: b.guildSlug ? String(b.guildSlug) : null,
    wheelTag: b.wheelTag ? String(b.wheelTag) : null,
    imagePath: b.imagePath ? String(b.imagePath) : null,
    sourceKind: sk,
    sourceMeta: b.sourceMeta && typeof b.sourceMeta === 'object' ? b.sourceMeta as Record<string, unknown> : null,
  })
  if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: 400 })
  return NextResponse.json({ ok: true, post: r.post }, { status: 201, headers: { 'Cache-Control': 'private, no-store' } })
}

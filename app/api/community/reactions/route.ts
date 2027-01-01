import { NextResponse, type NextRequest } from 'next/server'
import { getViewer, canUseCodex } from '@/lib/data/community'
import { toggleReaction } from '@/lib/data/social'
import type { ReactionTargetType } from '@/lib/community/social'

export const dynamic = 'force-dynamic'

const TARGET_TYPES: ReactionTargetType[] = ['hearth_post', 'guild_post', 'showcase', 'event', 'altar_candle', 'comment']

export async function POST(req: NextRequest) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const b = await req.json().catch(() => null)
  if (!b || typeof b !== 'object') return NextResponse.json({ ok: false, message: 'Invalid JSON body.' }, { status: 400 })
  const tt = String(b.targetType) as ReactionTargetType
  const tid = String(b.targetId ?? '').trim()
  if (!TARGET_TYPES.includes(tt) || !tid) {
    return NextResponse.json({ ok: false, message: 'We couldn’t process that request. Please refresh the page and try again.' }, { status: 400 })
  }
  const r = await toggleReaction({
    targetType: tt,
    targetId: tid,
    emoji: String(b.emoji ?? ''),
    targetOwnerId: b.targetOwnerId ? String(b.targetOwnerId) : null,
    href: b.href ? String(b.href) : null,
  })
  if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: 400 })
  return NextResponse.json({ ok: true, active: r.active, summary: r.summary }, { headers: { 'Cache-Control': 'private, no-store' } })
}

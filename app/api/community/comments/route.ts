import { NextResponse, type NextRequest } from 'next/server'
import { getViewer, canUseCodex } from '@/lib/data/community'
import { listComments, createComment } from '@/lib/data/social'
import type { CommentTargetType } from '@/lib/community/social'

export const dynamic = 'force-dynamic'

const TARGET_TYPES: CommentTargetType[] = ['hearth_post', 'guild_post', 'showcase', 'event', 'altar_candle']

export async function GET(req: NextRequest) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const tt = req.nextUrl.searchParams.get('targetType') as CommentTargetType
  const tid = (req.nextUrl.searchParams.get('targetId') ?? '').trim()
  if (!TARGET_TYPES.includes(tt) || !tid) {
    return NextResponse.json({ ok: false, message: 'We couldn’t process that request. Please refresh the page and try again.' }, { status: 400 })
  }
  const comments = await listComments(tt, tid)
  return NextResponse.json({ ok: true, comments }, { headers: { 'Cache-Control': 'private, no-store' } })
}

export async function POST(req: NextRequest) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const b = await req.json().catch(() => null)
  if (!b || typeof b !== 'object') return NextResponse.json({ ok: false, message: 'Invalid JSON body.' }, { status: 400 })
  const tt = String(b.targetType) as CommentTargetType
  const tid = String(b.targetId ?? '').trim()
  if (!TARGET_TYPES.includes(tt) || !tid) {
    return NextResponse.json({ ok: false, message: 'We couldn’t process that request. Please refresh the page and try again.' }, { status: 400 })
  }
  const r = await createComment({
    targetType: tt,
    targetId: tid,
    parentId: b.parentId ? String(b.parentId) : null,
    body: String(b.body ?? ''),
    targetOwnerId: b.targetOwnerId ? String(b.targetOwnerId) : null,
    href: b.href ? String(b.href) : null,
  })
  if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: 400 })
  return NextResponse.json({ ok: true, comment: r.comment }, { status: 201, headers: { 'Cache-Control': 'private, no-store' } })
}

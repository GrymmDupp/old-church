import { NextResponse, type NextRequest } from 'next/server'
import { getViewer, canUseCodex } from '@/lib/data/community'
import { listMyUploadShares, createUploadShare, revokeUploadShare, type ShareTier } from '@/lib/data/bos-sharing'

export const dynamic = 'force-dynamic'

export async function GET() {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const shares = await listMyUploadShares()
  return NextResponse.json({ ok: true, shares })
}

export async function POST(req: NextRequest) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const body = await req.json().catch(() => null)
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ ok: false, message: 'Invalid JSON body.' }, { status: 400 })
  }
  const r = await createUploadShare({
    uploadId: String(body.uploadId ?? '').trim(),
    tier: String(body.tier ?? '') as ShareTier,
    guildId: typeof body.guildId === 'string' ? body.guildId : null,
    creditName: typeof body.creditName === 'string' ? body.creditName : null,
    caption: typeof body.caption === 'string' ? body.caption : null,
    ezineGuild: typeof body.ezineGuild === 'string' ? body.ezineGuild : null,
    ezineTitle: typeof body.ezineTitle === 'string' ? body.ezineTitle : null,
  })
  if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: r.status })
  return NextResponse.json({ ok: true, share: r.share, note: r.note }, { status: 201 })
}

export async function DELETE(req: NextRequest) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const shareId = req.nextUrl.searchParams.get('id')?.trim() || ''
  if (!shareId) return NextResponse.json({ ok: false, message: 'We couldn’t process that request. Please refresh the page and try again.' }, { status: 400 })
  const r = await revokeUploadShare(shareId)
  if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: r.status })
  return NextResponse.json({ ok: true })
}

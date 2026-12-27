import { NextResponse, type NextRequest } from 'next/server'
import { getViewer, canUseCodex } from '@/lib/data/community'
import { getMyProfile, updateMyProfile } from '@/lib/data/social'

export const dynamic = 'force-dynamic'

export async function GET() {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const profile = await getMyProfile()
  return NextResponse.json({ ok: true, profile }, { headers: { 'Cache-Control': 'private, no-store' } })
}

export async function PATCH(req: NextRequest) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const b = await req.json().catch(() => null)
  if (!b || typeof b !== 'object') return NextResponse.json({ ok: false, message: 'Invalid JSON body.' }, { status: 400 })
  const r = await updateMyProfile({
    displayName: String(b.displayName ?? ''),
    craftName: String(b.craftName ?? ''),
    bio: String(b.bio ?? ''),
    avatarSigil: String(b.avatarSigil ?? ''),
    usdaZone: String(b.usdaZone ?? ''),
    allowDms: Boolean(b.allowDms),
  })
  if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: 400 })
  const profile = await getMyProfile()
  return NextResponse.json({ ok: true, profile }, { headers: { 'Cache-Control': 'private, no-store' } })
}

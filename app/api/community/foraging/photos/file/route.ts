import { NextResponse, type NextRequest } from 'next/server'
import { getViewer, canUseCodex } from '@/lib/data/community'
import { getDemoForagingPhoto } from '@/lib/data/foraging'

export const dynamic = 'force-dynamic'

// Demo/mock mode only. In live mode private foraging photos are served exclusively
// through short-lived signed URLs minted for the owning member, never through this route.
export async function GET(req: NextRequest) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const path = req.nextUrl.searchParams.get('path') ?? ''
  const photo = getDemoForagingPhoto(path)
  if (!photo) return NextResponse.json({ ok: false, message: 'Photo not found.' }, { status: 404 })
  return new NextResponse(photo.bytes as BodyInit, {
    headers: { 'Content-Type': photo.mime, 'Cache-Control': 'private, no-store' },
  })
}

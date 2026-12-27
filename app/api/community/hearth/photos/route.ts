import { NextResponse, type NextRequest } from 'next/server'
import { getViewer, canUseCodex } from '@/lib/data/community'
import { uploadHearthPhoto } from '@/lib/data/social'
import { MAX_HEARTH_PHOTO_BYTES } from '@/lib/community/social'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const form = await req.formData().catch(() => null)
  if (!form) return NextResponse.json({ ok: false, message: 'Expected multipart form data.' }, { status: 400 })
  const file = form.get('file')
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ ok: false, message: 'Choose a photo to upload.' }, { status: 400 })
  }
  if (file.size > MAX_HEARTH_PHOTO_BYTES) {
    return NextResponse.json({ ok: false, message: 'Photo exceeds the 10 MB limit.' }, { status: 400 })
  }
  const bytes = new Uint8Array(await file.arrayBuffer())
  const r = await uploadHearthPhoto(bytes)
  if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: r.status })
  return NextResponse.json({ ok: true, path: r.path, url: r.url }, { status: 201, headers: { 'Cache-Control': 'private, no-store' } })
}

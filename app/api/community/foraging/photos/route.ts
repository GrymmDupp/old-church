import { NextResponse, type NextRequest } from 'next/server'
import { getViewer, canUseCodex } from '@/lib/data/community'
import { addForagingPhoto, removeForagingPhoto } from '@/lib/data/foraging'
import { MAX_FORAGING_PHOTO_BYTES } from '@/lib/community/foraging'

export const dynamic = 'force-dynamic'

// Private per-user foraging photos. All reads/writes run with the caller's own session,
// so storage RLS (owner folder + community participant) is the final authority.
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function POST(req: NextRequest) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })

  const form = await req.formData().catch(() => null)
  if (!form) return NextResponse.json({ ok: false, message: 'Expected multipart form data.' }, { status: 400 })
  const entryId = String(form.get('entryId') ?? '').trim()
  const file = form.get('file')
  if (!UUID_RE.test(entryId)) return NextResponse.json({ ok: false, message: 'We couldn’t find that sighting. Please go back and try again.' }, { status: 404 })
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ ok: false, message: 'Choose a photo to upload.' }, { status: 400 })
  }
  if (file.size > MAX_FORAGING_PHOTO_BYTES) {
    return NextResponse.json({ ok: false, message: 'Photo exceeds the 10 MB limit.' }, { status: 400 })
  }
  const bytes = new Uint8Array(await file.arrayBuffer())
  const r = await addForagingPhoto(entryId, bytes)
  if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: r.status })
  return NextResponse.json({ ok: true, photos: r.photos }, { status: 201, headers: { 'Cache-Control': 'private, no-store' } })
}

export async function DELETE(req: NextRequest) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const body = await req.json().catch(() => null)
  const entryId = String(body?.entryId ?? '').trim()
  const path = String(body?.path ?? '').trim()
  if (!UUID_RE.test(entryId) || !path) {
    return NextResponse.json({ ok: false, message: 'Photo not found.' }, { status: 404 })
  }
  const r = await removeForagingPhoto(entryId, path)
  if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: r.status })
  return NextResponse.json({ ok: true, photos: r.photos }, { headers: { 'Cache-Control': 'private, no-store' } })
}

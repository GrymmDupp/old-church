import { NextResponse, type NextRequest } from 'next/server'
import { listMemberUploads, createAndStoreMemberUpload } from '@/lib/data/bos'
import { getViewer, canUseCodex } from '@/lib/data/community'

export const dynamic = 'force-dynamic'

export async function GET() {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const data = await listMemberUploads()
  return NextResponse.json({ ok: true, ...data })
}

export async function POST(req: NextRequest) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Sign in as a community member to upload.' }, { status: 401 })

  const form = await req.formData().catch(() => null)
  if (!form) return NextResponse.json({ ok: false, message: 'Expected multipart form data.' }, { status: 400 })
  const file = form.get('file')
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ ok: false, message: 'Choose an image or PDF file to upload.' }, { status: 400 })
  }

  const arr = new Uint8Array(await file.arrayBuffer())
  const title = String(form.get('title') ?? '').trim()
  const altText = String(form.get('altText') ?? '').trim()
  const journalId = String(form.get('journalId') ?? '').trim() || undefined

  const r = await createAndStoreMemberUpload({
    bytes: arr,
    originalName: file.name || 'upload',
    title,
    altText,
    journalId,
  })

  if (!r.ok) {
    return NextResponse.json({ ok: false, message: r.message }, { status: r.status })
  }

  return NextResponse.json({ ok: true, upload: r.upload, exifStripped: r.exifStripped }, { status: 201 })
}

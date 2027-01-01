import { NextResponse, type NextRequest } from 'next/server'
import { checkOfficeAccess } from '@/lib/data/admin'
import { listOfficeThreads, sendOfficeMessage } from '@/lib/data/office-messages'

export const dynamic = 'force-dynamic'

export async function GET() {
  const office = await checkOfficeAccess()
  if (!office.ok) {
    return NextResponse.json({ ok: false, message: 'Office access required.' }, { status: office.reason === 'signed_out' ? 401 : 403 })
  }
  const threads = await listOfficeThreads()
  return NextResponse.json({ ok: true, threads }, { headers: { 'Cache-Control': 'private, no-store' } })
}

export async function POST(req: NextRequest) {
  const office = await checkOfficeAccess()
  if (!office.ok) {
    return NextResponse.json({ ok: false, message: 'Office access required.' }, { status: office.reason === 'signed_out' ? 401 : 403 })
  }

  const ct = req.headers.get('content-type') ?? ''
  let threadId = ''
  let body = ''
  let attachment: { bytes: Buffer; name: string; mime: string } | null = null

  if (ct.includes('multipart/form-data')) {
    const form = await req.formData()
    threadId = String(form.get('threadId') ?? '')
    body = String(form.get('body') ?? '')
    const file = form.get('file')
    if (file && typeof file === 'object' && 'arrayBuffer' in file && file.size > 0) {
      if (file.size > 15 * 1024 * 1024) {
        return NextResponse.json({ ok: false, message: 'Attachment must be 15 MB or smaller.' }, { status: 400 })
      }
      const ab = await file.arrayBuffer()
      attachment = {
        bytes: Buffer.from(ab),
        name: file.name || 'attachment',
        mime: file.type || 'application/octet-stream',
      }
    }
  } else {
    const json = await req.json().catch(() => null)
    if (!json || typeof json !== 'object') {
      return NextResponse.json({ ok: false, message: 'Invalid request.' }, { status: 400 })
    }
    threadId = String(json.threadId ?? '')
    body = String(json.body ?? '')
  }

  if (!threadId) {
    return NextResponse.json({ ok: false, message: 'Missing conversation.' }, { status: 400 })
  }

  const res = await sendOfficeMessage({ threadId, body, attachment })
  if (!res.ok) return NextResponse.json({ ok: false, message: res.message }, { status: 400 })
  return NextResponse.json({ ok: true, id: res.id })
}

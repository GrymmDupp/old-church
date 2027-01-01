import { NextResponse, type NextRequest } from 'next/server'
import { getUploadForServing } from '@/lib/data/bos'

export const dynamic = 'force-dynamic'

// Serves member work via a short-lived signed URL (<= 5 min) after verifying owner or active share via caller RLS.
export async function GET(_req: NextRequest, { params }: { params: { uploadId: string } }) {
  const r = await getUploadForServing(params.uploadId)
  if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: r.status })
  if (r.signedUrl) {
    return NextResponse.redirect(r.signedUrl, {
      status: 302,
      headers: { 'Cache-Control': 'private, no-store' },
    })
  }
  return new NextResponse(r.bytes as BodyInit, {
    headers: {
      'Content-Type': r.mime,
      'Cache-Control': 'private, no-store',
      'Content-Disposition':
        (r.asAttachment ? 'attachment' : 'inline') +
        '; filename="' +
        r.filename.replace(/"/g, '') +
        '"',
    },
  })
}

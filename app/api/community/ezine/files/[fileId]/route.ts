import { NextResponse, type NextRequest } from 'next/server'
import { getFileForDownload } from '@/lib/data/ezine'

export const dynamic = 'force-dynamic'

// Download a submission file: redirects to a short-lived signed URL from the private bucket.
export async function GET(_request: NextRequest, { params }: { params: { fileId: string } }) {
  const r = await getFileForDownload(params.fileId)
  if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: r.status })
  if (r.url) return NextResponse.redirect(r.url)
  return new NextResponse(r.bytes as BodyInit, {
    headers: { 'Content-Type': r.mime, 'Content-Disposition': 'attachment; filename="' + r.filename.replace(/"/g, '') + '"' },
  })
}

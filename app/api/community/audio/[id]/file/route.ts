import { NextResponse, type NextRequest } from 'next/server'
import { getAudioPracticeFileForServing } from '@/lib/data/audio-practices'

export const dynamic = 'force-dynamic'

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const r = await getAudioPracticeFileForServing(params.id)
  if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: r.status })
  if (r.signedUrl) {
    return NextResponse.redirect(r.signedUrl, {
      status: 302,
      headers: { 'Cache-Control': 'private, no-store' },
    })
  }
  return new NextResponse(r.bytes as BodyInit, {
    headers: {
      'Content-Type': r.mime || 'audio/mpeg',
      'Cache-Control': 'private, no-store',
    },
  })
}

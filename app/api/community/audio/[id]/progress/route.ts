import { NextResponse, type NextRequest } from 'next/server'
import { saveAudioProgress } from '@/lib/data/audio-practices'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const body = await req.json().catch(() => ({}))
  const r = await saveAudioProgress(params.id, {
    positionSec: Number(body?.positionSec ?? 0),
    completed: Boolean(body?.completed),
    downloaded: Boolean(body?.downloaded),
  })
  if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: 400 })
  return NextResponse.json({ ok: true })
}

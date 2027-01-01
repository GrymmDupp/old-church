import { NextRequest, NextResponse } from 'next/server'
import { submitAdvancementRequest, withdrawAdvancementRequest } from '@/lib/data/guild-progression'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const body = await req.json()
    const res = await submitAdvancementRequest({
      guildId: params.id,
      toTier: Number(body.toTier),
      note: typeof body.note === 'string' ? body.note : null,
    })
    return NextResponse.json(res, { status: res.ok ? 201 : 400 })
  } catch (err) {
    return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : 'Invalid request' }, { status: 400 })
  }
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('requestId') || ''
  if (!id) return NextResponse.json({ ok: false, error: 'requestId required' }, { status: 400 })
  const res = await withdrawAdvancementRequest(id)
  return NextResponse.json(res, { status: res.ok ? 200 : 400 })
}

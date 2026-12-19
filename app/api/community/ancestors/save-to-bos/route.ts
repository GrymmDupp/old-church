import { NextRequest, NextResponse } from 'next/server'
import { saveAncestorPromptToBos } from '@/lib/data/ancestors'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const title = String(body.title || '').trim()
    const text = String(body.body || '').trim()
    if (!title || !text) return NextResponse.json({ ok: false, message: 'Title and note body are required.' }, { status: 400 })
    const res = await saveAncestorPromptToBos({ title, body: text })
    return NextResponse.json(res, { status: res.ok ? 201 : 400 })
  } catch (err) {
    return NextResponse.json({ ok: false, message: err instanceof Error ? err.message : 'Invalid request' }, { status: 400 })
  }
}

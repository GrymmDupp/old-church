import { NextResponse, type NextRequest } from 'next/server'
import { getViewer, canUseCodex } from '@/lib/data/community'
import { getSanctuarySettings, saveSanctuarySettings } from '@/lib/data/sanctuary'

export const dynamic = 'force-dynamic'

export async function GET() {
  const v = await getViewer()
  if (!canUseCodex(v)) {
    return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  }
  const settings = await getSanctuarySettings()
  return NextResponse.json({ ok: true, settings })
}

async function handleSave(req: NextRequest) {
  const v = await getViewer()
  if (!canUseCodex(v)) {
    return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  }
  const body = await req.json().catch(() => null)
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json({ ok: false, message: 'Invalid JSON body.' }, { status: 400 })
  }
  const result = await saveSanctuarySettings(body as Record<string, unknown>)
  if (!result.ok) {
    return NextResponse.json({ ok: false, message: result.message }, { status: 400 })
  }
  return NextResponse.json({ ok: true, settings: result.settings })
}

export async function POST(req: NextRequest) {
  return handleSave(req)
}

export async function PATCH(req: NextRequest) {
  return handleSave(req)
}

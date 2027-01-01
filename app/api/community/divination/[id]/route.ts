import { NextResponse, type NextRequest } from 'next/server'
import { getViewer, canUseCodex } from '@/lib/data/community'
import {
  updateDrawReflection,
  saveDrawToBookOfShadows,
  deleteDivinationDraw,
} from '@/lib/data/divination'

export const dynamic = 'force-dynamic'

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const body = await req.json().catch(() => null)
  if (!body) return NextResponse.json({ ok: false, message: 'We couldn’t process that request. Please refresh the page and try again.' }, { status: 400 })

  if (body.action === 'save_to_bos') {
    const r = await saveDrawToBookOfShadows(params.id)
    if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: 400 })
    return NextResponse.json({ ok: true, journalEntryId: r.journalEntryId })
  }

  const r = await updateDrawReflection(params.id, {
    firstImpression: body.firstImpression,
    eveningReflection: body.eveningReflection,
  })
  if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: 400 })
  return NextResponse.json({ ok: true })
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const r = await deleteDivinationDraw(params.id)
  if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: 400 })
  return NextResponse.json({ ok: true })
}

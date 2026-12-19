import { NextResponse, type NextRequest } from 'next/server'
import { getViewer, canUseCodex } from '@/lib/data/community'
import { saveForagingToBookOfShadows, deleteForagingEntry } from '@/lib/data/foraging'

export const dynamic = 'force-dynamic'

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const body = await req.json().catch(() => null)
  if (body?.action === 'save_to_bos') {
    const r = await saveForagingToBookOfShadows(params.id)
    if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: 400 })
    return NextResponse.json({ ok: true, journalEntryId: r.journalEntryId })
  }
  return NextResponse.json({ ok: false, message: 'Unsupported action.' }, { status: 400 })
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const r = await deleteForagingEntry(params.id)
  if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: 400 })
  return NextResponse.json({ ok: true })
}

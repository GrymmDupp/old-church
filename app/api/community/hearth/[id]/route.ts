import { NextResponse } from 'next/server'
import { getViewer, canUseCodex } from '@/lib/data/community'
import { deleteHearthPost } from '@/lib/data/social'

export const dynamic = 'force-dynamic'

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const r = await deleteHearthPost(params.id)
  if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: 400 })
  return NextResponse.json({ ok: true })
}

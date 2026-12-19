import { NextResponse, type NextRequest } from 'next/server'
import { deleteMyDraft } from '@/lib/data/ezine'

export const dynamic = 'force-dynamic'

// Contributor deletes their own draft (drafts only; RLS enforces it).
export async function DELETE(_request: NextRequest, { params }: { params: { id: string } }) {
  const r = await deleteMyDraft(params.id)
  if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: r.status })
  return NextResponse.json({ ok: true })
}

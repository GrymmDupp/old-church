import { NextResponse } from 'next/server'
import { deleteTeenSeekersPost, getMinorProfileStatus } from '@/lib/data/teen-seekers'

export const dynamic = 'force-dynamic'

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const status = await getMinorProfileStatus()
  if (!status || !status.canAccessTeenSeekers) {
    return NextResponse.json({ ok: false, message: 'Forbidden' }, { status: 403 })
  }
  const r = await deleteTeenSeekersPost(params.id)
  if (!r.ok) {
    return NextResponse.json({ ok: false, message: r.message || 'Could not delete post.' }, { status: 400 })
  }
  return NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'private, no-store' } })
}

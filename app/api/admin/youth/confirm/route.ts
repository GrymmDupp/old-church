import { NextResponse, type NextRequest } from 'next/server'
import { getSession } from '@/lib/auth/session'
import { staffConfirmGuardian } from '@/lib/data/teen-seekers'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  const session = await getSession()
  if (!session || (session.role !== 'admin' && session.role !== 'steward')) {
    return NextResponse.json({ ok: false, message: 'Office staff access required.' }, { status: 403 })
  }
  const b = await req.json().catch(() => null)
  const minorUserId = String(b?.minorUserId ?? '').trim()
  if (!minorUserId) {
    return NextResponse.json({ ok: false, message: 'Missing minorUserId.' }, { status: 400 })
  }
  const r = await staffConfirmGuardian(minorUserId)
  if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: 400 })
  return NextResponse.json({ ok: true, message: r.message }, { headers: { 'Cache-Control': 'private, no-store' } })
}

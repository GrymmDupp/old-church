import { NextResponse, type NextRequest } from 'next/server'
import { confirmGuardianByToken } from '@/lib/data/teen-seekers'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => null)
  const token = String(b?.token ?? '').trim()
  const email = String(b?.email ?? '').trim()
  const r = await confirmGuardianByToken(token, email)
  if (!r.ok) {
    return NextResponse.json({ ok: false, message: r.message }, { status: 400 })
  }
  return NextResponse.json({ ok: true, message: r.message }, { headers: { 'Cache-Control': 'no-store' } })
}

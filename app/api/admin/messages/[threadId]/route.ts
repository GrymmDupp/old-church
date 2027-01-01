import { NextResponse, type NextRequest } from 'next/server'
import { checkOfficeAccess } from '@/lib/data/admin'
import { getOfficeThreadMessages } from '@/lib/data/office-messages'

export const dynamic = 'force-dynamic'

export async function GET(_req: NextRequest, ctx: { params: { threadId: string } }) {
  const office = await checkOfficeAccess()
  if (!office.ok) {
    return NextResponse.json({ ok: false, message: 'Office access required.' }, { status: office.reason === 'signed_out' ? 401 : 403 })
  }
  const res = await getOfficeThreadMessages(ctx.params.threadId)
  if (!res.ok) return NextResponse.json({ ok: false, message: res.message }, { status: 404 })
  return NextResponse.json({ ok: true, messages: res.messages }, { headers: { 'Cache-Control': 'private, no-store' } })
}

import { NextResponse, type NextRequest } from 'next/server'
import { createTeenSeekersPost, getMinorProfileStatus, listTeenSeekersPosts } from '@/lib/data/teen-seekers'

export const dynamic = 'force-dynamic'

export async function GET() {
  const status = await getMinorProfileStatus()
  if (!status || !status.canAccessTeenSeekers) {
    return NextResponse.json({ ok: false, message: 'Forbidden' }, { status: 403 })
  }
  const posts = await listTeenSeekersPosts()
  return NextResponse.json({ ok: true, posts }, { headers: { 'Cache-Control': 'private, no-store' } })
}

export async function POST(req: NextRequest) {
  const status = await getMinorProfileStatus()
  if (!status || !status.canAccessTeenSeekers) {
    return NextResponse.json({ ok: false, message: 'Forbidden' }, { status: 403 })
  }
  const b = await req.json().catch(() => null)
  const r = await createTeenSeekersPost(String(b?.body ?? ''))
  if (!r.ok) {
    return NextResponse.json({ ok: false, message: r.message }, { status: 400 })
  }
  return NextResponse.json({ ok: true, post: r.post }, { status: 201, headers: { 'Cache-Control': 'private, no-store' } })
}

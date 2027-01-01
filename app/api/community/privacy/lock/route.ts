import { NextResponse, type NextRequest } from 'next/server'
import { savePrivacyLockMaterial, clearPrivacyLock } from '@/lib/data/bos'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null)
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ ok: false, message: 'Invalid request.' }, { status: 400 })
  }
  const lockKind = body.lockKind === 'passphrase' ? 'passphrase' : 'pin'
  const lockScope =
    body.lockScope === 'whole_community_app' ? 'whole_community_app' : 'book_of_shadows_and_sanctuary'
  const mins = Number(body.lockAfterMinutes ?? 5)
  const lockAfterMinutes = ([0, 1, 5, 15, 30].includes(mins) ? mins : 5) as 0 | 1 | 5 | 15 | 30

  const r = await savePrivacyLockMaterial({
    lockKind,
    lockSalt: String(body.lockSalt ?? ''),
    lockHash: String(body.lockHash ?? ''),
    lockIterations: Number(body.lockIterations ?? 310000),
    lockScope,
    lockAfterMinutes,
  })
  if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: 400 })
  return NextResponse.json({ ok: true })
}

export async function DELETE() {
  const r = await clearPrivacyLock()
  if (!r.ok) return NextResponse.json({ ok: false, message: r.message ?? 'Could not remove lock.' }, { status: 400 })
  return NextResponse.json({ ok: true })
}

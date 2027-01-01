import { NextResponse, type NextRequest } from 'next/server'
import { getViewer, canUseCodex } from '@/lib/data/community'
import { createModerationFlag } from '@/lib/data/social'
import type { FlagReasonCode, FlagTargetType } from '@/lib/community/social'

export const dynamic = 'force-dynamic'

const TARGET_TYPES: FlagTargetType[] = ['hearth_post', 'comment', 'dm_message', 'member', 'teen_seekers_post']
const REASON_CODES: FlagReasonCode[] = ['verbal_abuse', 'harassment_threats', 'spam_scam', 'other_safety']

export async function POST(req: NextRequest) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const b = await req.json().catch(() => null)
  if (!b || typeof b !== 'object') return NextResponse.json({ ok: false, message: 'Invalid JSON body.' }, { status: 400 })
  const targetType = String(b.targetType) as FlagTargetType
  const targetId = String(b.targetId ?? '').trim()
  const reasonCode = REASON_CODES.includes(String(b.reasonCode) as FlagReasonCode)
    ? (String(b.reasonCode) as FlagReasonCode)
    : 'verbal_abuse'
  if (!TARGET_TYPES.includes(targetType) || !targetId) {
    return NextResponse.json({ ok: false, message: 'We couldn’t process that request. Please refresh the page and try again.' }, { status: 400 })
  }
  const r = await createModerationFlag({
    targetType,
    targetId,
    reasonCode,
    reason: b.reason ? String(b.reason) : undefined,
  })
  if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: 400 })
  return NextResponse.json({ ok: true }, { status: 201 })
}

import { NextResponse } from 'next/server'
import { getAllBadgesSnapshot } from '@/lib/data/guild-badges'
import { listAllBadgeDefs, PROGRESSION_COUNTS } from '@/lib/community/guild-progression'

export const dynamic = 'force-dynamic'

export async function GET() {
  const snap = await getAllBadgesSnapshot()
  return NextResponse.json({
    ok: true,
    counts: PROGRESSION_COUNTS,
    badges: listAllBadgeDefs(),
    ...snap,
  })
}

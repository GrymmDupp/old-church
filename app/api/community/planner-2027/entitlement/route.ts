import { NextResponse } from 'next/server'
import { getViewer, canUseCodex } from '@/lib/data/community'
import { getPlanner2027Entitlement } from '@/lib/data/planner-2027'

export const dynamic = 'force-dynamic'

export async function GET() {
  const v = await getViewer()
  if (!canUseCodex(v)) {
    return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  }
  const entitlement = await getPlanner2027Entitlement(v)
  return NextResponse.json({ ok: true, entitlement })
}

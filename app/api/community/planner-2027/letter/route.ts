import { NextResponse, type NextRequest } from 'next/server'
import { getViewer, canUseCodex } from '@/lib/data/community'
import { getPlanner2027Entitlement, getPlannerLetter, upsertPlannerLetter } from '@/lib/data/planner-2027'

export const dynamic = 'force-dynamic'

export async function GET() {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const ent = await getPlanner2027Entitlement(v)
  if (!ent.unlocked) return NextResponse.json({ ok: false, message: 'planner_2027 add-on required' }, { status: 403 })
  const letter = await getPlannerLetter(v)
  return NextResponse.json({ ok: true, letter })
}

export async function PUT(req: NextRequest) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const ent = await getPlanner2027Entitlement(v)
  if (!ent.unlocked) return NextResponse.json({ ok: false, message: 'planner_2027 add-on required' }, { status: 403 })
  const body = await req.json().catch(() => null)
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ ok: false, message: 'We couldn’t process that request. Please refresh the page and try again.' }, { status: 400 })
  }
  const rec = body as Record<string, unknown>
  const action = rec.action === 'seal' || rec.action === 'unseal' ? rec.action : 'save'
  const r = await upsertPlannerLetter(v, {
    title: rec.title,
    body: rec.body,
    action,
    reflectionBody: rec.reflectionBody,
  })
  if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: 400 })
  return NextResponse.json({ ok: true, letter: r.letter })
}

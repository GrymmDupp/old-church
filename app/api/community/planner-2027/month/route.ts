import { NextResponse, type NextRequest } from 'next/server'
import { getViewer, canUseCodex } from '@/lib/data/community'
import { getPlanner2027Entitlement, listPlannerMonths, upsertPlannerMonth } from '@/lib/data/planner-2027'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const ent = await getPlanner2027Entitlement(v)
  if (!ent.unlocked) return NextResponse.json({ ok: false, message: 'planner_2027 add-on required' }, { status: 403 })
  const months = await listPlannerMonths(v)
  const monthParam = req.nextUrl.searchParams.get('month')
  if (monthParam) {
    const m = Number(monthParam)
    if (!Number.isInteger(m) || m < 1 || m > 12) {
      return NextResponse.json({ ok: false, message: 'Month must be between 1 and 12.' }, { status: 400 })
    }
    return NextResponse.json({ ok: true, month: months[m - 1] })
  }
  return NextResponse.json({ ok: true, months })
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
  const r = await upsertPlannerMonth(v, {
    month: rec.month,
    appointments: rec.appointments,
    goals: rec.goals,
    importantDates: rec.importantDates,
    notes: rec.notes,
  })
  if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: 400 })
  return NextResponse.json({ ok: true, month: r.record })
}

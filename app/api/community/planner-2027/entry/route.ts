import { NextResponse, type NextRequest } from 'next/server'
import { getViewer, canUseCodex } from '@/lib/data/community'
import {
  getPlanner2027Entitlement,
  getPlannerEntry,
  listPlannerEntriesInRange,
  upsertPlannerEntry,
} from '@/lib/data/planner-2027'
import { isValidPlannerDate } from '@/lib/planner-2027/data'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const ent = await getPlanner2027Entitlement(v)
  if (!ent.unlocked) return NextResponse.json({ ok: false, message: 'planner_2027 add-on required' }, { status: 403 })

  const date = req.nextUrl.searchParams.get('date')
  const start = req.nextUrl.searchParams.get('start')
  const end = req.nextUrl.searchParams.get('end')

  if (date) {
    if (!isValidPlannerDate(date)) {
      return NextResponse.json({ ok: false, message: 'Invalid planner date.' }, { status: 400 })
    }
    const entry = await getPlannerEntry(v, date)
    return NextResponse.json({ ok: true, entry })
  }

  if (start && end) {
    if (!isValidPlannerDate(start) || !isValidPlannerDate(end) || start > end) {
      return NextResponse.json({ ok: false, message: 'Invalid date range.' }, { status: 400 })
    }
    const entries = await listPlannerEntriesInRange(v, start, end)
    return NextResponse.json({ ok: true, entries })
  }

  return NextResponse.json({ ok: false, message: 'Provide date or start & end query params.' }, { status: 400 })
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
  const r = await upsertPlannerEntry(v, body as Record<string, unknown>)
  if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: 400 })
  return NextResponse.json({ ok: true, entry: r.entry })
}

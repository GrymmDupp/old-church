import { NextResponse, type NextRequest } from 'next/server'
import { checkAdmin } from '@/lib/data/admin'
import { createServerSupabase } from '@/lib/supabase/server'
import type { ChecklistItem, SupplyItem } from '@/lib/data/office-events'

export const dynamic = 'force-dynamic'

export async function PUT(request: NextRequest, { params }: { params: { id: string } }) {
  const admin = await checkAdmin()
  if (!admin.ok) return NextResponse.json({ ok: false, message: 'Admin access required.' }, { status: admin.reason === 'signed_out' ? 401 : 403 })
  const sb = createServerSupabase()
  if (!sb) return NextResponse.json({ ok: false, message: 'Supabase not configured.' }, { status: 503 })

  let body: { officeNotes?: string; weatherPlan?: string | null; setupChecklist?: ChecklistItem[]; suppliesNeeded?: SupplyItem[] }
  try { body = await request.json() } catch { return NextResponse.json({ ok: false, message: 'Invalid JSON.' }, { status: 400 }) }

  const setupChecklist = Array.isArray(body.setupChecklist)
    ? body.setupChecklist
        .filter(i => i && typeof i.text === 'string' && i.text.trim())
        .slice(0, 100)
        .map(i => ({ text: i.text.trim().slice(0, 200), done: !!i.done, assignee: i.assignee ? String(i.assignee).trim().slice(0, 60) : undefined }))
    : []

  const suppliesNeeded = Array.isArray(body.suppliesNeeded)
    ? body.suppliesNeeded
        .filter(i => i && typeof i.item === 'string' && i.item.trim())
        .slice(0, 100)
        .map(i => ({ item: i.item.trim().slice(0, 160), qty: Math.max(0, Math.min(9999, Math.floor(Number(i.qty ?? 1) || 1))), have: !!i.have }))
    : []

  const { data: { user } } = await sb.auth.getUser()
  const { error } = await sb.from('office_event_notes').upsert({
    event_id: params.id,
    office_notes: String(body.officeNotes ?? '').slice(0, 10000),
    weather_plan: body.weatherPlan ? String(body.weatherPlan).trim().slice(0, 1000) : null,
    setup_checklist: setupChecklist,
    supplies_needed: suppliesNeeded,
    updated_by: user?.id ?? null,
  }, { onConflict: 'event_id' })

  if (error) return NextResponse.json({ ok: false, message: error.message }, { status: 400 })
  return NextResponse.json({ ok: true })
}

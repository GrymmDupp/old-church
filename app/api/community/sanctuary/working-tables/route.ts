import { NextResponse, type NextRequest } from 'next/server'
import { getViewer, canUseCodex } from '@/lib/data/community'
import {
  createWorkingTable,
  duplicateWorkingTable,
  listWorkingTables,
  type WorkingTableInput,
} from '@/lib/data/sanctuary-projects'

export const dynamic = 'force-dynamic'

export async function GET() {
  const v = await getViewer()
  if (!canUseCodex(v)) {
    return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  }
  const tables = await listWorkingTables()
  return NextResponse.json({ ok: true, tables })
}

export async function POST(req: NextRequest) {
  const v = await getViewer()
  if (!canUseCodex(v)) {
    return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  }
  const body = await req.json().catch(() => null)
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json({ ok: false, message: 'Invalid JSON body.' }, { status: 400 })
  }
  const b = body as Record<string, unknown>

  if (typeof b.fromTemplateId === 'string' && b.fromTemplateId.trim()) {
    const dup = await duplicateWorkingTable(b.fromTemplateId.trim(), { fromTemplate: true })
    if (!dup.ok) return NextResponse.json({ ok: false, message: dup.message }, { status: 400 })
    return NextResponse.json({ ok: true, table: dup.table }, { status: 201 })
  }

  const res = await createWorkingTable(b as WorkingTableInput)
  if (!res.ok) return NextResponse.json({ ok: false, message: res.message }, { status: 400 })
  return NextResponse.json({ ok: true, table: res.table }, { status: 201 })
}

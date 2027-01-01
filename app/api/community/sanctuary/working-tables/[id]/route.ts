import { NextResponse, type NextRequest } from 'next/server'
import { getViewer, canUseCodex } from '@/lib/data/community'
import {
  deleteWorkingTable,
  duplicateWorkingTable,
  getWorkingTable,
  saveWorkingTableToBos,
  updateWorkingTable,
  type WorkingTableInput,
} from '@/lib/data/sanctuary-projects'

export const dynamic = 'force-dynamic'

export async function GET(_req: NextRequest, ctx: { params: { id: string } }) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const table = await getWorkingTable(ctx.params.id)
  if (!table) return NextResponse.json({ ok: false, message: 'We couldn’t find what you were looking for. Please go back and try again.' }, { status: 404 })
  return NextResponse.json({ ok: true, table })
}

export async function PATCH(req: NextRequest, ctx: { params: { id: string } }) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const body = await req.json().catch(() => null)
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json({ ok: false, message: 'Invalid JSON body.' }, { status: 400 })
  }
  const res = await updateWorkingTable(ctx.params.id, body as WorkingTableInput)
  if (!res.ok) return NextResponse.json({ ok: false, message: res.message }, { status: 400 })
  return NextResponse.json({ ok: true, table: res.table })
}

export async function POST(req: NextRequest, ctx: { params: { id: string } }) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const body = await req.json().catch(() => null)
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json({ ok: false, message: 'Invalid JSON body.' }, { status: 400 })
  }
  const b = body as Record<string, unknown>
  if (b.action === 'duplicate') {
    const res = await duplicateWorkingTable(ctx.params.id, { fromTemplate: Boolean(b.fromTemplate) })
    if (!res.ok) return NextResponse.json({ ok: false, message: res.message }, { status: 400 })
    return NextResponse.json({ ok: true, table: res.table }, { status: 201 })
  }
  if (b.action === 'save_to_bos') {
    const mode = b.mode === 'archive' ? 'archive' : 'log_completed'
    const res = await saveWorkingTableToBos(ctx.params.id, {
      mode,
      performedAt: typeof b.performedAt === 'string' ? b.performedAt : undefined,
      reflectionNotes: typeof b.reflectionNotes === 'string' ? b.reflectionNotes : undefined,
    })
    if (!res.ok) return NextResponse.json({ ok: false, message: res.message }, { status: 400 })
    return NextResponse.json({ ok: true, bosEntryId: res.bosEntryId, table: res.table })
  }
  return NextResponse.json({ ok: false, message: 'Unknown action.' }, { status: 400 })
}

export async function DELETE(_req: NextRequest, ctx: { params: { id: string } }) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const res = await deleteWorkingTable(ctx.params.id)
  if (!res.ok) return NextResponse.json({ ok: false, message: res.message || 'Delete failed' }, { status: 400 })
  return NextResponse.json({ ok: true })
}

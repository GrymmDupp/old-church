import { NextResponse, type NextRequest } from 'next/server'
import { getViewer, canUseCodex } from '@/lib/data/community'
import {
  copyProjectToBos,
  deleteSanctuaryProject,
  getSanctuaryProject,
  updateSanctuaryProject,
  type ProjectInput,
} from '@/lib/data/sanctuary-projects'

export const dynamic = 'force-dynamic'

export async function GET(_req: NextRequest, ctx: { params: { id: string } }) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const detail = await getSanctuaryProject(ctx.params.id)
  if (!detail) return NextResponse.json({ ok: false, message: 'We couldn’t find what you were looking for. Please go back and try again.' }, { status: 404 })
  return NextResponse.json({ ok: true, ...detail })
}

export async function PATCH(req: NextRequest, ctx: { params: { id: string } }) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const body = await req.json().catch(() => null)
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json({ ok: false, message: 'Invalid JSON body.' }, { status: 400 })
  }
  const res = await updateSanctuaryProject(ctx.params.id, body as ProjectInput)
  if (!res.ok) return NextResponse.json({ ok: false, message: res.message }, { status: 400 })
  return NextResponse.json({ ok: true, project: res.project })
}

export async function POST(req: NextRequest, ctx: { params: { id: string } }) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const body = await req.json().catch(() => null)
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>
  if (b.action === 'copy_to_bos') {
    const res = await copyProjectToBos(ctx.params.id, { markCompleted: Boolean(b.markCompleted) })
    if (!res.ok) return NextResponse.json({ ok: false, message: res.message }, { status: 400 })
    return NextResponse.json({ ok: true, bosEntryId: res.bosEntryId })
  }
  return NextResponse.json({ ok: false, message: 'Unknown action.' }, { status: 400 })
}

export async function DELETE(_req: NextRequest, ctx: { params: { id: string } }) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const res = await deleteSanctuaryProject(ctx.params.id)
  if (!res.ok) return NextResponse.json({ ok: false, message: res.message || 'Delete failed' }, { status: 400 })
  return NextResponse.json({ ok: true })
}

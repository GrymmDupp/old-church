import { NextResponse, type NextRequest } from 'next/server'
import { getViewer, canUseCodex } from '@/lib/data/community'
import {
  addProjectItem,
  removeProjectItem,
  reorderProjectItems,
  type AddProjectItemInput,
} from '@/lib/data/sanctuary-projects'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest, ctx: { params: { id: string } }) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const body = await req.json().catch(() => null)
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json({ ok: false, message: 'Invalid JSON body.' }, { status: 400 })
  }
  const res = await addProjectItem(ctx.params.id, body as AddProjectItemInput)
  if (!res.ok) return NextResponse.json({ ok: false, message: res.message }, { status: 400 })
  return NextResponse.json({ ok: true, item: res.item }, { status: 201 })
}

export async function PATCH(req: NextRequest, ctx: { params: { id: string } }) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const body = await req.json().catch(() => null)
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>
  if (!Array.isArray(b.orderedIds)) {
    return NextResponse.json({ ok: false, message: 'orderedIds array is required.' }, { status: 400 })
  }
  const ids = b.orderedIds.filter((x): x is string => typeof x === 'string')
  const res = await reorderProjectItems(ctx.params.id, ids)
  if (!res.ok) return NextResponse.json({ ok: false, message: res.message || 'Reorder failed' }, { status: 400 })
  return NextResponse.json({ ok: true })
}

export async function DELETE(req: NextRequest, ctx: { params: { id: string } }) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const itemId = req.nextUrl.searchParams.get('itemId')?.trim()
  if (!itemId) return NextResponse.json({ ok: false, message: 'itemId query param required.' }, { status: 400 })
  const res = await removeProjectItem(ctx.params.id, itemId)
  if (!res.ok) return NextResponse.json({ ok: false, message: res.message || 'Remove failed' }, { status: 400 })
  return NextResponse.json({ ok: true })
}

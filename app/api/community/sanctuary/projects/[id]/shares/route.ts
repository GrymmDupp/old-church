import { NextResponse, type NextRequest } from 'next/server'
import { getViewer, canUseCodex } from '@/lib/data/community'
import {
  createProjectShare,
  getSanctuaryProject,
  revokeProjectShare,
} from '@/lib/data/sanctuary-projects'
import type { ProjectShareTier } from '@/lib/community/sanctuary/working-table'

export const dynamic = 'force-dynamic'

export async function GET(_req: NextRequest, ctx: { params: { id: string } }) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const detail = await getSanctuaryProject(ctx.params.id)
  if (!detail) return NextResponse.json({ ok: false, message: 'We couldn’t find what you were looking for. Please go back and try again.' }, { status: 404 })
  return NextResponse.json({ ok: true, shares: detail.shares })
}

export async function POST(req: NextRequest, ctx: { params: { id: string } }) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const body = await req.json().catch(() => null)
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json({ ok: false, message: 'Invalid JSON body.' }, { status: 400 })
  }
  const b = body as Record<string, unknown>
  const tier = String(b.tier ?? '') as ProjectShareTier
  const guildId = typeof b.guildId === 'string' ? b.guildId : null
  const res = await createProjectShare(ctx.params.id, { tier, guildId })
  if (!res.ok) return NextResponse.json({ ok: false, message: res.message }, { status: 400 })
  return NextResponse.json({ ok: true, share: res.share }, { status: 201 })
}

export async function DELETE(req: NextRequest, ctx: { params: { id: string } }) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const shareId = req.nextUrl.searchParams.get('shareId')?.trim()
  if (!shareId) return NextResponse.json({ ok: false, message: 'shareId query param required.' }, { status: 400 })
  const res = await revokeProjectShare(ctx.params.id, shareId)
  if (!res.ok) return NextResponse.json({ ok: false, message: res.message || 'Revoke failed' }, { status: 400 })
  return NextResponse.json({ ok: true })
}

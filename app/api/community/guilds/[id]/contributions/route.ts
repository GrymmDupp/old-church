import { NextRequest, NextResponse } from 'next/server'
import { submitGuildContribution, type ContributionKind } from '@/lib/data/guild-progression'

export const dynamic = 'force-dynamic'

const KINDS = new Set<ContributionKind>(['weekly_focus', 'ezine', 'event_help', 'philanthropy', 'mentoring'])

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const body = await req.json()
    const kind = KINDS.has(body.kind) ? (body.kind as ContributionKind) : 'weekly_focus'
    const res = await submitGuildContribution({
      guildId: params.id,
      tierLevel: typeof body.tierLevel === 'number' ? body.tierLevel : 2,
      kind,
      title: String(body.title || ''),
      description: String(body.description || ''),
      link: typeof body.link === 'string' ? body.link : null,
    })
    return NextResponse.json(res, { status: res.ok ? 201 : 400 })
  } catch (err) {
    return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : 'Invalid request' }, { status: 400 })
  }
}

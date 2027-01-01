import { NextRequest, NextResponse } from 'next/server'
import { getGuildProgressionSnapshot, saveGuildTaskCompletion } from '@/lib/data/guild-badges'

export const dynamic = 'force-dynamic'

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const snap = await getGuildProgressionSnapshot(params.id)
  if (!snap) return NextResponse.json({ ok: false, error: 'We couldn’t find that guild. Please go back and try again.' }, { status: 404 })
  return NextResponse.json({ ok: true, ...snap })
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const body = await req.json()
    const res = await saveGuildTaskCompletion({
      guildSlug: params.id,
      taskId: typeof body.taskId === 'string' ? body.taskId : '',
      action: body.action === 'uncomplete' ? 'uncomplete' : 'complete',
      note: typeof body.note === 'string' ? body.note : null,
      evidenceUrl: typeof body.evidenceUrl === 'string' ? body.evidenceUrl : null,
      bosEntryId: typeof body.bosEntryId === 'string' ? body.bosEntryId : null,
      safetyAcknowledged: Boolean(body.safetyAcknowledged),
    })
    const status = res.ok ? 200 : res.migrationPending ? 503 : 400
    return NextResponse.json(res, { status })
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Invalid request' },
      { status: 400 },
    )
  }
}

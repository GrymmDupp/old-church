import { NextResponse, type NextRequest } from 'next/server'
import { listBosEntries, upsertBosEntry, deleteBosEntry } from '@/lib/data/bos'
import { getViewer, canUseCodex } from '@/lib/data/community'

export const dynamic = 'force-dynamic'

export async function GET() {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const entries = await listBosEntries()
  return NextResponse.json({ ok: true, entries })
}

export async function POST(req: NextRequest) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Sign in to sync your changes.' }, { status: 401 })

  const body = await req.json().catch(() => null)
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ ok: false, message: 'We couldn’t process that request. Please refresh the page and try again.' }, { status: 400 })
  }

  if (body.op === 'delete' && typeof body.id === 'string') {
    await deleteBosEntry(body.id)
    return NextResponse.json({ ok: true })
  }

  const r = await upsertBosEntry({
    id: typeof body.id === 'string' ? body.id : undefined,
    title: typeof body.title === 'string' ? body.title : undefined,
    body: typeof body.body === 'string' ? body.body : '',
    entryType: typeof body.entryType === 'string' ? body.entryType : 'note',
    sectionId: typeof body.sectionId === 'string' ? body.sectionId : null,
    wheelDay: typeof body.wheelDay === 'string' ? body.wheelDay : null,
    bodyFormat: body.bodyFormat === 'plain' ? 'plain' : 'markdown',
    pinned: !!body.pinned,
    moonPhase: typeof body.moonPhase === 'string' ? body.moonPhase : undefined,
    moonIllumination: typeof body.moonIllumination === 'number' ? body.moonIllumination : null,
    entryDate: typeof body.entryDate === 'string' ? body.entryDate : undefined,
    tagsRaw: typeof body.tagsRaw === 'string' ? body.tagsRaw : '',
    linkedEntryIds: Array.isArray(body.linkedEntryIds) ? body.linkedEntryIds : [],
    guildId: typeof body.guildId === 'string' ? body.guildId : undefined,
    uploadIds: Array.isArray(body.uploadIds) ? body.uploadIds : [],
    baseUpdatedAt: typeof body.baseUpdatedAt === 'string' ? body.baseUpdatedAt : null,
  })

  if (!r.ok) {
    if (r.conflict) {
      return NextResponse.json(
        { ok: false, conflict: true, serverUpdatedAt: r.serverUpdatedAt, message: r.message },
        { status: 409 }
      )
    }
    return NextResponse.json({ ok: false, message: r.message }, { status: 400 })
  }

  return NextResponse.json({ ok: true, id: r.id, updatedAt: r.updatedAt })
}

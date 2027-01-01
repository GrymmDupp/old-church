import { NextResponse, type NextRequest } from 'next/server'
import { getViewer, canUseCodex } from '@/lib/data/community'
import { listForagingEntries, createForagingEntry } from '@/lib/data/foraging'

export const dynamic = 'force-dynamic'

export async function GET() {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const entries = await listForagingEntries(100)
  return NextResponse.json({ ok: true, entries })
}

export async function POST(req: NextRequest) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const body = await req.json().catch(() => null)
  if (!body) return NextResponse.json({ ok: false, message: 'We couldn’t process that request. Please refresh the page and try again.' }, { status: 400 })
  const r = await createForagingEntry({
    observedOn: body.observedOn,
    kind: body.kind,
    codexEntryId: body.codexEntryId,
    unidentifiedName: body.unidentifiedName,
    photoUploadId: body.photoUploadId,
    habitat: body.habitat,
    locationNote: body.locationNote,
    usdaZone: body.usdaZone,
    season: body.season,
    weatherNote: body.weatherNote,
    confidence: body.confidence,
    verifiedChecks: Array.isArray(body.verifiedChecks) ? body.verifiedChecks : [],
    notes: body.notes,
    tags: Array.isArray(body.tags) ? body.tags : [],
  })
  if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: 400 })
  return NextResponse.json({ ok: true, entry: r.entry }, { status: 201 })
}

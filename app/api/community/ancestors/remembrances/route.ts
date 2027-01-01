import { NextRequest, NextResponse } from 'next/server'
import { listAncestorRemembrances, createAncestorRemembrance, deleteAncestorRemembrance } from '@/lib/data/ancestors'
import { buildRemembrancesIcs } from '@/lib/community/ancestors'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const items = await listAncestorRemembrances()
  if (req.nextUrl.searchParams.get('format') === 'ics') {
    const ics = buildRemembrancesIcs(items)
    return new NextResponse(ics, {
      status: 200,
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': 'attachment; filename="purple-door-ancestor-remembrances.ics"',
      },
    })
  }
  return NextResponse.json({ ok: true, items })
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const res = await createAncestorRemembrance({
      honoredName: String(body.honoredName || ''),
      relationship: typeof body.relationship === 'string' ? body.relationship : null,
      kind: typeof body.kind === 'string' ? body.kind : 'beloved_dead',
      remembranceDate: typeof body.remembranceDate === 'string' ? body.remembranceDate : null,
      annualRecurrence: body.annualRecurrence !== false,
      placeNote: typeof body.placeNote === 'string' ? body.placeNote : null,
      eraNote: typeof body.eraNote === 'string' ? body.eraNote : null,
      offeringNote: typeof body.offeringNote === 'string' ? body.offeringNote : null,
      storyNote: typeof body.storyNote === 'string' ? body.storyNote : null,
    })
    return NextResponse.json(res, { status: res.ok ? 201 : 400 })
  } catch (err) {
    return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : 'Invalid request' }, { status: 400 })
  }
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('id') || ''
  if (!id) return NextResponse.json({ ok: false, error: 'id required' }, { status: 400 })
  const res = await deleteAncestorRemembrance(id)
  return NextResponse.json(res, { status: res.ok ? 200 : 400 })
}

import { NextResponse, type NextRequest } from 'next/server'
import { getViewer, canUseCodex } from '@/lib/data/community'
import {
  getDivinationPrefs,
  saveDivinationPrefs,
  listDivinationDraws,
  saveDivinationDraw,
  saveOracleDraw,
  clearDivinationHistory,
} from '@/lib/data/divination'

export const dynamic = 'force-dynamic'

export async function GET() {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const [prefs, draws] = await Promise.all([getDivinationPrefs(), listDivinationDraws(100)])
  return NextResponse.json({ ok: true, prefs, draws })
}

export async function POST(req: NextRequest) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const body = await req.json().catch(() => null)
  if (!body || !Array.isArray(body.cards)) {
    return NextResponse.json({ ok: false, message: 'We couldn’t process that request. Please refresh the page and try again.' }, { status: 400 })
  }
  if (body.oracle === 'oracle-light' || body.oracle === 'shadow-oracle') {
    const r = await saveOracleDraw({
      variant: body.oracle,
      cards: body.cards.map((c: { positionIndex?: number; positionLabel?: string; number?: number }) => ({
        positionIndex: Number(c.positionIndex) || 0,
        positionLabel: typeof c.positionLabel === 'string' ? c.positionLabel : 'Card',
        number: Number(c.number),
      })),
    })
    if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: 400 })
    return NextResponse.json({ ok: true, draw: r.draw }, { status: 201 })
  }
  const r = await saveDivinationDraw({
    deck: body.deck === 'elder_futhark' ? 'elder_futhark' : 'tarot_rws',
    spread: body.spread ?? 'daily_one',
    spreadVariant: body.spreadVariant ?? null,
    reversalsEnabled: Boolean(body.reversalsEnabled),
    question: typeof body.question === 'string' ? body.question : undefined,
    firstImpression: typeof body.firstImpression === 'string' ? body.firstImpression : undefined,
    cards: body.cards,
  })
  if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: 400 })
  return NextResponse.json({ ok: true, draw: r.draw }, { status: 201 })
}

export async function PATCH(req: NextRequest) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const body = await req.json().catch(() => null)
  if (!body) return NextResponse.json({ ok: false, message: 'We couldn’t process that request. Please refresh the page and try again.' }, { status: 400 })
  const r = await saveDivinationPrefs({
    defaultDeck: body.defaultDeck,
    reversalsTarot: body.reversalsTarot,
    reversalsRunes: body.reversalsRunes,
    dailyDeck: body.dailyDeck,
  })
  if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: 400 })
  return NextResponse.json({ ok: true, prefs: r.prefs })
}

export async function DELETE() {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const r = await clearDivinationHistory()
  if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: 400 })
  return NextResponse.json({ ok: true })
}

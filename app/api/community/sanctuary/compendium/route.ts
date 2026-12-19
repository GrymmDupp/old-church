import { NextResponse, type NextRequest } from 'next/server'
import { getViewer, canUseCodex } from '@/lib/data/community'
import {
  getIntentionCorrespondences,
  listIntentionSummaries,
  searchCompendiumEntries,
} from '@/lib/community/sanctuary/compendium-picker'
import type { WorkingZoneId } from '@/lib/community/sanctuary/working-table'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const v = await getViewer()
  if (!canUseCodex(v)) {
    return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  }

  const sp = req.nextUrl.searchParams
  const intention = sp.get('intention')?.trim()
  const q = sp.get('q')?.trim() ?? ''
  const zone = sp.get('zone')?.trim() as WorkingZoneId | undefined
  const limit = Number(sp.get('limit') ?? 24)

  if (intention) {
    const res = getIntentionCorrespondences(intention)
    return NextResponse.json({ ok: true, ...res })
  }

  if (sp.get('listIntentions') === '1') {
    return NextResponse.json({ ok: true, intentions: listIntentionSummaries() })
  }

  const items = searchCompendiumEntries(q, { zone: zone || undefined, limit })
  return NextResponse.json({ ok: true, items })
}

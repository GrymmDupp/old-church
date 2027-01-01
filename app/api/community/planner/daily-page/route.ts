import { NextResponse, type NextRequest } from 'next/server'
import { getViewer, canUseCodex } from '@/lib/data/community'
import { saveDailyPage } from '@/lib/data/daily-pages'
import { isIsoDate } from '@/lib/planner-2027/daily'
import { createServerSupabase } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export async function PUT(req: NextRequest) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const body = await req.json().catch(() => null)
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ ok: false, message: 'Invalid daily page.' }, { status: 400 })
  }
  const b = body as Record<string, unknown>
  const date = typeof b.date === 'string' ? b.date : ''
  if (!isIsoDate(date)) return NextResponse.json({ ok: false, message: 'Invalid date.' }, { status: 400 })
  const text = (k: string) => (typeof b[k] === 'string' ? (b[k] as string).slice(0, 8000) : '')
  const result = await saveDailyPage(date, {
    intention: text('intention'),
    notes: text('notes'),
    workings: text('workings'),
    gratitude: text('gratitude'),
  })
  if (!result.ok) return NextResponse.json({ ok: false, message: result.message }, { status: 400 })

  let sectionId = ''
  const sb = await createServerSupabase()
  if (sb) {
    const { data } = await sb.from('bos_sections').select('id').eq('starter_key', 'daily-pages').maybeSingle()
    sectionId = data?.id ?? ''
  }
  return NextResponse.json({ ok: true, id: result.id, sectionId })
}

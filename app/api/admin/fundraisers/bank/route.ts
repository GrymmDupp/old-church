import { NextResponse, type NextRequest } from 'next/server'
import { checkOfficeAccess } from '@/lib/data/admin'
import { createServerSupabase } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  const office = await checkOfficeAccess()
  if (!office.ok) return NextResponse.json({ ok: false, message: 'Office access required.' }, { status: 403 })
  const b = await req.json().catch(() => null)
  if (!b || typeof b !== 'object') return NextResponse.json({ ok: false, message: 'Invalid request.' }, { status: 400 })
  const sb = createServerSupabase()!

  if (b.kind === 'charity') {
    const guildName = String(b.guildName ?? '').trim()
    const charityName = String(b.charityName ?? '').trim()
    if (!guildName || !charityName) {
      return NextResponse.json({ ok: false, message: 'Guild name and charity/cause are required.' }, { status: 400 })
    }
    const { error } = await sb.from('fundraiser_guild_charities').insert({
      guild_name: guildName,
      charity_name: charityName,
      status: ['active', 'planned', 'archived'].includes(String(b.status)) ? String(b.status) : 'active',
      notes: String(b.notes ?? '').trim(),
    })
    if (error) return NextResponse.json({ ok: false, message: error.message }, { status: 400 })
    return NextResponse.json({ ok: true })
  }

  if (b.kind === 'idea') {
    const title = String(b.title ?? '').trim()
    if (!title) return NextResponse.json({ ok: false, message: 'Idea title is required.' }, { status: 400 })
    const { error } = await sb.from('fundraiser_future_ideas').insert({
      guild_charity_id: b.guildCharityId ? String(b.guildCharityId) : null,
      guild_name: String(b.guildName ?? '').trim(),
      charity_name: String(b.charityName ?? '').trim(),
      title,
      format: String(b.format ?? '').trim(),
      est_potential: String(b.estPotential ?? '').trim(),
      season_priority: String(b.seasonPriority ?? '').trim(),
      notes: String(b.notes ?? '').trim(),
      added_by: office.userId,
    })
    if (error) return NextResponse.json({ ok: false, message: error.message }, { status: 400 })
    return NextResponse.json({ ok: true })
  }

  return NextResponse.json({ ok: false, message: 'Unknown record type.' }, { status: 400 })
}

export async function DELETE(req: NextRequest) {
  const office = await checkOfficeAccess()
  if (!office.ok) return NextResponse.json({ ok: false, message: 'Office access required.' }, { status: 403 })
  const kind = req.nextUrl.searchParams.get('kind')
  const id = req.nextUrl.searchParams.get('id')
  if (!kind || !id) return NextResponse.json({ ok: false, message: 'Missing parameters.' }, { status: 400 })
  const sb = createServerSupabase()!
  const table = kind === 'charity' ? 'fundraiser_guild_charities' : kind === 'idea' ? 'fundraiser_future_ideas' : null
  if (!table) return NextResponse.json({ ok: false, message: 'Unknown record type.' }, { status: 400 })
  const { error } = await sb.from(table).delete().eq('id', id)
  if (error) return NextResponse.json({ ok: false, message: error.message }, { status: 400 })
  return NextResponse.json({ ok: true })
}

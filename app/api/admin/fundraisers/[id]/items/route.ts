import { NextResponse, type NextRequest } from 'next/server'
import { checkOfficeAccess } from '@/lib/data/admin'
import { createServerSupabase } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest, ctx: { params: { id: string } }) {
  const office = await checkOfficeAccess()
  if (!office.ok) return NextResponse.json({ ok: false, message: 'Office access required.' }, { status: 403 })
  const b = await req.json().catch(() => null)
  if (!b || typeof b !== 'object') return NextResponse.json({ ok: false, message: 'Invalid JSON.' }, { status: 400 })
  const name = String(b.name ?? '').trim()
  if (name.length < 1) return NextResponse.json({ ok: false, message: 'Item name is required.' }, { status: 400 })
  const priceCents = Math.max(0, Math.round(Number(b.priceDollars ?? 0) * 100))
  const quantityLimit = b.quantityLimit !== '' && b.quantityLimit !== null && b.quantityLimit !== undefined
    ? Math.max(0, Math.floor(Number(b.quantityLimit)))
    : null
  const sortOrder = Number.isFinite(Number(b.sortOrder)) ? Math.floor(Number(b.sortOrder)) : 0

  const sb = createServerSupabase()!
  const { data, error } = await sb
    .from('fundraiser_items')
    .insert({
      fundraiser_id: ctx.params.id,
      name,
      description: String(b.description ?? '').trim(),
      price_cents: priceCents,
      quantity_limit: quantityLimit,
      sort_order: sortOrder,
      active: true,
    })
    .select('id')
    .single()
  if (error || !data) return NextResponse.json({ ok: false, message: error?.message || 'Could not add item.' }, { status: 400 })
  return NextResponse.json({ ok: true, id: (data as { id: string }).id })
}

export async function PATCH(req: NextRequest, ctx: { params: { id: string } }) {
  const office = await checkOfficeAccess()
  if (!office.ok) return NextResponse.json({ ok: false, message: 'Office access required.' }, { status: 403 })
  const b = await req.json().catch(() => null)
  if (!b || !b.itemId) return NextResponse.json({ ok: false, message: 'Missing item id.' }, { status: 400 })

  const update: Record<string, unknown> = { updated_at: new Date().toISOString() }
  if (b.name !== undefined) update.name = String(b.name).trim()
  if (b.description !== undefined) update.description = String(b.description).trim()
  if (b.priceDollars !== undefined) update.price_cents = Math.max(0, Math.round(Number(b.priceDollars) * 100))
  if (b.quantityLimit !== undefined) {
    update.quantity_limit = b.quantityLimit === '' || b.quantityLimit === null ? null : Math.max(0, Math.floor(Number(b.quantityLimit)))
  }
  if (b.sortOrder !== undefined) update.sort_order = Math.floor(Number(b.sortOrder) || 0)
  if (b.active !== undefined) update.active = Boolean(b.active)

  const sb = createServerSupabase()!
  const { error } = await sb
    .from('fundraiser_items')
    .update(update)
    .eq('id', String(b.itemId))
    .eq('fundraiser_id', ctx.params.id)
  if (error) return NextResponse.json({ ok: false, message: error.message }, { status: 400 })
  return NextResponse.json({ ok: true })
}

export async function DELETE(req: NextRequest, ctx: { params: { id: string } }) {
  const office = await checkOfficeAccess()
  if (!office.ok) return NextResponse.json({ ok: false, message: 'Office access required.' }, { status: 403 })
  const itemId = req.nextUrl.searchParams.get('itemId')
  if (!itemId) return NextResponse.json({ ok: false, message: 'Missing item id.' }, { status: 400 })
  const sb = createServerSupabase()!
  const { error } = await sb.from('fundraiser_items').delete().eq('id', itemId).eq('fundraiser_id', ctx.params.id)
  if (error) return NextResponse.json({ ok: false, message: error.message }, { status: 400 })
  return NextResponse.json({ ok: true })
}

import { NextResponse, type NextRequest } from 'next/server'
import { getViewer, canUseCodex } from '@/lib/data/community'
import { createServerSupabase } from '@/lib/supabase/server'
import { isStripePaymentsConnected } from '@/lib/data/fundraisers'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  const v = await getViewer()
  if (!canUseCodex(v) || v.kind !== 'member') {
    return NextResponse.json({ ok: false, message: 'Please sign in as a community member to place an order.' }, { status: 401 })
  }
  const b = await req.json().catch(() => null)
  if (!b || typeof b !== 'object') {
    return NextResponse.json({ ok: false, message: 'Invalid order request.' }, { status: 400 })
  }

  const fundraiserId = String(b.fundraiserId ?? '').trim()
  const memberName = String(b.memberName ?? '').trim()
  const memberEmail = String(b.memberEmail ?? '').trim()
  const memberPhone = String(b.memberPhone ?? '').trim() || null
  const fulfillmentMethod = b.fulfillmentMethod === 'shipping' ? 'shipping' : 'pickup'
  const shippingAddress = fulfillmentMethod === 'shipping' ? String(b.shippingAddress ?? '').trim() : null
  const notes = String(b.notes ?? '').trim().slice(0, 1000) || null
  const donorRecognitionOptIn = Boolean(b.donorRecognitionOptIn)
  const donorDisplayName = donorRecognitionOptIn
    ? (String(b.donorDisplayName ?? '').trim().slice(0, 100) || memberName)
    : null

  const requestedItems = Array.isArray(b.items) ? (b.items as { itemId: string; quantity: number }[]) : []
  const cleanedLines = requestedItems
    .map(x => ({ itemId: String(x.itemId ?? ''), quantity: Math.floor(Number(x.quantity ?? 0)) }))
    .filter(x => x.itemId && x.quantity > 0)

  if (!fundraiserId || !cleanedLines.length) {
    return NextResponse.json({ ok: false, message: 'Please choose at least one item.' }, { status: 400 })
  }
  if (!memberName || !memberEmail) {
    return NextResponse.json({ ok: false, message: 'Please include your name and email address.' }, { status: 400 })
  }
  if (fulfillmentMethod === 'shipping' && !shippingAddress) {
    return NextResponse.json({ ok: false, message: 'Please enter a shipping address.' }, { status: 400 })
  }

  const sb = createServerSupabase()!
  const { data: f } = await sb
    .from('fundraisers')
    .select('id, status, pickup_enabled, shipping_enabled, shipping_flat_cents')
    .eq('id', fundraiserId)
    .eq('status', 'live')
    .maybeSingle()

  if (!f) {
    return NextResponse.json({ ok: false, message: 'This fundraiser is not currently open for orders.' }, { status: 400 })
  }
  if (fulfillmentMethod === 'pickup' && !f.pickup_enabled) {
    return NextResponse.json({ ok: false, message: 'Pickup is not enabled for this fundraiser.' }, { status: 400 })
  }
  if (fulfillmentMethod === 'shipping' && !f.shipping_enabled) {
    return NextResponse.json({ ok: false, message: 'Shipping is not enabled for this fundraiser.' }, { status: 400 })
  }

  const { data: dbItems } = await sb
    .from('fundraiser_items')
    .select('id, name, price_cents, active')
    .eq('fundraiser_id', fundraiserId)
    .eq('active', true)

  const itemMap = new Map<string, { id: string; name: string; price_cents: number }>()
  for (const it of (dbItems ?? []) as { id: string; name: string; price_cents: number }[]) {
    itemMap.set(it.id, it)
  }

  const resolvedLines: { item_id: string; item_name: string; unit_price_cents: number; quantity: number }[] = []
  let subtotalCents = 0
  for (const line of cleanedLines) {
    const dbIt = itemMap.get(line.itemId)
    if (!dbIt) continue
    subtotalCents += dbIt.price_cents * line.quantity
    resolvedLines.push({
      item_id: dbIt.id,
      item_name: dbIt.name,
      unit_price_cents: dbIt.price_cents,
      quantity: line.quantity,
    })
  }
  if (!resolvedLines.length) {
    return NextResponse.json({ ok: false, message: 'No valid items were selected.' }, { status: 400 })
  }

  const shippingCents = fulfillmentMethod === 'shipping' ? Number(f.shipping_flat_cents ?? 0) : 0
  const totalCents = subtotalCents + shippingCents

  // No live payments are collected yet; orders are saved as 'reserved' (or 'pending_payment' once connected).
  const initialStatus = isStripePaymentsConnected() ? 'pending_payment' : 'reserved'

  const { data: orderRow, error: orderErr } = await sb
    .from('fundraiser_orders')
    .insert({
      fundraiser_id: fundraiserId,
      user_id: v.userId,
      member_name: memberName.slice(0, 120),
      member_email: memberEmail.slice(0, 160),
      member_phone: memberPhone ? memberPhone.slice(0, 40) : null,
      fulfillment_method: fulfillmentMethod,
      shipping_address: shippingAddress ? shippingAddress.slice(0, 400) : null,
      subtotal_cents: subtotalCents,
      shipping_cents: shippingCents,
      total_cents: totalCents,
      status: initialStatus,
      notes,
      donor_recognition_opt_in: donorRecognitionOptIn,
      donor_display_name: donorDisplayName,
    })
    .select('id')
    .single()

  if (orderErr || !orderRow) {
    return NextResponse.json({ ok: false, message: orderErr?.message || 'Could not save your order.' }, { status: 400 })
  }

  const orderId = (orderRow as { id: string }).id
  const { error: lineErr } = await sb
    .from('fundraiser_order_items')
    .insert(resolvedLines.map(l => ({ ...l, order_id: orderId })))

  if (lineErr) {
    return NextResponse.json({ ok: false, message: 'Order saved, but items could not be attached.' }, { status: 400 })
  }

  return NextResponse.json({ ok: true, id: orderId, status: initialStatus })
}

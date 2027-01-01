'use server'

import { revalidatePath } from 'next/cache'
import { randomBytes } from 'node:crypto'
import { createServiceSupabase } from '@/lib/supabase/server'
import { createBtvOrder, getBtvViewerContext, submitMakerApplication } from '@/lib/data/beyond-the-veil'
import { slugifyBtv } from '@/lib/beyond-the-veil/types'

export type OrderFormState =
  | { status: 'idle' }
  | { status: 'ok'; orderNumber: string; kind: 'reserve' | 'inquire' | 'trade_offer' }
  | { status: 'error'; message: string }

export async function createBtvOrderAction(
  _prev: OrderFormState,
  form: FormData,
): Promise<OrderFormState> {
  const rawKind = String(form.get('orderKind') ?? 'reserve')
  const orderKind =
    rawKind === 'trade_offer' ? 'trade_offer' : rawKind === 'inquire' ? 'inquire' : 'reserve'

  const rawPickup = String(form.get('pickupMethod') ?? 'main_st')
  const pickupMethod =
    rawPickup === 'market' ? 'market' : rawPickup === 'discuss' ? 'discuss' : 'main_st'

  const rawPay = String(form.get('paymentPreference') ?? 'cash_in_store')
  const paymentPreference =
    rawPay === 'barter_trade' ? 'barter_trade' : rawPay === 'discuss' ? 'discuss' : 'cash_in_store'

  const res = await createBtvOrder({
    productId: String(form.get('productId') ?? ''),
    orderKind,
    buyerName: String(form.get('buyerName') ?? ''),
    buyerEmail: String(form.get('buyerEmail') ?? ''),
    buyerPhone: String(form.get('buyerPhone') ?? ''),
    quantity: Number(form.get('quantity') ?? 1),
    selectedVariant: String(form.get('selectedVariant') ?? ''),
    pickupMethod,
    paymentPreference,
    tradeOfferDetails: String(form.get('tradeOfferDetails') ?? ''),
    buyerNote: String(form.get('buyerNote') ?? ''),
  })

  if (!res.ok) return { status: 'error', message: res.message }
  revalidatePath('/admin/shop')
  revalidatePath('/beyond-the-veil/dashboard')
  return { status: 'ok', orderNumber: res.orderNumber, kind: orderKind }
}

export async function applyMakerAction(form: FormData): Promise<void> {
  const lanesRaw = String(form.get('craftLanes') ?? '')
  const craftLanes = lanesRaw
    .split(',')
    .map(s => s.trim())
    .filter(Boolean)

  await submitMakerApplication({
    displayName: String(form.get('displayName') ?? ''),
    studioName: String(form.get('studioName') ?? ''),
    town: String(form.get('town') ?? ''),
    bio: String(form.get('bio') ?? ''),
    craftLanes,
    marketsSchedule: String(form.get('marketsSchedule') ?? ''),
    etsyUrl: String(form.get('etsyUrl') ?? ''),
    facebookUrl: String(form.get('facebookUrl') ?? ''),
  })

  revalidatePath('/beyond-the-veil/apply')
  revalidatePath('/beyond-the-veil/dashboard')
  revalidatePath('/admin/shop')
}

export async function createMakerProductAction(form: FormData): Promise<void> {
  const viewer = await getBtvViewerContext()
  if (!viewer.signedIn || !viewer.maker || viewer.maker.approvalStatus !== 'approved' || !viewer.maker.shopId) {
    return
  }
  const sb = createServiceSupabase()
  if (!sb) return

  const title = String(form.get('title') ?? '').trim().slice(0, 160)
  if (title.length < 2) return

  const priceDollars = String(form.get('priceDollars') ?? '').trim()
  const parsedPrice = priceDollars ? Math.round(Number(priceDollars) * 100) : null
  const priceCents = parsedPrice !== null && Number.isFinite(parsedPrice) && parsedPrice >= 0 ? parsedPrice : null

  const slugBase = slugifyBtv(viewer.maker.slug + '-' + title) || 'item'
  const slug = slugBase + '-' + randomBytes(2).toString('hex')
  const submitForApproval = form.get('submitForApproval') === 'on'

  const moonTags = String(form.get('moonTags') ?? '').split(',').map(s => s.trim()).filter(Boolean).slice(0, 8)
  const botanicalTags = String(form.get('botanicalTags') ?? '').split(',').map(s => s.trim()).filter(Boolean).slice(0, 12)

  await sb.from('btv_products').insert({
    shop_id: viewer.maker.shopId,
    maker_id: viewer.maker.id,
    slug,
    title,
    subtitle: String(form.get('subtitle') ?? '').trim().slice(0, 200) || null,
    story: String(form.get('story') ?? '').trim().slice(0, 3000) || null,
    category: String(form.get('category') ?? 'Handcrafted').trim().slice(0, 60) || 'Handcrafted',
    ingredients_materials: String(form.get('ingredientsMaterials') ?? '').trim().slice(0, 1500) || null,
    size_weight: String(form.get('sizeWeight') ?? '').trim().slice(0, 120) || null,
    price_cents: priceCents,
    ownership_type: 'maker_consignment',
    online_qty: Math.max(0, Math.floor(Number(form.get('onlineQty') ?? 0) || 0)),
    instore_qty: Math.max(0, Math.floor(Number(form.get('instoreQty') ?? 0) || 0)),
    low_stock_threshold: Math.max(0, Math.floor(Number(form.get('lowStockThreshold') ?? 3) || 3)),
    made_to_order: form.get('madeToOrder') === 'on',
    pickup_main_st: form.get('pickupMainSt') === 'on',
    pickup_market: form.get('pickupMarket') === 'on',
    accepts_cash: form.get('acceptsCash') !== 'off',
    accepts_barter_trade: form.get('acceptsBarterTrade') === 'on',
    moon_tags: moonTags,
    botanical_tags: botanicalTags,
    allergen_safety_notes: String(form.get('allergenSafetyNotes') ?? '').trim().slice(0, 1000) || null,
    status: submitForApproval ? 'pending_approval' : 'draft',
  })

  revalidatePath('/beyond-the-veil/dashboard')
  revalidatePath('/admin/shop')
}

export async function updateMakerOrderStatusAction(form: FormData): Promise<void> {
  const viewer = await getBtvViewerContext()
  if (!viewer.signedIn || (!viewer.maker && !viewer.isShopAdmin)) return
  const sb = createServiceSupabase()
  if (!sb) return

  const orderId = String(form.get('orderId') ?? '')
  const status = String(form.get('status') ?? '')
  const staffNote = String(form.get('staffNote') ?? '').trim().slice(0, 1000)
  if (!orderId || !['new', 'confirmed', 'ready_for_pickup', 'completed', 'cancelled'].includes(status)) return

  let q = sb.from('btv_orders').update({ status, staff_note: staffNote || null, updated_at: new Date().toISOString() }).eq('id', orderId)
  if (!viewer.isShopAdmin && viewer.maker) {
    q = q.eq('maker_id', viewer.maker.id)
  }
  await q
  revalidatePath('/beyond-the-veil/dashboard')
  revalidatePath('/admin/shop')
}

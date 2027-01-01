'use server'
import { BTV_BARTER_ENABLED } from '@/lib/beyond-the-veil/types'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { randomBytes } from 'node:crypto'
import { createServiceSupabase } from '@/lib/supabase/server'
import { createBtvOrder, getBtvViewerContext, submitMakerApplication } from '@/lib/data/beyond-the-veil'
import { slugifyBtv } from '@/lib/beyond-the-veil/types'
import { relatedIdsFromForm } from '@/lib/shop/related-form'
import { uploadBtvPhoto } from '@/lib/beyond-the-veil/photos'
import { containsMarketplaceLink, normalizeMakerLink } from '@/lib/beyond-the-veil/maker-links'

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

  const application = await submitMakerApplication({
    displayName: String(form.get('displayName') ?? ''),
    studioName: String(form.get('studioName') ?? ''),
    town: String(form.get('town') ?? ''),
    bio: String(form.get('bio') ?? ''),
    craftLanes,
    marketsSchedule: String(form.get('marketsSchedule') ?? ''),
    websiteUrl: String(form.get('websiteUrl') ?? form.get(['e', 't', 's', 'y', 'Url'].join('')) ?? ''),
    facebookUrl: String(form.get('facebookUrl') ?? ''),
  })

  revalidatePath('/beyond-the-veil/apply')
  revalidatePath('/beyond-the-veil/dashboard')
  revalidatePath('/admin/shop')

  if (!application.ok && application.field === 'link') redirect('/beyond-the-veil/apply?error=link')
  if (application.ok && application.privateLinks) redirect('/beyond-the-veil/apply?links=private')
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
  if (form.get('returnTo') === 'pieces' && !String(form.get('category') ?? '').trim()) {
    redirect('/beyond-the-veil/dashboard/add?notice=category')
  }

  const priceDollars = String(form.get('priceDollars') ?? '').trim()
  const parsedPrice = priceDollars ? Math.round(Number(priceDollars) * 100) : null
  const priceCents = parsedPrice !== null && Number.isFinite(parsedPrice) && parsedPrice >= 0 ? parsedPrice : null

  const slugBase = slugifyBtv(viewer.maker.slug + '-' + title) || 'item'
  const slug = slugBase + '-' + randomBytes(2).toString('hex')
  const publishNow = form.get('publishNow') === 'on'
  const submitForApproval = form.get('submitForApproval') === 'on'

  const moonTags = String(form.get('moonTags') ?? '').split(',').map(s => s.trim()).filter(Boolean).slice(0, 8)
  const botanicalTags = String(form.get('botanicalTags') ?? '').split(',').map(s => s.trim()).filter(Boolean).slice(0, 12)

  const photoFiles = form.getAll('photos').filter(f => typeof f !== 'string' && f && (f as File).size > 0)
  const photos: string[] = []
  if (photoFiles.length) {
    for (const file of photoFiles.slice(0, 6)) {
      const uploaded = await uploadBtvPhoto(sb, viewer.userId!, file, 'product')
      if (!uploaded.ok) redirect('/beyond-the-veil/dashboard/add?notice=photo-error')
      if (uploaded.url) photos.push(uploaded.url)
    }
  } else {
    const photo = await uploadBtvPhoto(sb, viewer.userId!, form.get('photo'), 'product')
    if (!photo.ok) redirect('/beyond-the-veil/dashboard?notice=photo-error#add-listing')
    if (photo.url) photos.push(photo.url)
  }

  const { error: insertError } = await sb.from('btv_products').insert({
    photos,
    price_pending: priceCents === null,
    shop_id: viewer.maker.shopId,
    maker_id: viewer.maker.id,
    slug,
    title,
    subtitle: form.get('consultFirst') === 'on' ? 'Consult first' : (String(form.get('subtitle') ?? '').trim().slice(0, 200) || null),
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
    accepts_barter_trade: BTV_BARTER_ENABLED && form.get('acceptsBarterTrade') === 'on',
    moon_tags: moonTags,
    botanical_tags: botanicalTags,
    related_compendium_ids: relatedIdsFromForm(form) ?? [],
    allergen_safety_notes: String(form.get('allergenSafetyNotes') ?? '').trim().slice(0, 1000) || null,
    status: publishNow ? 'published' : submitForApproval ? 'pending_approval' : 'draft',
    approved_at: publishNow ? new Date().toISOString() : null,
  })
  if (insertError) redirect('/beyond-the-veil/dashboard?notice=save-error#add-listing')

  revalidatePath('/beyond-the-veil/dashboard')
  revalidatePath('/admin/shop')

  const listingHasPrivateLinks = Array.from(form.values()).some(value => typeof value === 'string' && containsMarketplaceLink(value))
  if (form.get('returnTo') === 'pieces') {
    redirect('/beyond-the-veil/dashboard/pieces' + (listingHasPrivateLinks ? '?notice=listing-private-links' : ''))
  }
  if (listingHasPrivateLinks) redirect('/beyond-the-veil/dashboard?notice=listing-private-links#add-listing')
  redirect('/beyond-the-veil/dashboard/pieces')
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

function studioRedirect(notice: string): never {
  redirect('/beyond-the-veil/dashboard/shop?notice=' + notice)
}

/** Maker saves shop name, bio, and logo from Maker Studio. */
export async function updateMakerShopAction(form: FormData): Promise<void> {
  const viewer = await getBtvViewerContext()
  if (!viewer.signedIn || !viewer.userId || !viewer.maker || viewer.maker.approvalStatus !== 'approved') {
    redirect('/beyond-the-veil/dashboard')
  }
  const sb = createServiceSupabase()
  if (!sb) studioRedirect('save-error')

  const name = String(form.get('shopName') ?? '').trim().slice(0, 120)
  const bio = String(form.get('shopBio') ?? '').trim().slice(0, 2000)
  if (name.length < 2) studioRedirect('name-missing')

  const linkFields = [
    ['facebook', 'facebookUrl'],
    ['instagram', 'instagramUrl'],
    ['tiktok', 'tiktokUrl'],
    ['website', 'websiteUrl'],
  ] as const
  const hasLinkFields = linkFields.some(([, field]) => form.has(field))
  let links: Record<string, string> = {}
  let privateLinks = containsMarketplaceLink(bio) || containsMarketplaceLink(name)

  if (hasLinkFields) {
    const { data: current, error: linkError } = await sb
      .from('btv_makers')
      .select('external_links')
      .eq('id', viewer.maker.id)
      .single()
    if (linkError || !current) studioRedirect('save-error')
    if (current?.external_links && typeof current.external_links === 'object' && !Array.isArray(current.external_links)) {
      links = { ...(current.external_links as Record<string, string>) }
    }
    for (const [key, field] of linkFields) {
      if (!form.has(field)) continue
      const value = String(form.get(field) ?? '').trim().slice(0, 1000)
      if (!value) {
        delete links[key]
      } else if (containsMarketplaceLink(value)) {
        privateLinks = true
        // The database saves this link privately and keeps any previous public link.
        links[key] = value
      } else {
        const normalized = normalizeMakerLink(value)
        if (!normalized) studioRedirect('link-error')
        links[key] = /^[a-z][a-z0-9+.-]*:/i.test(value) ? value : normalized!
      }
    }
  }

  let shopId = viewer.maker.shopId
  if (!shopId) {
    let slug = slugifyBtv(name) || 'maker'
    const { data: taken } = await sb.from('btv_shops').select('id').eq('slug', slug).maybeSingle()
    if (taken) slug = slug + '-' + randomBytes(2).toString('hex')
    const { data: created } = await sb
      .from('btv_shops')
      .insert({ slug, name, description: bio || null, shop_kind: 'maker', town: viewer.maker.town, status: 'active' })
      .select('id')
      .single()
    if (!created) studioRedirect('save-error')
    shopId = String((created as { id: string }).id)
    await sb.from('btv_makers').update({ shop_id: shopId }).eq('id', viewer.maker.id)
  }

  const logo = await uploadBtvPhoto(sb, viewer.userId, form.get('logo'), 'logo')
  if (!logo.ok) studioRedirect('photo-error')

  const shopUpdate: Record<string, unknown> = { name, description: bio || null, updated_at: new Date().toISOString() }
  if (logo.url) shopUpdate.logo_url = logo.url
  if (form.get('removeLogo') === 'on') shopUpdate.logo_url = null
  const { error } = await sb.from('btv_shops').update(shopUpdate).eq('id', shopId)
  if (error) studioRedirect('save-error')

  const { error: makerError } = await sb
    .from('btv_makers')
    .update({
      studio_name: name,
      bio: bio || null,
      ...(hasLinkFields ? { external_links: links } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq('id', viewer.maker.id)
  if (makerError) studioRedirect('save-error')

  revalidatePath('/beyond-the-veil/dashboard')
  revalidatePath('/beyond-the-veil/makers/' + viewer.maker.slug)
  revalidatePath('/beyond-the-veil')
  studioRedirect(privateLinks ? 'shop-private-links' : 'shop-saved')
}

/** Approved maker publishes, unpublishes, or adds a photo to one of their own listings. */
export async function updateMakerListingAction(form: FormData): Promise<void> {
  const viewer = await getBtvViewerContext()
  if (!viewer.signedIn || !viewer.userId || !viewer.maker || viewer.maker.approvalStatus !== 'approved') {
    redirect('/beyond-the-veil/dashboard')
  }
  const sb = createServiceSupabase()
  if (!sb) redirect('/beyond-the-veil/dashboard')

  const productId = String(form.get('productId') ?? '')
  const intent = String(form.get('intent') ?? '')
  if (!productId) redirect('/beyond-the-veil/dashboard')

  const { data: existing } = await sb
    .from('btv_products')
    .select('id, photos, slug')
    .eq('id', productId)
    .eq('maker_id', viewer.maker.id)
    .maybeSingle()
  if (!existing) redirect('/beyond-the-veil/dashboard')

  const update: Record<string, unknown> = { updated_at: new Date().toISOString() }
  if (intent === 'publish') {
    update.status = 'published'
    update.approved_at = new Date().toISOString()
  } else if (intent === 'unpublish') {
    update.status = 'draft'
  }

  const photo = await uploadBtvPhoto(sb, viewer.userId, form.get('photo'), 'product')
  if (!photo.ok) redirect('/beyond-the-veil/dashboard?notice=photo-error#your-listings')
  const related = relatedIdsFromForm(form)
  if (related) update.related_compendium_ids = related

  if (photo.url) {
    const current = Array.isArray((existing as { photos: unknown }).photos)
      ? ((existing as { photos: unknown[] }).photos).map(String)
      : []
    update.photos = [photo.url, ...current].slice(0, 6)
  }

  await sb.from('btv_products').update(update).eq('id', productId).eq('maker_id', viewer.maker.id)
  revalidatePath('/beyond-the-veil/dashboard')
  revalidatePath('/beyond-the-veil')
  revalidatePath('/beyond-the-veil/makers/' + viewer.maker.slug)
  redirect('/beyond-the-veil/dashboard?notice=' + (intent === 'publish' ? 'published' : intent === 'unpublish' ? 'unpublished' : intent === 'related' ? 'related-saved' : 'photo-saved') + '#your-listings')
}

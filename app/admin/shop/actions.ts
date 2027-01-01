'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createServiceSupabase } from '@/lib/supabase/server'
import { getBtvViewerContext } from '@/lib/data/beyond-the-veil'
import { slugifyBtv } from '@/lib/beyond-the-veil/types'
import { relatedIdsFromForm } from '@/lib/shop/related-form'
import { uploadBtvPhoto } from '@/lib/beyond-the-veil/photos'

async function requireShopAdmin() {
  const viewer = await getBtvViewerContext()
  if (!viewer.signedIn || !viewer.isShopAdmin || !viewer.userId) return null
  const sb = createServiceSupabase()
  if (!sb) return null
  return { viewer, sb }
}

function revalidateShopPaths() {
  revalidatePath('/admin/shop')
  revalidatePath('/beyond-the-veil/admin/shop')
  revalidatePath('/beyond-the-veil')
  revalidatePath('/sitemap.xml')
}

export async function updateMakerApprovalAction(form: FormData): Promise<void> {
  const ctx = await requireShopAdmin()
  if (!ctx) return

  const makerId = String(form.get('makerId') ?? '')
  const shopId = String(form.get('shopId') ?? '')
  const approvalStatus = String(form.get('approvalStatus') ?? '')
  const isFeatured = form.get('isFeatured') === 'on'
  if (!makerId || !['pending', 'approved', 'paused', 'rejected'].includes(approvalStatus)) return

  await ctx.sb
    .from('btv_makers')
    .update({
      approval_status: approvalStatus,
      is_featured: isFeatured,
      approved_by: approvalStatus === 'approved' ? ctx.viewer.userId : null,
      approved_at: approvalStatus === 'approved' ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', makerId)

  if (shopId) {
    await ctx.sb
      .from('btv_shops')
      .update({
        status: approvalStatus === 'approved' ? 'active' : 'paused',
        updated_at: new Date().toISOString(),
      })
      .eq('id', shopId)
  }

  revalidateShopPaths()
}

export async function updateProductAdminAction(form: FormData): Promise<void> {
  const ctx = await requireShopAdmin()
  if (!ctx) return

  const productId = String(form.get('productId') ?? '')
  const status = String(form.get('status') ?? '')
  if (!productId || !['draft', 'pending_approval', 'published', 'sold_out', 'archived'].includes(status)) return

  const priceRaw = String(form.get('priceDollars') ?? '').trim()
  const priceNum = priceRaw === '' ? null : Math.round(Number(priceRaw) * 100)
  const priceCents = priceNum !== null && Number.isFinite(priceNum) && priceNum >= 0 ? priceNum : null

  const priceDisplay = String(form.get('priceDisplay') ?? '')
  let pricePendingUpdate: { price_pending?: boolean } = {}
  if (priceDisplay === 'pending') {
    pricePendingUpdate = { price_pending: true }
  } else if (priceDisplay === 'show') {
    if (priceCents !== null) pricePendingUpdate = { price_pending: false }
    else {
      // An item that was waiting for a price must have one before the label is removed.
      const { data: current } = await ctx.sb.from('btv_products').select('price_pending').eq('id', productId).maybeSingle()
      if (current?.price_pending) return
    }
  }

  const onlineQty = Math.max(0, Math.floor(Number(form.get('onlineQty') ?? 0) || 0))
  const instoreQty = Math.max(0, Math.floor(Number(form.get('instoreQty') ?? 0) || 0))

  await ctx.sb
    .from('btv_products')
    .update({
      status,
      price_cents: priceCents,
      ...pricePendingUpdate,
      online_qty: onlineQty,
      instore_qty: instoreQty,
      ...(relatedIdsFromForm(form) ? { related_compendium_ids: relatedIdsFromForm(form) } : {}),
      approved_by: status === 'published' ? ctx.viewer.userId : undefined,
      approved_at: status === 'published' ? new Date().toISOString() : undefined,
      updated_at: new Date().toISOString(),
    })
    .eq('id', productId)

  revalidatePath('/beyond-the-veil', 'layout')
  revalidateShopPaths()
}

export async function updatePerkAction(form: FormData): Promise<void> {
  const ctx = await requireShopAdmin()
  if (!ctx) return

  const perkId = String(form.get('perkId') ?? '')
  const title = String(form.get('title') ?? '').trim().slice(0, 120)
  const description = String(form.get('description') ?? '').trim().slice(0, 600)
  const isActive = form.get('isActive') === 'on'
  if (!perkId || !title) return

  await ctx.sb
    .from('btv_artisan_perks')
    .update({
      title,
      description,
      is_active: isActive,
      updated_by: ctx.viewer.userId,
      updated_at: new Date().toISOString(),
    })
    .eq('id', perkId)

  revalidateShopPaths()
}

export async function createPerkAction(form: FormData): Promise<void> {
  const ctx = await requireShopAdmin()
  if (!ctx) return

  const title = String(form.get('title') ?? '').trim().slice(0, 120)
  const description = String(form.get('description') ?? '').trim().slice(0, 600)
  const isActive = form.get('isActive') === 'on'
  if (!title || !description) return

  const slug = slugifyBtv(title) || 'perk-' + Date.now()
  await ctx.sb.from('btv_artisan_perks').insert({
    slug,
    title,
    description,
    perk_kind: 'custom',
    is_active: isActive,
    updated_by: ctx.viewer.userId,
  })

  revalidateShopPaths()
}

export async function updateOrderAdminAction(form: FormData): Promise<void> {
  const ctx = await requireShopAdmin()
  if (!ctx) return

  const orderId = String(form.get('orderId') ?? '')
  const status = String(form.get('status') ?? '')
  const staffNote = String(form.get('staffNote') ?? '').trim().slice(0, 1000)
  if (!orderId || !['new', 'confirmed', 'ready_for_pickup', 'completed', 'cancelled'].includes(status)) return

  await ctx.sb
    .from('btv_orders')
    .update({
      status,
      staff_note: staffNote || null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', orderId)

  revalidateShopPaths()
}

export async function updateConsignmentSettingsAction(form: FormData): Promise<void> {
  const ctx = await requireShopAdmin()
  if (!ctx) return

  const raw = String(form.get('commissionPercent') ?? '').trim()
  const percent = Number(raw)
  const payoutNote = String(form.get('payoutNote') ?? '').trim()
  if (
    !/^\d{1,3}(\.\d{1,2})?$/.test(raw) ||
    !Number.isFinite(percent) ||
    percent < 0 ||
    percent > 100 ||
    !payoutNote ||
    payoutNote.length > 300
  ) {
    redirect('/beyond-the-veil/admin/shop?settings=invalid#shop-settings')
  }

  const { error } = await ctx.sb.rpc('btv_save_default_commission', {
    p_commission_bps: Math.round(percent * 100),
    p_payout_note: payoutNote,
  })
  if (error) redirect('/beyond-the-veil/admin/shop?settings=error#shop-settings')

  revalidateShopPaths()
  redirect('/beyond-the-veil/admin/shop?settings=saved#shop-settings')
}

/** One-step partner link: save the email a shop partner will sign in with, and link the account if it already exists. */
export async function linkShopPartnerAction(form: FormData): Promise<void> {
  const ctx = await requireShopAdmin()
  if (!ctx) return
  const adminId = String(form.get('adminId') ?? '')
  const email = String(form.get('email') ?? '').trim().toLowerCase().slice(0, 180)
  const base = '/beyond-the-veil/admin/shop'
  if (!adminId || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) redirect(base + '?partner=invalid#shop-admins')

  const { error } = await ctx.sb.from('btv_shop_admins').update({ email }).eq('id', adminId).is('user_id', null)
  if (error) redirect(base + '?partner=invalid#shop-admins')

  const { data: users } = await ctx.sb.auth.admin.listUsers({ page: 1, perPage: 1000 })
  const match = users?.users.find(u => (u.email ?? '').toLowerCase() === email)
  if (match) await ctx.sb.rpc('btv_link_partner_account', { p_user_id: match.id })

  const { data: row } = await ctx.sb.from('btv_shop_admins').select('user_id').eq('id', adminId).maybeSingle()
  revalidateShopPaths()
  redirect(base + '?partner=' + (row?.user_id ? 'linked' : 'saved') + '#shop-admins')
}

/** Pin or unpin a published item in the featured set on the Beyond the Veil landing page. */
export async function setFeaturedPinAction(form: FormData): Promise<void> {
  const ctx = await requireShopAdmin()
  if (!ctx) return
  const productId = String(form.get('productId') ?? '')
  const pin = String(form.get('pin') ?? '') === 'on'
  if (!productId) return

  let rank: number | null = null
  if (pin) {
    const { data } = await ctx.sb
      .from('btv_products')
      .select('featured_rank')
      .not('featured_rank', 'is', null)
      .order('featured_rank', { ascending: false })
      .limit(1)
    const top = (data?.[0] as { featured_rank: number } | undefined)?.featured_rank ?? 0
    rank = Number(top) + 1
  }
  await ctx.sb.from('btv_products').update({ featured_rank: rank, updated_at: new Date().toISOString() }).eq('id', productId)
  revalidateShopPaths()
}

const HOUSE_CATEGORIES = [
  'Herbs & Botanicals',
  'Crystals & Stones',
  'Teas',
  'Spell Kits',
  'Candles',
  'Tools',
  'Jewelry',
  'Books & Journals',
  'Bags & Clothing',
  'Dolls & Curiosities',
  'Incense',
  'Oils',
  'Tea Things & Glassware',
  'Home & Altar',
  'Readings & Services',
]

export async function createHouseProductAction(form: FormData): Promise<void> {
  const ctx = await requireShopAdmin()
  if (!ctx) return

  const title = String(form.get('title') ?? '').trim().slice(0, 160)
  if (title.length < 2) return
  const categoryRaw = String(form.get('category') ?? '').trim()
  if (form.get('returnTo') === 'admin' && !categoryRaw) {
    redirect('/beyond-the-veil/admin/add?notice=category')
  }
  const category = HOUSE_CATEGORIES.includes(categoryRaw) ? categoryRaw : 'Herbs & Botanicals'

  const { data: shop } = await ctx.sb
    .from('btv_shops')
    .select('id')
    .eq('shop_kind', 'anchor')
    .maybeSingle()
  if (!shop) return

  const priceRaw = String(form.get('priceDollars') ?? '').trim()
  const priceNum = priceRaw === '' ? null : Math.round(Number(priceRaw) * 100)
  const priceCents = priceNum !== null && Number.isFinite(priceNum) && priceNum >= 0 ? priceNum : null
  const slugBase = slugifyBtv('beyond-the-veil-' + title) || 'beyond-the-veil-item'
  const slug = slugBase + '-' + Date.now().toString(36)
  const photoFiles = [...form.getAll('photos'), form.get('photo')].filter(f => f && typeof f !== 'string' && (f as File).size > 0)
  const photos: string[] = []
  for (const file of photoFiles.slice(0, 6)) {
    const uploaded = await uploadBtvPhoto(ctx.sb, ctx.viewer.userId!, file, 'product')
    if (uploaded.ok && uploaded.url) photos.push(uploaded.url)
  }

  await ctx.sb.from('btv_products').insert({
    shop_id: String((shop as { id: string }).id),
    maker_id: null,
    slug,
    title,
    category,
    subtitle: form.get('consultFirst') === 'on' ? 'Consult first' : (String(form.get('subtitle') ?? '').trim().slice(0, 200) || null),
    ingredients_materials: String(form.get('ingredientsMaterials') ?? '').trim().slice(0, 1500) || null,
    story: String(form.get('story') ?? '').trim().slice(0, 3000) || null,
    price_cents: priceCents,
    price_pending: priceCents === null,
    ownership_type: 'shop_owned',
    online_qty: Math.max(0, Math.floor(Number(form.get('onlineQty') ?? 0) || 0)),
    instore_qty: Math.max(0, Math.floor(Number(form.get('instoreQty') ?? 0) || 0)),
    made_to_order: form.get('madeToOrder') === 'on',
    botanical_tags: String(form.get('botanicalTags') ?? '').split(',').map(s => s.trim()).filter(Boolean).slice(0, 12),
    moon_tags: String(form.get('moonTags') ?? '').split(',').map(s => s.trim()).filter(Boolean).slice(0, 8),
    related_compendium_ids: relatedIdsFromForm(form) ?? [],
    status: form.get('publishNow') === 'on' ? 'published' : 'draft',
    approved_at: form.get('publishNow') === 'on' ? new Date().toISOString() : null,
    photos,
  })

  revalidateShopPaths()
  if (form.get('returnTo') === 'admin') redirect('/beyond-the-veil/admin')
}

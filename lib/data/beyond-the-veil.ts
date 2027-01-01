import 'server-only'
import { containsMarketplaceLink, normalizeMakerLink, publicMakerLinks, removeMarketplaceLinks } from '@/lib/beyond-the-veil/maker-links'
import { randomBytes } from 'node:crypto'
import { createServiceSupabase } from '@/lib/supabase/server'
import { getSession } from '@/lib/auth/session'
import {
  hidePendingPrices,
  ARTISAN_GUILD_ID,
  BTV_BARTER_ENABLED,
  slugifyBtv,
  type BtvArtisanPerk,
  type BtvMaker,
  type BtvOrder,
  type BtvProduct,
  type BtvProductVariant,
  type BtvShop,
  type BtvShopAdmin,
} from '@/lib/beyond-the-veil/types'

type Row = Record<string, unknown>

function sbClient() {
  return createServiceSupabase()
}

function asStringArray(v: unknown): string[] {
  return Array.isArray(v) ? v.map(x => String(x)).filter(Boolean) : []
}

function asVariants(v: unknown): BtvProductVariant[] {
  if (!Array.isArray(v)) return []
  return v
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map(item => ({
      name: String(item.name ?? 'Option'),
      options: asStringArray(item.options),
    }))
    .filter(item => item.options.length > 0)
}

function asRecordString(v: unknown): Record<string, string> {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return {}
  const out: Record<string, string> = {}
  for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
    if (typeof val === 'string' && val.trim()) out[k] = val.trim()
  }
  return out
}

function mapShop(r: Row): BtvShop {
  return {
    id: String(r.id),
    slug: String(r.slug),
    name: String(r.name),
    tagline: (r.tagline as string) ?? null,
    description: (r.description as string) ?? null,
    shopKind: r.shop_kind === 'anchor' ? 'anchor' : 'maker',
    addressLine: (r.address_line as string) ?? null,
    town: (r.town as string) ?? null,
    phone: (r.phone as string) ?? null,
    hoursSummary: (r.hours_summary as string) ?? null,
    acceptsCash: Boolean(r.accepts_cash),
    acceptsBarterTrade: Boolean(r.accepts_barter_trade),
    stripeAccountId: (r.stripe_account_id as string) ?? null,
    commissionBps: Number(r.commission_bps ?? 0),
    status: (r.status as BtvShop['status']) ?? 'active',
    logoUrl: (r.logo_url as string) ?? null,
  }
}

function mapMaker(r: Row, artisanUserIds: Set<string>): BtvMaker {
  const userId = (r.user_id as string) ?? null
  const artisanGuildVerified = Boolean(r.artisan_guild_verified)
  return {
    id: String(r.id),
    userId,
    shopId: (r.shop_id as string) ?? null,
    slug: String(r.slug),
    displayName: String(r.display_name),
    studioName: String(r.studio_name),
    town: String(r.town),
    bio: (r.bio as string) ?? null,
    craftLanes: asStringArray(r.craft_lanes),
    marketsSchedule: (r.markets_schedule as string) ?? null,
    externalLinks: asRecordString(r.external_links),
    attributionNote: (r.attribution_note as string) ?? null,
    artisanGuildVerified,
    isPurpleDoorArtisan: artisanGuildVerified || Boolean(userId && artisanUserIds.has(userId)),
    approvalStatus: (r.approval_status as BtvMaker['approvalStatus']) ?? 'pending',
    isFeatured: Boolean(r.is_featured),
    stripeAccountId: (r.stripe_account_id as string) ?? null,
    commissionBps: r.commission_bps === null || r.commission_bps === undefined ? null : Number(r.commission_bps),
    createdAt: String(r.created_at ?? ''),
  }
}

function mapPerk(r: Row): BtvArtisanPerk {
  return {
    id: String(r.id),
    slug: String(r.slug),
    title: String(r.title),
    description: String(r.description),
    perkKind: String(r.perk_kind ?? 'general'),
    config: (r.config && typeof r.config === 'object' && !Array.isArray(r.config) ? (r.config as Record<string, unknown>) : {}),
    isActive: Boolean(r.is_active),
    sortOrder: Number(r.sort_order ?? 0),
  }
}

function mapProduct(r: Row, makersById?: Map<string, BtvMaker>, shopsById?: Map<string, BtvShop>): BtvProduct {
  const makerId = (r.maker_id as string) ?? null
  const shopId = String(r.shop_id)
  return {
    id: String(r.id),
    shopId,
    makerId,
    slug: String(r.slug),
    title: String(r.title),
    subtitle: (r.subtitle as string) ?? null,
    story: (r.story as string) ?? null,
    category: String(r.category ?? 'Handcrafted'),
    ingredientsMaterials: (r.ingredients_materials as string) ?? null,
    sizeWeight: (r.size_weight as string) ?? null,
    priceCents: r.price_cents === null || r.price_cents === undefined ? null : Number(r.price_cents),
    priceNote: (r.price_note as string) ?? null,
    pricePending: r.price_pending === true,
    listingType: r.listing_type === 'supply' ? 'supply' : 'retail',
    photos: asStringArray(r.photos),
    variants: asVariants(r.variants),
    ownershipType: r.ownership_type === 'shop_owned' ? 'shop_owned' : 'maker_consignment',
    consignmentSplitBps: r.consignment_split_bps === null || r.consignment_split_bps === undefined ? null : Number(r.consignment_split_bps),
    onlineQty: Number(r.online_qty ?? 0),
    instoreQty: Number(r.instore_qty ?? 0),
    lowStockThreshold: Number(r.low_stock_threshold ?? 3),
    madeToOrder: Boolean(r.made_to_order),
    giftWrapAvailable: Boolean(r.gift_wrap_available),
    pickupMainSt: Boolean(r.pickup_main_st),
    pickupMarket: Boolean(r.pickup_market),
    pickupNotes: (r.pickup_notes as string) ?? null,
    acceptsCash: Boolean(r.accepts_cash),
    acceptsBarterTrade: Boolean(r.accepts_barter_trade),
    moonTags: asStringArray(r.moon_tags),
    botanicalTags: asStringArray(r.botanical_tags),
    allergenSafetyNotes: (r.allergen_safety_notes as string) ?? null,
    attributionNote: (r.attribution_note as string) ?? null,
    externalReferenceUrl: (r.external_reference_url as string) ?? null,
    status: (r.status as BtvProduct['status']) ?? 'draft',
    sortOrder: Number(r.sort_order ?? 0),
    featuredRank: r.featured_rank === null || r.featured_rank === undefined ? null : Number(r.featured_rank),
    relatedCompendiumIds: asStringArray(r.related_compendium_ids),
    createdAt: String(r.created_at ?? ''),
    maker: makerId && makersById ? (makersById.get(makerId) ?? null) : null,
    shop: shopsById ? (shopsById.get(shopId) ?? null) : null,
  }
}

// Public pages never receive a price that the shop has not confirmed yet.
function withoutMarketplaceLinks<T>(value: T): T {
  if (typeof value === 'string') {
    return (containsMarketplaceLink(value) ? removeMarketplaceLinks(value).text : value) as T
  }
  if (Array.isArray(value)) {
    return value
      .filter(item => !(typeof item === 'string' && containsMarketplaceLink(item)))
      .map(item => withoutMarketplaceLinks(item)) as T
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => {
        if (key === 'externalLinks' && item && typeof item === 'object') {
          return [key, publicMakerLinks(item as Record<string, string>)]
        }
        if (key === 'externalReferenceUrl' && typeof item === 'string' && containsMarketplaceLink(item)) {
          return [key, null]
        }
        return [key, withoutMarketplaceLinks(item)]
      }),
    ) as T
  }
  return value
}

function publicProduct(p: BtvProduct): BtvProduct {
  const safe = withoutMarketplaceLinks(p)
  if (!safe.pricePending) return safe
  return {
    ...safe,
    priceCents: null,
    priceNote: null,
    subtitle: hidePendingPrices(safe.subtitle),
    story: hidePendingPrices(safe.story),
    ingredientsMaterials: hidePendingPrices(safe.ingredientsMaterials),
    sizeWeight: hidePendingPrices(safe.sizeWeight),
    attributionNote: hidePendingPrices(safe.attributionNote),
  }
}

function mapOrder(r: Row, productsById?: Map<string, { title: string; slug: string }>, makersById?: Map<string, BtvMaker>): BtvOrder {
  const productId = String(r.product_id)
  const makerId = (r.maker_id as string) ?? null
  const prod = productsById?.get(productId)
  return {
    id: String(r.id),
    orderNumber: String(r.order_number),
    shopId: String(r.shop_id),
    makerId,
    productId,
    productTitle: prod?.title,
    productSlug: prod?.slug,
    makerStudioName: makerId && makersById ? (makersById.get(makerId)?.studioName ?? null) : null,
    buyerUserId: (r.buyer_user_id as string) ?? null,
    buyerName: String(r.buyer_name),
    buyerEmail: String(r.buyer_email),
    buyerPhone: (r.buyer_phone as string) ?? null,
    orderKind: (r.order_kind as BtvOrder['orderKind']) ?? 'reserve',
    quantity: Number(r.quantity ?? 1),
    selectedVariant: (r.selected_variant as string) ?? null,
    pickupMethod: (r.pickup_method as BtvOrder['pickupMethod']) ?? 'main_st',
    paymentPreference: (r.payment_preference as BtvOrder['paymentPreference']) ?? 'cash_in_store',
    tradeOfferDetails: (r.trade_offer_details as string) ?? null,
    buyerNote: (r.buyer_note as string) ?? null,
    staffNote: (r.staff_note as string) ?? null,
    status: (r.status as BtvOrder['status']) ?? 'new',
    createdAt: String(r.created_at ?? ''),
  }
}

async function fetchArtisanUserIds(userIds: string[]): Promise<Set<string>> {
  const unique = Array.from(new Set(userIds.filter(Boolean)))
  if (!unique.length) return new Set()
  const sb = sbClient()
  if (!sb) return new Set()
  const { data } = await sb
    .from('guild_memberships')
    .select('user_id')
    .eq('guild_id', ARTISAN_GUILD_ID)
    .in('user_id', unique)
  return new Set(((data as Row[] | null) ?? []).map(r => String(r.user_id)))
}

export interface BtvViewerContext {
  signedIn: boolean
  userId: string | null
  role: string | null
  displayName: string | null
  email: string | null
  isShopAdmin: boolean
  isArtisanGuildMember: boolean
  maker: BtvMaker | null
}

export async function getBtvViewerContext(): Promise<BtvViewerContext> {
  const session = await getSession()
  if (!session) {
    return {
      signedIn: false,
      userId: null,
      role: null,
      displayName: null,
      email: null,
      isShopAdmin: false,
      isArtisanGuildMember: false,
      maker: null,
    }
  }

  const sb = sbClient()
  const isStaff = session.role === 'admin' || session.role === 'steward'
  // Partner auto-link: if this account's email is saved on a Beyond the Veil shop admin row,
  // link it now (idempotent; the database triggers also do this on sign up and sign in).
  if (sb) {
    try {
      await sb.rpc('btv_link_partner_account', { p_user_id: session.userId })
    } catch {
      // Linking is best-effort and must never block the page.
    }
    try {
      await sb.rpc('btv_link_maker_owner_email', { p_user_id: session.userId })
    } catch {
      // Linking is best-effort and must never block the page.
    }
  }
  if (!sb) {
    return {
      signedIn: true,
      userId: session.userId,
      role: session.role,
      displayName: session.displayName,
      email: session.email,
      isShopAdmin: isStaff,
      isArtisanGuildMember: false,
      maker: null,
    }
  }

  const [adminRow, artisanRow, makerRow] = await Promise.all([
    sb.from('btv_shop_admins').select('id').eq('user_id', session.userId).eq('is_active', true).maybeSingle(),
    sb.from('guild_memberships').select('guild_id').eq('user_id', session.userId).eq('guild_id', ARTISAN_GUILD_ID).maybeSingle(),
    sb.from('btv_makers').select('*').eq('user_id', session.userId).maybeSingle(),
  ])

  const isArtisanGuildMember = Boolean(artisanRow.data)
  const artisanSet = isArtisanGuildMember ? new Set([session.userId]) : new Set<string>()
  const maker = makerRow.data ? mapMaker(makerRow.data as Row, artisanSet) : null

  return {
    signedIn: true,
    userId: session.userId,
    role: session.role,
    displayName: session.displayName,
    email: session.email,
    isShopAdmin: isStaff || Boolean(adminRow.data),
    isArtisanGuildMember,
    maker,
  }
}

export async function getPublicShopCatalog() {
  const sb = sbClient()
  if (!sb) {
    return { anchorShop: null as BtvShop | null, makers: [] as BtvMaker[], products: [] as BtvProduct[], activePerks: [] as BtvArtisanPerk[] }
  }

  const [shopsRes, makersRes, productsRes, perksRes] = await Promise.all([
    sb.from('btv_shops').select('*').eq('status', 'active').order('shop_kind'),
    sb.from('btv_makers').select('*').eq('approval_status', 'approved').order('is_featured', { ascending: false }).order('studio_name'),
    sb.from('btv_public_products').select('*').eq('status', 'published').eq('listing_type', 'retail').order('sort_order').order('created_at', { ascending: false }),
    sb.from('btv_artisan_perks').select('*').eq('is_active', true).order('sort_order'),
  ])

  const shops = ((shopsRes.data as Row[] | null) ?? []).map(r => withoutMarketplaceLinks(mapShop(r)))
  const shopsById = new Map(shops.map(s => [s.id, s]))
  const anchorShop = shops.find(s => s.shopKind === 'anchor') ?? null

  const makerRows = (makersRes.data as Row[] | null) ?? []
  const artisanIds = await fetchArtisanUserIds(makerRows.map(r => String(r.user_id ?? '')))
  const makers = makerRows.map(r => withoutMarketplaceLinks(mapMaker(r, artisanIds)))
  const makersById = new Map(makers.map(m => [m.id, m]))

  const products = ((productsRes.data as Row[] | null) ?? []).map(r => publicProduct(mapProduct(r, makersById, shopsById)))
  const activePerks = ((perksRes.data as Row[] | null) ?? []).map(mapPerk)

  return { anchorShop, makers, products, activePerks }
}

export async function getPublicMakerBySlug(slug: string) {
  const sb = sbClient()
  if (!sb) return null

  const { data: makerRow } = await sb
    .from('btv_makers')
    .select('*')
    .eq('slug', slug)
    .eq('approval_status', 'approved')
    .maybeSingle()

  if (!makerRow) return null
  const r = makerRow as Row
  const artisanIds = await fetchArtisanUserIds([String(r.user_id ?? '')])
  const maker = withoutMarketplaceLinks(mapMaker(r, artisanIds))

  const [shopRes, productsRes] = await Promise.all([
    maker.shopId ? sb.from('btv_shops').select('*').eq('id', maker.shopId).maybeSingle() : Promise.resolve({ data: null }),
    sb.from('btv_public_products').select('*').eq('maker_id', maker.id).eq('status', 'published').eq('listing_type', 'retail').order('sort_order').order('created_at', { ascending: false }),
  ])

  const shop = shopRes.data ? withoutMarketplaceLinks(mapShop(shopRes.data as Row)) : null
  const makersById = new Map([[maker.id, maker]])
  const shopsById = shop ? new Map([[shop.id, shop]]) : new Map<string, BtvShop>()
  const products = ((productsRes.data as Row[] | null) ?? []).map(row => publicProduct(mapProduct(row, makersById, shopsById)))

  return { maker, shop, products }
}


export async function getPublicMakerPastWork(makerId: string): Promise<BtvProduct[]> {
  const sb = sbClient()
  if (!sb) return []
  const { data } = await sb
    .from('btv_products')
    .select('*')
    .eq('maker_id', makerId)
    .eq('status', 'sold_out')
    .eq('listing_type', 'retail')
    .order('sort_order')
  return ((data as Row[] | null) ?? []).map(row => publicProduct(mapProduct(row)))
}

export async function getPublicProductBySlug(slug: string) {
  const sb = sbClient()
  if (!sb) return null

  const { data: prodRow } = await sb
    .from('btv_public_products')
    .select('*')
    .eq('slug', slug)
    .eq('status', 'published')
    .eq('listing_type', 'retail')
    .maybeSingle()

  if (!prodRow) return null
  const r = prodRow as Row
  const makerId = (r.maker_id as string) ?? null
  const shopId = String(r.shop_id)

  const [shopRes, makerRes] = await Promise.all([
    sb.from('btv_shops').select('*').eq('id', shopId).maybeSingle(),
    makerId ? sb.from('btv_makers').select('*').eq('id', makerId).maybeSingle() : Promise.resolve({ data: null }),
  ])

  const shop = shopRes.data ? withoutMarketplaceLinks(mapShop(shopRes.data as Row)) : null
  let maker: BtvMaker | null = null
  if (makerRes.data) {
    const mr = makerRes.data as Row
    const artisanIds = await fetchArtisanUserIds([String(mr.user_id ?? '')])
    maker = withoutMarketplaceLinks(mapMaker(mr, artisanIds))
  }

  const product = publicProduct(mapProduct(
    r,
    maker ? new Map([[maker.id, maker]]) : undefined,
    shop ? new Map([[shop.id, shop]]) : undefined,
  ))

  return { product, maker, shop }
}

export async function getMergedProductSlug(slug: string): Promise<string | null> {
  const sb = sbClient()
  if (!sb) return null
  const { data: old } = await sb.from('btv_products').select('id').eq('slug', slug).eq('status', 'archived').maybeSingle()
  if (!old) return null
  const { data: source } = await sb.from('btv_product_sources').select('merged_into').eq('product_id', old.id).maybeSingle()
  if (!source?.merged_into) return null
  const { data: target } = await sb.from('btv_public_products').select('slug').eq('id', source.merged_into).maybeSingle()
  return target?.slug ? String(target.slug) : null
}

export async function getSitemapEntries() {
  const sb = sbClient()
  if (!sb) return { makerSlugs: [] as string[], productSlugs: [] as string[] }
  const [mRes, pRes] = await Promise.all([
    sb.from('btv_makers').select('slug').eq('approval_status', 'approved'),
    sb.from('btv_products').select('slug').eq('status', 'published').eq('listing_type', 'retail'),
  ])
  return {
    makerSlugs: ((mRes.data as Row[] | null) ?? []).map(r => String(r.slug)),
    productSlugs: ((pRes.data as Row[] | null) ?? []).map(r => String(r.slug)),
  }
}

export async function createBtvOrder(input: {
  productId: string
  orderKind: 'reserve' | 'inquire' | 'trade_offer'
  buyerName: string
  buyerEmail: string
  buyerPhone?: string
  quantity: number
  selectedVariant?: string
  pickupMethod: 'main_st' | 'market' | 'discuss'
  paymentPreference: 'cash_in_store' | 'barter_trade' | 'discuss'
  tradeOfferDetails?: string
  buyerNote?: string
}): Promise<{ ok: true; orderNumber: string } | { ok: false; message: string }> {
  const sb = sbClient()
  if (!sb) return { ok: false, message: 'The shop database is not connected right now.' }

  const name = input.buyerName.trim()
  const email = input.buyerEmail.trim()
  if (name.length < 2) return { ok: false, message: 'Please enter your name.' }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, message: 'Please enter a valid email address so we can reply.' }
  if (!BTV_BARTER_ENABLED && (input.orderKind === 'trade_offer' || input.paymentPreference === 'barter_trade')) {
    return { ok: false, message: 'Please reserve this item or send a question.' }
  }
  if (input.orderKind === 'trade_offer' && (!input.tradeOfferDetails || input.tradeOfferDetails.trim().length < 5)) {
    return { ok: false, message: 'Please tell us a little about what you would like to offer in trade.' }
  }

  let { data: prod } = await sb
    .from('btv_products')
    .select('id, shop_id, maker_id, status, accepts_barter_trade, price_pending')
    .eq('id', input.productId)
    .eq('status', 'published')
    .eq('listing_type', 'retail')
    .maybeSingle()

  if (!prod) {
    const { data: merged } = await sb.from('btv_product_sources').select('merged_into').eq('product_id', input.productId).maybeSingle()
    if (merged?.merged_into) {
      const fallback = await sb
        .from('btv_products')
        .select('id, shop_id, maker_id, status, accepts_barter_trade, price_pending')
        .eq('id', merged.merged_into)
        .eq('status', 'published')
        .eq('listing_type', 'retail')
        .maybeSingle()
      prod = fallback.data
    }
  }

  if (!prod) return { ok: false, message: 'That item is not currently available.' }
  const p = prod as Row
  if (input.orderKind === 'trade_offer' && !p.accepts_barter_trade) {
    return { ok: false, message: 'This item is not currently open for trade offers.' }
  }

  const session = await getSession()
  const pendingPrice = p.price_pending === true
  const qty = pendingPrice ? 1 : Math.min(50, Math.max(1, Math.floor(Number(input.quantity) || 1)))
  const orderNumber = 'BTV-' + randomBytes(3).toString('hex').toUpperCase()
  const pendingNote = 'Asking about this piece. The price is pending: please confirm the price with them first. No payment has been taken.'
  const buyerNote = input.buyerNote?.trim() ?? ''

  const { error } = await sb.from('btv_orders').insert({
    order_number: orderNumber,
    shop_id: String(p.shop_id),
    maker_id: (p.maker_id as string) ?? null,
    product_id: String(p.id),
    buyer_user_id: session?.userId ?? null,
    buyer_name: name.slice(0, 120),
    buyer_email: email.slice(0, 180),
    buyer_phone: input.buyerPhone?.trim().slice(0, 40) || null,
    order_kind: pendingPrice ? 'inquire' : input.orderKind,
    quantity: qty,
    selected_variant: input.selectedVariant?.trim().slice(0, 120) || null,
    pickup_method: pendingPrice ? 'discuss' : input.pickupMethod,
    payment_preference: pendingPrice ? 'discuss' : input.orderKind === 'trade_offer' ? 'barter_trade' : input.paymentPreference,
    trade_offer_details: pendingPrice ? null : input.tradeOfferDetails?.trim().slice(0, 1500) || null,
    buyer_note: pendingPrice ? pendingNote + (buyerNote ? '\n\n' + buyerNote.slice(0, 1200) : '') : input.buyerNote?.trim().slice(0, 1500) || null,
    status: 'new',
  })

  if (error) return { ok: false, message: 'We could not save your request right now. Please try again.' }
  return { ok: true, orderNumber }
}

export async function submitMakerApplication(input: {
  displayName: string
  studioName: string
  town: string
  bio: string
  craftLanes: string[]
  marketsSchedule?: string
  websiteUrl?: string
  etsyUrl?: string
  facebookUrl?: string
}): Promise<{ ok: true; slug: string; privateLinks?: boolean } | { ok: false; message: string; field?: 'link' }> {
  const viewer = await getBtvViewerContext()
  if (!viewer.signedIn || !viewer.userId) return { ok: false, message: 'Please sign in to apply as a maker.' }
  if (viewer.maker) return { ok: false, message: 'You already have a maker profile on file.' }

  const sb = sbClient()
  if (!sb) return { ok: false, message: 'Database unavailable.' }

  const displayName = input.displayName.trim().slice(0, 120)
  const studioName = input.studioName.trim().slice(0, 120)
  const town = input.town.trim().slice(0, 120)
  if (displayName.length < 2 || studioName.length < 2 || town.length < 2) {
    return { ok: false, message: 'Please fill in your name, studio name, and town.' }
  }

  const externalLinks: Record<string, string> = {}
  const submittedLinks: [string, string | undefined][] = [
    ['website', input.websiteUrl],
    ['facebook', input.facebookUrl],
    ['website', input.etsyUrl],
  ]
  let privateLinks = containsMarketplaceLink(input.bio)
  for (const [key, raw] of submittedLinks) {
    const value = raw?.trim().slice(0, 1000) ?? ''
    if (!value) continue
    if (containsMarketplaceLink(value)) {
      privateLinks = true
      // The database moves marketplace links into the admin-only source record.
      // Use a separate key for a legacy submission so it cannot replace another link.
      if (key === 'website' && externalLinks.website) externalLinks.submitted = value
      else externalLinks[key] = value
    } else {
      const normalized = normalizeMakerLink(value)
      if (!normalized) return { ok: false, message: 'Please check the web addresses you entered.', field: 'link' }
      if (key === 'website' && externalLinks.website) {
        // Preserve the first submitted website; legacy clients only send one of these fields.
        continue
      }
      externalLinks[key] = /^[a-z][a-z0-9+.-]*:/i.test(value) ? value : normalized
    }
  }

  let slug = slugifyBtv(studioName) || 'maker'
  const { data: existing } = await sb.from('btv_makers').select('id').eq('slug', slug).maybeSingle()
  if (existing) slug = slug + '-' + randomBytes(2).toString('hex')

  const { data: shopRow, error: shopErr } = await sb
    .from('btv_shops')
    .insert({
      slug,
      name: studioName,
      tagline: 'Handcrafted goods by ' + displayName + ' in ' + town,
      description: input.bio.trim().slice(0, 2000) || null,
      shop_kind: 'maker',
      town,
      accepts_cash: true,
      accepts_barter_trade: true,
      status: 'draft',
    })
    .select('id')
    .single()

  if (shopErr || !shopRow) return { ok: false, message: 'Could not create your storefront draft. Please try again.' }

  const { error: makerErr } = await sb.from('btv_makers').insert({
    user_id: viewer.userId,
    shop_id: String((shopRow as Row).id),
    slug,
    display_name: displayName,
    studio_name: studioName,
    town,
    bio: input.bio.trim().slice(0, 2000) || null,
    craft_lanes: input.craftLanes.map(s => s.trim()).filter(Boolean).slice(0, 10),
    markets_schedule: input.marketsSchedule?.trim().slice(0, 600) || null,
    external_links: externalLinks,
    approval_status: 'pending',
    artisan_guild_verified: false,
    is_featured: false,
  })

  if (makerErr) return { ok: false, message: 'Could not submit your application. Please try again.' }
  return { ok: true, slug, privateLinks }
}

export async function getMakerDashboardData(makerId: string) {
  const sb = sbClient()
  if (!sb) return { products: [] as BtvProduct[], orders: [] as BtvOrder[], shop: null as BtvShop | null }

  const [prodRes, orderRes, makerRes] = await Promise.all([
    sb.from('btv_products').select('*').eq('maker_id', makerId).order('created_at', { ascending: false }),
    sb.from('btv_orders').select('*').eq('maker_id', makerId).order('created_at', { ascending: false }).limit(100),
    sb.from('btv_makers').select('shop_id').eq('id', makerId).maybeSingle(),
  ])
  const shopId = (makerRes.data as Row | null)?.shop_id
  const shopRes = shopId ? await sb.from('btv_shops').select('*').eq('id', String(shopId)).maybeSingle() : { data: null }
  const shop = shopRes.data ? withoutMarketplaceLinks(mapShop(shopRes.data as Row)) : null

  const products = ((prodRes.data as Row[] | null) ?? []).map(r => mapProduct(r))
  const prodMap = new Map(products.map(p => [p.id, { title: p.title, slug: p.slug }]))
  const orders = ((orderRes.data as Row[] | null) ?? []).map(r => mapOrder(r, prodMap))
  return { products, orders, shop }
}

export async function getShopAdminDashboardData() {
  const sb = sbClient()
  if (!sb) {
    return {
      shops: [] as BtvShop[],
      makers: [] as BtvMaker[],
      products: [] as BtvProduct[],
      perks: [] as BtvArtisanPerk[],
      orders: [] as BtvOrder[],
      shopAdmins: [] as BtvShopAdmin[],
    }
  }

  const [shopsRes, makersRes, productsRes, perksRes, ordersRes, adminsRes] = await Promise.all([
    sb.from('btv_shops').select('*').order('shop_kind').order('name'),
    sb.from('btv_makers').select('*').order('created_at', { ascending: false }),
    sb.from('btv_products').select('*').order('status').order('sort_order').order('created_at', { ascending: false }),
    sb.from('btv_artisan_perks').select('*').order('sort_order').order('title'),
    sb.from('btv_orders').select('*').order('created_at', { ascending: false }).limit(150),
    sb.from('btv_shop_admins').select('*').order('created_at'),
  ])

  const shops = ((shopsRes.data as Row[] | null) ?? []).map(mapShop)
  const shopsById = new Map(shops.map(s => [s.id, s]))

  const makerRows = (makersRes.data as Row[] | null) ?? []
  const artisanIds = await fetchArtisanUserIds(makerRows.map(r => String(r.user_id ?? '')))
  const makers = makerRows.map(r => mapMaker(r, artisanIds))
  const makersById = new Map(makers.map(m => [m.id, m]))

  const products = ((productsRes.data as Row[] | null) ?? []).map(r => mapProduct(r, makersById, shopsById))
  const prodMap = new Map(products.map(p => [p.id, { title: p.title, slug: p.slug }]))
  const perks = ((perksRes.data as Row[] | null) ?? []).map(mapPerk)
  const orders = ((ordersRes.data as Row[] | null) ?? []).map(r => mapOrder(r, prodMap, makersById))
  const shopAdmins: BtvShopAdmin[] = ((adminsRes.data as Row[] | null) ?? []).map(r => ({
    id: String(r.id),
    userId: (r.user_id as string) ?? null,
    displayName: String(r.display_name),
    roleLabel: String(r.role_label ?? 'Shop Admin'),
    email: (r.email as string) ?? null,
    isActive: Boolean(r.is_active),
    notes: (r.notes as string) ?? null,
  }))

  return { shops, makers, products, perks, orders, shopAdmins }
}

export async function getShopConsignmentSettings() {
  const viewer = await getBtvViewerContext()
  if (!viewer.signedIn || !viewer.isShopAdmin) return null
  const sb = sbClient()
  if (!sb) return null
  const { data, error } = await sb
    .from('btv_shop_settings')
    .select('commission_bps, payout_note')
    .eq('id', 1)
    .maybeSingle()
  if (error || !data) return null
  return {
    commissionBps: Number(data.commission_bps),
    payoutNote: String(data.payout_note),
  }
}

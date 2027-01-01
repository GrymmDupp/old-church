export const ARTISAN_GUILD_ID = 'guilds-artisan-guild'

// Barter and trade are parked for now. Set to true to bring the options back.
export const BTV_BARTER_ENABLED: boolean = false
export const BTV_SCENES_PUBLIC: boolean = true

export const BTV_STORE_INFO = {
  name: 'Beyond the Veil',
  tagline: 'An Old World Shoppe For The Old World Wytch',
  address: '101 Main St, Horton, Michigan',
  hours: 'Monday–Saturday 11 AM–7 PM · Sunday 12–2 PM',
  phone: '517-474-9611',
  phoneHref: 'tel:+15174749611',
  commerceNote: 'Reserve online and pick up at the shop.',
} as const

export interface BtvProductVariant {
  name: string
  options: string[]
}

export interface BtvShop {
  id: string
  slug: string
  name: string
  tagline: string | null
  description: string | null
  shopKind: 'anchor' | 'maker'
  addressLine: string | null
  town: string | null
  phone: string | null
  hoursSummary: string | null
  acceptsCash: boolean
  acceptsBarterTrade: boolean
  stripeAccountId: string | null
  commissionBps: number
  status: 'draft' | 'active' | 'paused'
  logoUrl: string | null
}

export interface BtvMaker {
  id: string
  userId: string | null
  shopId: string | null
  slug: string
  displayName: string
  studioName: string
  town: string
  bio: string | null
  craftLanes: string[]
  marketsSchedule: string | null
  externalLinks: Record<string, string>
  attributionNote: string | null
  artisanGuildVerified: boolean
  isPurpleDoorArtisan: boolean
  approvalStatus: 'pending' | 'approved' | 'paused' | 'rejected'
  isFeatured: boolean
  stripeAccountId: string | null
  commissionBps: number | null
  createdAt: string
}

export interface BtvArtisanPerk {
  id: string
  slug: string
  title: string
  description: string
  perkKind: string
  config: Record<string, unknown>
  isActive: boolean
  sortOrder: number
}

export type BtvListingType = 'retail' | 'supply'

export interface BtvProduct {
  listingType?: BtvListingType
  id: string
  shopId: string
  makerId: string | null
  slug: string
  title: string
  subtitle: string | null
  story: string | null
  category: string
  ingredientsMaterials: string | null
  sizeWeight: string | null
  priceCents: number | null
  priceNote: string | null
  pricePending?: boolean
  photos: string[]
  variants: BtvProductVariant[]
  ownershipType: 'shop_owned' | 'maker_consignment'
  consignmentSplitBps: number | null
  onlineQty: number
  instoreQty: number
  lowStockThreshold: number
  madeToOrder: boolean
  giftWrapAvailable: boolean
  pickupMainSt: boolean
  pickupMarket: boolean
  pickupNotes: string | null
  acceptsCash: boolean
  acceptsBarterTrade: boolean
  moonTags: string[]
  botanicalTags: string[]
  allergenSafetyNotes: string | null
  attributionNote: string | null
  externalReferenceUrl: string | null
  status: 'draft' | 'pending_approval' | 'published' | 'sold_out' | 'archived'
  sortOrder: number
  featuredRank: number | null
  relatedCompendiumIds: string[]
  createdAt: string
  maker?: BtvMaker | null
  shop?: BtvShop | null
}

export interface BtvOrder {
  id: string
  orderNumber: string
  shopId: string
  makerId: string | null
  productId: string
  productTitle?: string
  productSlug?: string
  makerStudioName?: string | null
  buyerUserId: string | null
  buyerName: string
  buyerEmail: string
  buyerPhone: string | null
  orderKind: 'reserve' | 'inquire' | 'trade_offer'
  quantity: number
  selectedVariant: string | null
  pickupMethod: 'main_st' | 'market' | 'discuss'
  paymentPreference: 'cash_in_store' | 'barter_trade' | 'discuss'
  tradeOfferDetails: string | null
  buyerNote: string | null
  staffNote: string | null
  status: 'new' | 'confirmed' | 'ready_for_pickup' | 'completed' | 'cancelled'
  createdAt: string
}

export interface BtvShopAdmin {
  id: string
  userId: string | null
  displayName: string
  roleLabel: string
  email: string | null
  isActive: boolean
  notes: string | null
}

export function formatPriceCents(cents: number | null, fallback = 'Inquire for price'): string {
  if (cents === null || cents === undefined || Number.isNaN(cents)) return fallback
  const dollars = cents / 100
  return Number.isInteger(dollars) ? '$' + dollars : '$' + dollars.toFixed(2)
}

export function productPriceLabel(p: Pick<BtvProduct, 'priceCents' | 'pricePending'>): string {
  return p.pricePending ? 'Price pending' : formatPriceCents(p.priceCents)
}

/** Hide prices written into saved descriptions without changing the stored text. */
export function hidePendingPrices(text: string | null): string | null {
  if (!text) return text
  return text
    .replace(/\bAt\s+\$\s*\d[\d,]*(?:\.\d{1,2})?(?:\s*(?:an hour|per hour|\/\s*(?:hour|hr)))?\s*,\s*(\w)/gi, (_m, first: string) => first.toUpperCase())
    .replace(/\$\s*\d[\d,]*(?:\.\d{1,2})?(?:\s*(?:an hour|per hour|\/\s*(?:hour|hr)))?/gi, '')
    .replace(/\bprice\s+pending\b[.:!]?/gi, '')
    .replace(/[ \t]+\n/g, '\n')
    .trim()
}

export function stockSummary(p: Pick<BtvProduct, 'onlineQty' | 'instoreQty' | 'lowStockThreshold' | 'madeToOrder' | 'pricePending'>): {
  label: string
  tone: 'ok' | 'low' | 'custom' | 'out'
} {
  if (p.pricePending) return { label: 'Ask us about this piece when you stop by.', tone: 'custom' }
  const total = p.onlineQty + p.instoreQty
  if (p.madeToOrder && total === 0) return { label: 'Made to order', tone: 'custom' }
  if (total <= 0) return { label: 'Currently out of stock — inquire for next batch', tone: 'out' }
  if (p.onlineQty > 0 && p.onlineQty <= p.lowStockThreshold) {
    return {
      label: p.onlineQty === 1 ? 'Only 1 left online' : 'Only ' + p.onlineQty + ' left online',
      tone: 'low',
    }
  }
  if (p.madeToOrder) return { label: total + ' ready now · custom sizes made to order', tone: 'custom' }
  return { label: total + ' available', tone: 'ok' }
}

export function slugifyBtv(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64)
}

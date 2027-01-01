import 'server-only'
import { createServerSupabase } from '@/lib/supabase/server'
import { checkOfficeAccess } from './admin'
import { getViewer, canUseCodex } from './community'
import { dataSource } from './source'

export type FundraiserStatus = 'draft' | 'live' | 'closed'
export type OrderStatus = 'new' | 'reserved' | 'pending_payment' | 'paid' | 'ready' | 'picked_up' | 'shipped' | 'canceled'
export type FulfillmentMethod = 'pickup' | 'shipping'

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  new: 'New',
  reserved: 'Reserved (Payment Pending)',
  pending_payment: 'Pending Payment',
  paid: 'Paid',
  ready: 'Ready for Pickup / Dispatch',
  picked_up: 'Picked Up',
  shipped: 'Shipped',
  canceled: 'Canceled',
}

export interface GuildCharity {
  id: string
  guildId: string | null
  guildName: string
  charityName: string
  status: 'active' | 'planned' | 'archived'
  notes: string
}

export interface FutureFundraiserIdea {
  id: string
  guildCharityId: string | null
  guildName: string
  charityName: string
  title: string
  format: string
  estPotential: string
  seasonPriority: string
  status: 'idea' | 'planned' | 'launched' | 'archived'
  notes: string
  createdAt: string
}

export interface FundraiserItem {
  id: string
  fundraiserId: string
  name: string
  description: string
  priceCents: number
  quantityLimit: number | null
  sortOrder: number
  active: boolean
}

export interface FundraiserOrderLine {
  id: string
  itemId: string | null
  itemName: string
  unitPriceCents: number
  quantity: number
}

export interface FundraiserOrder {
  id: string
  fundraiserId: string
  userId: string
  memberName: string
  memberEmail: string
  memberPhone: string | null
  fulfillmentMethod: FulfillmentMethod
  shippingAddress: string | null
  subtotalCents: number
  shippingCents: number
  totalCents: number
  status: OrderStatus
  notes: string | null
  donorRecognitionOptIn: boolean
  donorDisplayName: string | null
  createdAt: string
  items: FundraiserOrderLine[]
}

export interface FundraiserRecord {
  id: string
  slug: string
  programId: string | null
  name: string
  description: string
  beneficiary: string
  goalCents: number | null
  imageUrl: string | null
  startDate: string | null
  cutoffDate: string | null
  eventDate: string | null
  status: FundraiserStatus
  pickupEnabled: boolean
  pickupDetails: string
  shippingEnabled: boolean
  shippingFlatCents: number
  guildCharityId: string | null
  createdAt: string
  items: FundraiserItem[]
  orders: FundraiserOrder[]
  donors?: { donorDisplayName: string; createdAt: string }[]
}

export function isStripePaymentsConnected(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_SECRET_KEY.trim().length > 0)
}

function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
  return (base || 'fundraiser') + '-' + Math.random().toString(36).slice(2, 6)
}

function mapFundraiserRow(r: Record<string, unknown>, items: FundraiserItem[], orders: FundraiserOrder[]): FundraiserRecord {
  return {
    id: String(r.id),
    slug: String(r.slug),
    programId: (r.program_id as string | null) ?? null,
    name: String(r.name),
    description: String(r.description ?? ''),
    beneficiary: String(r.beneficiary ?? 'The Old Church With The Purple Door'),
    goalCents: typeof r.goal_cents === 'number' ? r.goal_cents : null,
    imageUrl: (r.image_url as string | null) ?? null,
    startDate: (r.start_date as string | null) ?? null,
    cutoffDate: (r.cutoff_date as string | null) ?? null,
    eventDate: (r.event_date as string | null) ?? null,
    status: (r.status as FundraiserStatus) ?? 'draft',
    pickupEnabled: Boolean(r.pickup_enabled),
    pickupDetails: String(r.pickup_details ?? ''),
    shippingEnabled: Boolean(r.shipping_enabled),
    shippingFlatCents: Number(r.shipping_flat_cents ?? 0),
    guildCharityId: (r.guild_charity_id as string | null) ?? null,
    createdAt: String(r.created_at),
    items,
    orders,
  }
}

export async function loadOfficeFundraisersSuite(): Promise<{
  fundraisers: FundraiserRecord[]
  guildCharities: GuildCharity[]
  futureIdeas: FutureFundraiserIdea[]
  paymentsConnected: boolean
} | null> {
  const office = await checkOfficeAccess()
  if (!office.ok) return null
  if (dataSource() === 'mock') {
    return { fundraisers: [], guildCharities: [], futureIdeas: [], paymentsConnected: false }
  }
  const sb = createServerSupabase()!
  const [fRes, iRes, oRes, oiRes, gcRes, fiRes] = await Promise.all([
    sb.from('fundraisers').select('*').order('created_at', { ascending: false }),
    sb.from('fundraiser_items').select('*').order('sort_order', { ascending: true }).order('created_at', { ascending: true }),
    sb.from('fundraiser_orders').select('*').order('created_at', { ascending: false }),
    sb.from('fundraiser_order_items').select('*'),
    sb.from('fundraiser_guild_charities').select('*').order('guild_name', { ascending: true }),
    sb.from('fundraiser_future_ideas').select('*').order('created_at', { ascending: false }),
  ])

  const itemsByF = new Map<string, FundraiserItem[]>()
  for (const r of (iRes.data ?? []) as Record<string, unknown>[]) {
    const fid = String(r.fundraiser_id)
    const arr = itemsByF.get(fid) ?? []
    arr.push({
      id: String(r.id),
      fundraiserId: fid,
      name: String(r.name),
      description: String(r.description ?? ''),
      priceCents: Number(r.price_cents ?? 0),
      quantityLimit: typeof r.quantity_limit === 'number' ? r.quantity_limit : null,
      sortOrder: Number(r.sort_order ?? 0),
      active: Boolean(r.active),
    })
    itemsByF.set(fid, arr)
  }

  const linesByOrder = new Map<string, FundraiserOrderLine[]>()
  for (const r of (oiRes.data ?? []) as Record<string, unknown>[]) {
    const oid = String(r.order_id)
    const arr = linesByOrder.get(oid) ?? []
    arr.push({
      id: String(r.id),
      itemId: (r.item_id as string | null) ?? null,
      itemName: String(r.item_name),
      unitPriceCents: Number(r.unit_price_cents ?? 0),
      quantity: Number(r.quantity ?? 1),
    })
    linesByOrder.set(oid, arr)
  }

  const ordersByF = new Map<string, FundraiserOrder[]>()
  for (const r of (oRes.data ?? []) as Record<string, unknown>[]) {
    const fid = String(r.fundraiser_id)
    const arr = ordersByF.get(fid) ?? []
    arr.push({
      id: String(r.id),
      fundraiserId: fid,
      userId: String(r.user_id),
      memberName: String(r.member_name),
      memberEmail: String(r.member_email),
      memberPhone: (r.member_phone as string | null) ?? null,
      fulfillmentMethod: (r.fulfillment_method as FulfillmentMethod) ?? 'pickup',
      shippingAddress: (r.shipping_address as string | null) ?? null,
      subtotalCents: Number(r.subtotal_cents ?? 0),
      shippingCents: Number(r.shipping_cents ?? 0),
      totalCents: Number(r.total_cents ?? 0),
      status: (r.status as OrderStatus) ?? 'reserved',
      notes: (r.notes as string | null) ?? null,
      donorRecognitionOptIn: Boolean(r.donor_recognition_opt_in),
      donorDisplayName: (r.donor_display_name as string | null) ?? null,
      createdAt: String(r.created_at),
      items: linesByOrder.get(String(r.id)) ?? [],
    })
    ordersByF.set(fid, arr)
  }

  const fundraisers = ((fRes.data ?? []) as Record<string, unknown>[]).map(r =>
    mapFundraiserRow(r, itemsByF.get(String(r.id)) ?? [], ordersByF.get(String(r.id)) ?? []),
  )

  const guildCharities: GuildCharity[] = ((gcRes.data ?? []) as Record<string, unknown>[]).map(r => ({
    id: String(r.id),
    guildId: (r.guild_id as string | null) ?? null,
    guildName: String(r.guild_name),
    charityName: String(r.charity_name),
    status: (r.status as GuildCharity['status']) ?? 'active',
    notes: String(r.notes ?? ''),
  }))

  const futureIdeas: FutureFundraiserIdea[] = ((fiRes.data ?? []) as Record<string, unknown>[]).map(r => ({
    id: String(r.id),
    guildCharityId: (r.guild_charity_id as string | null) ?? null,
    guildName: String(r.guild_name ?? ''),
    charityName: String(r.charity_name ?? ''),
    title: String(r.title),
    format: String(r.format ?? ''),
    estPotential: String(r.est_potential ?? ''),
    seasonPriority: String(r.season_priority ?? ''),
    status: (r.status as FutureFundraiserIdea['status']) ?? 'idea',
    notes: String(r.notes ?? ''),
    createdAt: String(r.created_at),
  }))

  return {
    fundraisers,
    guildCharities,
    futureIdeas,
    paymentsConnected: isStripePaymentsConnected(),
  }
}

export async function listLiveFundraisersForCommunity(): Promise<{
  fundraisers: FundraiserRecord[]
  myOrders: (FundraiserOrder & { fundraiserName: string })[]
  paymentsConnected: boolean
  viewerEmail: string
  viewerName: string
}> {
  const v = await getViewer()
  if (!canUseCodex(v) || dataSource() === 'mock') {
    return { fundraisers: [], myOrders: [], paymentsConnected: false, viewerEmail: '', viewerName: '' }
  }
  const sb = createServerSupabase()!
  const { data: { user } } = await sb.auth.getUser()

  const [fRes, iRes, oRes, oiRes] = await Promise.all([
    sb.from('fundraisers').select('*').eq('status', 'live').order('start_date', { ascending: true }),
    sb.from('fundraiser_items').select('*').eq('active', true).order('sort_order', { ascending: true }),
    user
      ? sb.from('fundraiser_orders').select('*').eq('user_id', user.id).order('created_at', { ascending: false })
      : Promise.resolve({ data: [] }),
    user ? sb.from('fundraiser_order_items').select('*') : Promise.resolve({ data: [] }),
  ])

  const itemsByF = new Map<string, FundraiserItem[]>()
  for (const r of (iRes.data ?? []) as Record<string, unknown>[]) {
    const fid = String(r.fundraiser_id)
    const arr = itemsByF.get(fid) ?? []
    arr.push({
      id: String(r.id),
      fundraiserId: fid,
      name: String(r.name),
      description: String(r.description ?? ''),
      priceCents: Number(r.price_cents ?? 0),
      quantityLimit: typeof r.quantity_limit === 'number' ? r.quantity_limit : null,
      sortOrder: Number(r.sort_order ?? 0),
      active: Boolean(r.active),
    })
    itemsByF.set(fid, arr)
  }

  const fNameById = new Map<string, string>()
  const fundraisers: FundraiserRecord[] = await Promise.all(
    ((fRes.data ?? []) as Record<string, unknown>[]).map(async r => {
      const id = String(r.id)
      fNameById.set(id, String(r.name))
      const { data: donorRows } = await sb.rpc('list_fundraiser_donors', { p_fundraiser_id: id })
      const donors = ((donorRows ?? []) as { donor_display_name: string; created_at: string }[]).map(d => ({
        donorDisplayName: d.donor_display_name,
        createdAt: d.created_at,
      }))
      const rec = mapFundraiserRow(r, itemsByF.get(id) ?? [], [])
      rec.donors = donors
      return rec
    }),
  )

  const linesByOrder = new Map<string, FundraiserOrderLine[]>()
  for (const r of (oiRes.data ?? []) as Record<string, unknown>[]) {
    const oid = String(r.order_id)
    const arr = linesByOrder.get(oid) ?? []
    arr.push({
      id: String(r.id),
      itemId: (r.item_id as string | null) ?? null,
      itemName: String(r.item_name),
      unitPriceCents: Number(r.unit_price_cents ?? 0),
      quantity: Number(r.quantity ?? 1),
    })
    linesByOrder.set(oid, arr)
  }

  const myOrders = ((oRes.data ?? []) as Record<string, unknown>[]).map(r => ({
    id: String(r.id),
    fundraiserId: String(r.fundraiser_id),
    fundraiserName: fNameById.get(String(r.fundraiser_id)) ?? 'Fundraiser',
    userId: String(r.user_id),
    memberName: String(r.member_name),
    memberEmail: String(r.member_email),
    memberPhone: (r.member_phone as string | null) ?? null,
    fulfillmentMethod: (r.fulfillment_method as FulfillmentMethod) ?? 'pickup',
    shippingAddress: (r.shipping_address as string | null) ?? null,
    subtotalCents: Number(r.subtotal_cents ?? 0),
    shippingCents: Number(r.shipping_cents ?? 0),
    totalCents: Number(r.total_cents ?? 0),
    status: (r.status as OrderStatus) ?? 'reserved',
    notes: (r.notes as string | null) ?? null,
    donorRecognitionOptIn: Boolean(r.donor_recognition_opt_in),
    donorDisplayName: (r.donor_display_name as string | null) ?? null,
    createdAt: String(r.created_at),
    items: linesByOrder.get(String(r.id)) ?? [],
  }))

  return {
    fundraisers,
    myOrders,
    paymentsConnected: isStripePaymentsConnected(),
    viewerEmail: user?.email ?? '',
    viewerName: v.kind === 'member' ? (v.name ?? '') : '',
  }
}

export function buildFundraiserSlug(name: string): string {
  return slugify(name)
}

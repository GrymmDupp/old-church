// Shared domain types. Field names stay camelCase for the UI; DB rows are snake_case
// and mapped in lib/data/*.

/** Five-stage tracker. PROPOSED defaults — the owner can rename these (see README). */
export const STAGES = ['inquiry', 'tour', 'booked', 'planning', 'complete'] as const
export type Stage = (typeof STAGES)[number]

export const STAGE_LABELS: Record<Stage, string> = {
  inquiry: 'Inquiry',
  tour: 'Tour',
  booked: 'Booked (deposit secured)',
  planning: 'Planning',
  complete: 'Wedding / Complete',
}

/** Stages a couple can have app access in (deposit secured). */
export const COUPLE_ACCESS_STAGES: Stage[] = ['booked', 'planning', 'complete']

export type Booking = {
  id: string
  coupleNames: string
  primaryEmail: string
  primaryPhone: string
  eventDate: string
  ceremonyTime: string
  eventType: string
  packageTier: string
  baseRate: number
  depositPaid: number
  balanceDue: number
  stage: Stage
  receptionHold: boolean
  notes: string
  /** Guest share token, when one has been issued (admin/couple views only). */
  shareToken: string
  vendorShareToken?: string
  createdAt: string
}

export type PaymentKind = 'deposit' | 'balance' | 'addon' | 'refund'
export type PaymentMethod = 'cash' | 'check' | 'card' | 'venmo' | 'paypal' | 'zelle' | 'other'

export type Payment = {
  id: string
  bookingId: string
  kind: PaymentKind
  amount: number
  method: PaymentMethod
  reference?: string
  paidAt: string
  receiptNumber: string
  receiptSentAt?: string | null
}

export type StageHistoryEntry = {
  id: string
  bookingId: string
  fromStage: Stage | null
  toStage: Stage
  note?: string | null
  changedAt: string
}

export type Vendor = {
  id: string
  bookingId: string
  name: string
  role?: string | null
  email?: string | null
  phone?: string | null
  loadInAt?: string | null
  notes?: string | null
  /** Optional linked community account (vendor assignment). */
  userId?: string | null
}

export type ShareAudience = 'guest' | 'vendor'

export type GuestUpload = {
  id: string
  bookingId: string
  uploaderName: string
  photoUrl: string
  caption: string
  uploadedAt: string
}

/** What a guest sees through a share link. No payment or contact details. */
export type GuestShareView = {
  bookingId: string
  coupleNames: string
  eventDate: string
  ceremonyTime: string
  uploads: GuestUpload[]
}

/** What a vendor sees through a share link. */
export type VendorShareView = {
  bookingId: string
  coupleNames: string
  eventDate: string
  ceremonyTime: string
  vendor: Vendor | null
  vendors: Vendor[]
}

export type MilestoneKind = 'tour' | 'deposit_due' | 'final_payment' | 'rehearsal' | 'wedding_day'

export type BookingDocument = {
  id: string
  bookingId: string
  name: string
  mimeType?: string | null
  sizeBytes?: number | null
  visibleToCouple: boolean
  createdAt: string
  /** Short-lived signed URL (server generated). Empty in demo mode. */
  url?: string
}

export type CommunityKind = 'guild' | 'soul_care_sunday' | 'event' | 'class'

export const COMMUNITY_KIND_LABELS: Record<CommunityKind, string> = {
  guild: 'Guilds',
  soul_care_sunday: 'Soul Care Sundays',
  event: 'Events',
  class: 'Classes',
}

export type CommunityItem = {
  id: string
  kind: CommunityKind
  title: string
  description?: string | null
  schedule?: string | null
  location?: string | null
}

/** A booking a community member is assigned to as a vendor: logistics only, nothing private. */
export type VendorGig = {
  vendorId: string
  bookingId: string
  name: string
  role?: string | null
  coupleNames: string
  eventDate: string
  ceremonyTime: string
  /** Vendor share-link token for this gig (server resolved). */
  token?: string
}

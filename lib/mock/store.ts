import type { GuildRank } from '@/lib/data/community'
import 'server-only'
import { createHash } from 'crypto'
import type { Booking, Payment, Stage, StageHistoryEntry, Vendor, GuestUpload, BookingDocument, CommunityItem } from '@/lib/types/booking'

// Typed in-memory mock data used when Supabase isn't configured, so the app runs locally.
// Mirrors supabase/seed.sql. Resets whenever the server restarts.

export type MockShareLink = {
  id: string
  bookingId: string
  audience: 'guest' | 'vendor'
  vendorId: string | null
  token: string
  expiresAt: string | null
  revokedAt: string | null
}

type Store = {
  bookings: Booking[]
  payments: Payment[]
  history: StageHistoryEntry[]
  vendors: Vendor[]
  links: MockShareLink[]
  uploads: GuestUpload[]
  documents: BookingDocument[]
  community: CommunityItem[]
  journal: { id: string; title: string | null; body: string; createdAt: string }[]
  guilds: { guildId: string; rank: GuildRank; joinedAt: string }[]
  chat: { channels: { id: string; name: string; description: string | null; sortOrder: number }[]; messages: { id: string; channelId: string; userId: string; authorName: string; body: string; createdAt: string }[] }
  couples: { bookingId: string; email: string; inviteStatus: 'pending' | 'sent' }[]
  receiptSeq: number
  feedback: MockFeedback[]
  ezine?: MockEzine
}

// eZine contributor dashboard demo state (community side only). Types live in lib/data/ezine.ts.
export type MockEzine = {
  submissions: unknown[]
  files: unknown[]
  notes: unknown[]
  blobs: Record<string, { bytes: Uint8Array; mime: string }>
}

export type MockFeedback = {
  id: string
  userId: string | null
  userEmail: string | null
  userName: string | null
  pageUrl: string
  category: 'bug' | 'typo' | 'missing_entry' | 'feedback'
  message: string
  status: 'open' | 'reviewed' | 'resolved'
  adminNotes: string | null
  createdAt: string
  resolvedAt: string | null
}

export function hashToken(token: string) {
  return createHash('sha256').update(token, 'utf8').digest('hex')
}

function seed(): Store {
  const mk = (
    id: string, coupleNames: string, primaryEmail: string, stage: Stage,
    extra: Partial<Booking> = {}
  ): Booking => ({
    id, coupleNames, primaryEmail, primaryPhone: '', eventDate: '', ceremonyTime: '',
    eventType: 'Wedding', packageTier: '', baseRate: 0, depositPaid: 0, balanceDue: 0,
    stage, receptionHold: false, notes: '', shareToken: '', createdAt: '2026-12-01', ...extra,
  })
  const bookings: Booking[] = [
    mk('demo-001', 'Alex & Jordan', 'alex.jordan@example.com', 'planning', {
      primaryPhone: '517-555-0123', eventDate: '2027-06-15', ceremonyTime: '4:00 PM',
      packageTier: 'The Romantic Resonance', baseRate: 700, depositPaid: 100, balanceDue: 600,
      receptionHold: true, notes: 'Stained glass focus, floating candles discussed',
      shareToken: 'guest-demo-abc123', vendorShareToken: 'vendor-demo-abc123',
    }),
    mk('demo-002', 'Sam & Riley', 'sam.riley@example.com', 'booked', {
      primaryPhone: '517-555-0144', eventDate: '2027-09-04', ceremonyTime: '2:00 PM',
      eventType: 'Elopement', packageTier: 'The Kindred Circle', baseRate: 500, depositPaid: 100, balanceDue: 400,
    }),
    mk('demo-003', 'Morgan & Casey', 'morgan.casey@example.com', 'tour', {
      eventDate: '2027-10-30', ceremonyTime: '5:00 PM', packageTier: 'The Joyful Gathering',
      baseRate: 600, balanceDue: 600, notes: 'Tour scheduled',
    }),
    mk('demo-004', 'Taylor & Jamie', 'taylor.jamie@example.com', 'inquiry', { notes: 'Asked about availability' }),
  ]
  return {
    bookings,
    payments: [
      { id: 'pay-001', bookingId: 'demo-001', kind: 'deposit', amount: 100, method: 'check', paidAt: '2026-12-01T15:00:00Z', receiptNumber: 'OC-2026-0001' },
      { id: 'pay-002', bookingId: 'demo-002', kind: 'deposit', amount: 100, method: 'venmo', paidAt: '2026-12-10T15:00:00Z', receiptNumber: 'OC-2026-0002' },
    ],
    history: [
      { id: 'h1', bookingId: 'demo-001', fromStage: null, toStage: 'inquiry', changedAt: '2026-11-20T12:00:00Z' },
      { id: 'h2', bookingId: 'demo-001', fromStage: 'inquiry', toStage: 'booked', changedAt: '2026-12-01T15:00:00Z' },
      { id: 'h3', bookingId: 'demo-001', fromStage: 'booked', toStage: 'planning', changedAt: '2026-12-03T12:00:00Z' },
    ],
    vendors: [
      { id: 'vendor-001', bookingId: 'demo-001', name: 'Demo Photography', role: 'Photographer', email: 'photo@example.com', notes: 'Arrive 45 minutes before the ceremony.' },
      // A community member hired as a vendor (demo of the vendor assignment).
      { id: 'vendor-002', bookingId: 'demo-001', name: 'Community Vendor (demo)', role: 'Vendor', email: 'siege.demo@example.com', notes: 'Demo assignment: load-in details will appear here.', userId: 'mock-community-vendor' },
    ],
    links: [
      { id: 'link-001', bookingId: 'demo-001', audience: 'guest', vendorId: null, token: 'guest-demo-abc123', expiresAt: '2027-07-15T00:00:00Z', revokedAt: null },
      { id: 'link-002', bookingId: 'demo-001', audience: 'vendor', vendorId: 'vendor-001', token: 'vendor-demo-abc123', expiresAt: '2027-07-15T00:00:00Z', revokedAt: null },
      { id: 'link-003', bookingId: 'demo-001', audience: 'vendor', vendorId: 'vendor-002', token: 'vendor-community-demo', expiresAt: '2027-07-15T00:00:00Z', revokedAt: null },
    ],
    uploads: [],
    documents: [
      { id: 'doc-001', bookingId: 'demo-001', name: 'Venue agreement (demo placeholder)', mimeType: 'application/pdf', visibleToCouple: true, createdAt: '2026-12-01T15:10:00Z' },
    ],
    community: [
      { id: 'ci-1', kind: 'soul_care_sunday', title: 'Soul Care Sunday', description: 'Informal potluck gathering open to all faiths. Free; donations gratefully accepted. Placeholder text: confirm wording.', schedule: 'Every Sunday (the time rotates between noon and 5:00 PM)', location: '101 Main Street, Horton, MI' },
      { id: 'ci-2', kind: 'event', title: 'WytchCraft Night', description: 'Make something with intention, led by the Artisan Guild. Free, donations welcome. BYOC (bring your own craft), or use the shared supplies.', schedule: 'Every Wednesday, 6:00 to 8:00 PM ET', location: '101 Main Street, Horton, MI' },
      { id: 'ci-3', kind: 'event', title: 'Wheel of the Year gatherings', description: 'Community sabbat gatherings. Placeholder: list upcoming dates here.', schedule: 'See the main site for dates', location: '101 Main Street, Horton, MI' },
      { id: 'ci-9', kind: 'class', title: 'Classes', description: 'Placeholder: class list will appear here. See the Courses page on the main site for now.' },
    ],
    journal: [],
    guilds: [],
    chat: { channels: [{ id: 'soul-care-sundays', name: 'Soul Care Sundays', description: 'A place around the weekly Soul Care Sunday gathering: what you are carrying, what you are making, what you would like held.', sortOrder: 10 }], messages: [] },
    couples: [
      { bookingId: 'demo-001', email: 'alex.jordan@example.com', inviteStatus: 'sent' },
      { bookingId: 'demo-002', email: 'sam.riley@example.com', inviteStatus: 'pending' },
    ],
    receiptSeq: 2,
    feedback: [],
  }
}

const g = globalThis as unknown as { __ocMockStore?: Store }
export function mockStore(): Store {
  if (!g.__ocMockStore) g.__ocMockStore = seed()
  return g.__ocMockStore
}

export function newId(prefix: string) {
  return prefix + '-' + Math.random().toString(36).slice(2, 10)
}

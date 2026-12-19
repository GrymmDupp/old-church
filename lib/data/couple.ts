import 'server-only'
import { createServerSupabase, createServiceSupabase } from '@/lib/supabase/server'
import { dataSource, type DataSource } from './source'
import { mockStore } from '@/lib/mock/store'
import { mapBooking, mapPayment } from './bookings'
import { listBookingDocuments } from './documents'
import { getSession } from '@/lib/auth/session'
import type { Booking, BookingDocument, Payment } from '@/lib/types/booking'

export type CoupleDashboardResult =
  | { status: 'ok'; source: DataSource; booking: Booking; payments: Payment[]; documents: BookingDocument[]; demo: boolean }
  | { status: 'signed_out' }
  | { status: 'no_access' }

/**
 * Couple dashboard data. A couple account only exists after the deposit is secured, and
 * RLS enforces it again: couple_bookings / payments / booking_documents return rows only
 * for role = couple with a recorded deposit and stage Booked or later.
 * Demo mode shows the sample couple so the page renders without Supabase.
 */
export async function getCoupleDashboard(): Promise<CoupleDashboardResult> {
  const source = dataSource()
  if (source === 'mock') {
    const s = mockStore()
    const b = s.bookings.find(x => x.id === 'demo-001')!
    // Share tokens for this booking's general (non-vendor-specific) links.
    const guest = s.links.find(l => l.bookingId === b.id && l.audience === 'guest' && !l.vendorId)
    const vendor = s.links.find(l => l.bookingId === b.id && l.audience === 'vendor' && !l.vendorId)
    return {
      status: 'ok', source, demo: true,
      booking: { ...b, shareToken: guest?.token ?? b.shareToken, vendorShareToken: vendor?.token ?? b.vendorShareToken },
      payments: s.payments.filter(p => p.bookingId === b.id),
      documents: s.documents.filter(d => d.bookingId === b.id && d.visibleToCouple),
    }
  }
  const session = await getSession()
  if (!session) return { status: 'signed_out' }
  if (session.role !== 'couple') return { status: 'no_access' }
  const sb = createServerSupabase()!

  const { data: rows } = await sb.from('couple_bookings').select('*').limit(1)
  const row = rows?.[0]
  if (!row) return { status: 'no_access' }

  const { data: pays } = await sb.from('payments').select('*').eq('booking_id', row.id).order('paid_at')
  const payments = (pays ?? []).map(mapPayment)

  // share_links is admin-only under RLS; read this couple's own general links with the
  // service role, scoped to the booking RLS just confirmed belongs to this user.
  const svc = createServiceSupabase()
  const tokens: { guest?: string; vendor?: string } = {}
  if (svc) {
    const { data: links } = await svc.from('share_links').select('audience, token, expires_at')
      .eq('booking_id', row.id).is('revoked_at', null).is('vendor_id', null)
    for (const l of links ?? []) {
      if (l.expires_at && new Date(l.expires_at) < new Date()) continue
      if (l.audience === 'guest' && !tokens.guest) tokens.guest = l.token ?? undefined
      if (l.audience === 'vendor' && !tokens.vendor) tokens.vendor = l.token ?? undefined
    }
  }
  const documents = await listBookingDocuments(row.id)
  return { status: 'ok', source, booking: mapBooking(row, payments, tokens), payments, documents, demo: false }
}

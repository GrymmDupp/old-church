import 'server-only'
import { createServerSupabase, createServiceSupabase } from '@/lib/supabase/server'
import { dataSource, type DataSource } from './source'
import { mockStore } from '@/lib/mock/store'
import { mapBooking, mapPayment } from './bookings'
import type { Booking } from '@/lib/types/booking'

export type CoupleDashboardResult =
  | { status: 'ok'; source: DataSource; booking: Booking; demo: boolean }
  | { status: 'signed_out' }
  | { status: 'no_access' }

/**
 * Couple dashboard data. Access rule: couples only after the deposit is secured —
 * enforced by RLS on couple_bookings (is_couple_of checks the deposit and stage).
 * Mock mode shows the demo couple so the page renders without Supabase.
 */
export async function getCoupleDashboard(): Promise<CoupleDashboardResult> {
  const source = dataSource()
  if (source === 'mock') {
    const b = mockStore().bookings.find(x => x.id === 'demo-001')!
    return { status: 'ok', source, booking: { ...b }, demo: true }
  }
  const sb = createServerSupabase()!
  const { data: { user } } = await sb.auth.getUser()
  if (!user) return { status: 'signed_out' }

  const { data: rows } = await sb.from('couple_bookings').select('*').limit(1)
  const row = rows?.[0]
  if (!row) return { status: 'no_access' }

  const { data: pays } = await sb.from('payments').select('*').eq('booking_id', row.id)
  // share_links is admin-only under RLS; read the couple's own links with the service role,
  // scoped to the booking that RLS just confirmed belongs to this user.
  const svc = createServiceSupabase()
  const tokens: { guest?: string; vendor?: string } = {}
  if (svc) {
    const { data: links } = await svc.from('share_links').select('audience, token, expires_at, revoked_at').eq('booking_id', row.id).is('revoked_at', null)
    for (const l of links ?? []) {
      if (l.expires_at && new Date(l.expires_at) < new Date()) continue
      if (l.audience === 'guest' && !tokens.guest) tokens.guest = l.token ?? undefined
      if (l.audience === 'vendor' && !tokens.vendor) tokens.vendor = l.token ?? undefined
    }
  }
  return { status: 'ok', source, booking: mapBooking(row, (pays ?? []).map(mapPayment), tokens), demo: false }
}

import 'server-only'
import { randomBytes } from 'crypto'
import { createServerSupabase, createServiceSupabase } from '@/lib/supabase/server'
import { dataSource, type DataSource } from './source'
import { mockStore, newId, hashToken } from '@/lib/mock/store'
import {
  COUPLE_ACCESS_STAGES, STAGES,
  type Booking, type Payment, type PaymentKind, type PaymentMethod, type Stage, type StageHistoryEntry,
} from '@/lib/types/booking'

export type ActionResult<T = undefined> = { ok: true; data: T; message?: string } | { ok: false; error: string }

type BookingRow = {
  id: string; couple_names: string; primary_email: string; primary_phone: string | null
  event_date: string | null; ceremony_time: string | null; event_type: string | null
  package_tier: string | null; base_rate: number | string; reception_hold: boolean
  notes?: string | null; stage: Stage; created_at: string
}
type PaymentRow = {
  id: string; booking_id: string; kind: PaymentKind; amount: number | string; method: PaymentMethod
  reference: string | null; paid_at: string; receipt_number: string; receipt_sent_at: string | null
}

export function mapPayment(r: PaymentRow): Payment {
  return {
    id: r.id, bookingId: r.booking_id, kind: r.kind, amount: Number(r.amount), method: r.method,
    reference: r.reference ?? undefined, paidAt: r.paid_at, receiptNumber: r.receipt_number,
    receiptSentAt: r.receipt_sent_at,
  }
}

function totals(baseRate: number, payments: Payment[]) {
  const paid = payments.filter(p => p.kind !== 'refund').reduce((s, p) => s + p.amount, 0)
    - payments.filter(p => p.kind === 'refund').reduce((s, p) => s + p.amount, 0)
  const depositPaid = payments.filter(p => p.kind === 'deposit').reduce((s, p) => s + p.amount, 0)
  return { depositPaid, balanceDue: Math.max(0, Math.round((baseRate - paid) * 100) / 100) }
}

export function mapBooking(r: BookingRow, payments: Payment[], tokens: { guest?: string; vendor?: string } = {}): Booking {
  const baseRate = Number(r.base_rate)
  return {
    id: r.id,
    coupleNames: r.couple_names,
    primaryEmail: r.primary_email,
    primaryPhone: r.primary_phone ?? '',
    eventDate: r.event_date ?? '',
    ceremonyTime: r.ceremony_time ?? '',
    eventType: r.event_type ?? 'Wedding',
    packageTier: r.package_tier ?? '',
    baseRate,
    ...totals(baseRate, payments),
    stage: r.stage,
    receptionHold: r.reception_hold,
    notes: r.notes ?? '',
    shareToken: tokens.guest ?? '',
    vendorShareToken: tokens.vendor,
    createdAt: r.created_at,
  }
}

function recomputeMock(b: Booking) {
  const pays = mockStore().payments.filter(p => p.bookingId === b.id)
  Object.assign(b, totals(b.baseRate, pays))
}

// ------------------------------------------------------------------ admin reads

export async function listBookingsAdmin(): Promise<{ source: DataSource; bookings: Booking[] }> {
  const source = dataSource()
  if (source === 'mock') {
    const s = mockStore()
    s.bookings.forEach(recomputeMock)
    return { source, bookings: [...s.bookings] }
  }
  const sb = createServerSupabase()!
  const [{ data: rows, error }, { data: pays }] = await Promise.all([
    sb.from('bookings').select('*').order('event_date', { ascending: true, nullsFirst: false }),
    sb.from('payments').select('*'),
  ])
  if (error) throw new Error(error.message)
  const payments = (pays ?? []).map(mapPayment)
  return {
    source,
    bookings: (rows ?? []).map((r: BookingRow) => mapBooking(r, payments.filter(p => p.bookingId === r.id))),
  }
}

export async function getBookingAdmin(id: string): Promise<Booking | null> {
  if (dataSource() === 'mock') {
    const b = mockStore().bookings.find(x => x.id === id)
    if (b) recomputeMock(b)
    return b ?? null
  }
  const sb = createServerSupabase()!
  const { data } = await sb.from('bookings').select('*').eq('id', id).maybeSingle()
  if (!data) return null
  const { data: pays } = await sb.from('payments').select('*').eq('booking_id', id)
  const { data: links } = await sb.from('share_links').select('audience, token, expires_at, vendor_id').eq('booking_id', id).is('revoked_at', null).is('vendor_id', null)
  const tokens: { guest?: string; vendor?: string } = {}
  for (const l of (links ?? []) as { audience: string; token: string | null; expires_at: string | null }[]) {
    if (l.expires_at && new Date(l.expires_at) < new Date()) continue
    if (l.audience === 'guest' && !tokens.guest) tokens.guest = l.token ?? undefined
    if (l.audience === 'vendor' && !tokens.vendor) tokens.vendor = l.token ?? undefined
  }
  return mapBooking(data as BookingRow, (pays ?? []).map(mapPayment), tokens)
}

export async function listPayments(bookingId: string): Promise<Payment[]> {
  if (dataSource() === 'mock') return mockStore().payments.filter(p => p.bookingId === bookingId)
  const sb = createServerSupabase()!
  const { data } = await sb.from('payments').select('*').eq('booking_id', bookingId).order('paid_at')
  return (data ?? []).map(mapPayment)
}

export async function getPayment(paymentId: string): Promise<Payment | null> {
  if (dataSource() === 'mock') return mockStore().payments.find(p => p.id === paymentId) ?? null
  const sb = createServerSupabase()!
  const { data } = await sb.from('payments').select('*').eq('id', paymentId).maybeSingle()
  return data ? mapPayment(data as PaymentRow) : null
}

export async function listStageHistory(bookingId: string): Promise<StageHistoryEntry[]> {
  if (dataSource() === 'mock') return mockStore().history.filter(h => h.bookingId === bookingId)
  const sb = createServerSupabase()!
  const { data } = await sb.from('stage_history').select('*').eq('booking_id', bookingId).order('changed_at')
  return (data ?? []).map((h: { id: string; booking_id: string; from_stage: Stage | null; to_stage: Stage; note: string | null; changed_at: string }) => ({
    id: h.id, bookingId: h.booking_id, fromStage: h.from_stage, toStage: h.to_stage, note: h.note, changedAt: h.changed_at,
  }))
}

// ------------------------------------------------------------------ admin writes

export type NewBookingInput = {
  coupleNames: string; email: string; phone?: string; eventDate?: string; ceremonyTime?: string
  eventType?: string; packageTier?: string; baseRate?: number; stage?: Stage
}

export async function createBooking(input: NewBookingInput): Promise<ActionResult<Booking>> {
  if (!input.coupleNames?.trim() || !input.email?.trim()) return { ok: false, error: 'Couple names and email are required.' }
  const stage: Stage = input.stage && STAGES.includes(input.stage) ? input.stage : 'inquiry'
  if (COUPLE_ACCESS_STAGES.includes(stage)) return { ok: false, error: 'Create the booking first, record the deposit, then move it to Booked.' }

  if (dataSource() === 'mock') {
    const b: Booking = {
      id: newId('demo'), coupleNames: input.coupleNames.trim(), primaryEmail: input.email.trim(),
      primaryPhone: input.phone ?? '', eventDate: input.eventDate ?? '', ceremonyTime: input.ceremonyTime ?? '',
      eventType: input.eventType || 'Wedding', packageTier: input.packageTier ?? '', baseRate: Number(input.baseRate) || 0,
      depositPaid: 0, balanceDue: Number(input.baseRate) || 0, stage, receptionHold: false, notes: '', shareToken: '',
      createdAt: new Date().toISOString(),
    }
    mockStore().bookings.push(b)
    mockStore().history.push({ id: newId('h'), bookingId: b.id, fromStage: null, toStage: stage, changedAt: new Date().toISOString() })
    return { ok: true, data: b }
  }
  const sb = createServerSupabase()!
  const { data, error } = await sb.from('bookings').insert({
    couple_names: input.coupleNames.trim(), primary_email: input.email.trim(), primary_phone: input.phone || null,
    event_date: input.eventDate || null, ceremony_time: input.ceremonyTime || null, event_type: input.eventType || 'Wedding',
    package_tier: input.packageTier || null, base_rate: Number(input.baseRate) || 0, stage,
  }).select('*').single()
  if (error) return { ok: false, error: error.message }
  return { ok: true, data: mapBooking(data as BookingRow, []) }
}

export async function recordPayment(input: {
  bookingId: string; kind: PaymentKind; amount: number; method: PaymentMethod; reference?: string
}): Promise<ActionResult<Payment>> {
  const amount = Number(input.amount)
  if (!(amount > 0)) return { ok: false, error: 'Amount must be greater than zero.' }

  if (dataSource() === 'mock') {
    const s = mockStore()
    if (!s.bookings.some(b => b.id === input.bookingId)) return { ok: false, error: 'Booking not found.' }
    s.receiptSeq += 1
    const p: Payment = {
      id: newId('pay'), bookingId: input.bookingId, kind: input.kind, amount, method: input.method,
      reference: input.reference, paidAt: new Date().toISOString(),
      receiptNumber: 'OC-' + new Date().getFullYear() + '-' + String(s.receiptSeq).padStart(4, '0'),
    }
    s.payments.push(p)
    return { ok: true, data: p }
  }
  const sb = createServerSupabase()!
  const { data, error } = await sb.from('payments').insert({
    booking_id: input.bookingId, kind: input.kind, amount, method: input.method, reference: input.reference || null,
  }).select('*').single()
  if (error) return { ok: false, error: error.message }
  return { ok: true, data: mapPayment(data as PaymentRow) }
}

/**
 * Move a booking to another stage. The database enforces the deposit gate
 * (Booked / Planning / Complete need a recorded deposit). Reaching Booked creates the
 * couple record and triggers the account invite.
 */
export async function moveStage(bookingId: string, to: Stage, note?: string): Promise<ActionResult<{ booking: Booking; invite?: string }>> {
  if (!STAGES.includes(to)) return { ok: false, error: 'Unknown stage.' }

  if (dataSource() === 'mock') {
    const s = mockStore()
    const b = s.bookings.find(x => x.id === bookingId)
    if (!b) return { ok: false, error: 'Booking not found.' }
    const hasDeposit = s.payments.some(p => p.bookingId === bookingId && p.kind === 'deposit')
    if (COUPLE_ACCESS_STAGES.includes(to) && !hasDeposit) {
      return { ok: false, error: 'Record a deposit before moving this booking to ' + to + '.' }
    }
    if (b.stage !== to) {
      s.history.push({ id: newId('h'), bookingId, fromStage: b.stage, toStage: to, note: note ?? null, changedAt: new Date().toISOString() })
      b.stage = to
    }
    let invite: string | undefined
    if (COUPLE_ACCESS_STAGES.includes(to) && !s.couples.some(c => c.bookingId === bookingId)) {
      s.couples.push({ bookingId, email: b.primaryEmail, inviteStatus: 'pending' })
      invite = 'Couple record created; invite pending (mock mode sends nothing).'
      await ensureShareLinks(bookingId)
    }
    recomputeMock(b)
    return { ok: true, data: { booking: { ...b }, invite } }
  }

  const sb = createServerSupabase()!
  const { data, error } = await sb.rpc('move_booking_stage', { p_booking: bookingId, p_to: to, p_note: note ?? null })
  if (error) return { ok: false, error: error.message }
  const row = (Array.isArray(data) ? data[0] : data) as BookingRow
  let invite: string | undefined
  if (COUPLE_ACCESS_STAGES.includes(row.stage)) {
    invite = await inviteCouple(bookingId)
    await ensureShareLinks(bookingId)
  }
  const booking = await getBookingAdmin(bookingId)
  return { ok: true, data: { booking: booking!, invite } }
}

/**
 * Couple account invite. Only sends when the couple record exists (i.e. a deposit was
 * recorded and the booking reached Booked). Uses Supabase auth admin invite email.
 */
export async function inviteCouple(bookingId: string): Promise<string> {
  const svc = createServiceSupabase()
  if (!svc) return 'Invite skipped: service role not configured.'
  const { data: couple } = await svc.from('couples').select('*').eq('booking_id', bookingId).maybeSingle()
  if (!couple) return 'No couple record (deposit not recorded yet).'
  if (couple.invite_status === 'sent' || couple.invite_status === 'accepted') return 'Couple already invited.'
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || ''
  const { data, error } = await svc.auth.admin.inviteUserByEmail(couple.email, {
    redirectTo: appUrl ? appUrl + '/dashboard' : undefined,
  })
  if (error || !data?.user) {
    await svc.from('couples').update({ invite_status: 'failed' }).eq('id', couple.id)
    return 'Invite failed: ' + (error?.message ?? 'unknown error')
  }
  await svc.from('couples').update({ user_id: data.user.id, invite_status: 'sent', invited_at: new Date().toISOString() }).eq('id', couple.id)
  return 'Couple invite sent to ' + couple.email + '.'
}

/** Create guest + vendor share links if the booking has none active. Raw tokens are returned only for mock links. */
export async function ensureShareLinks(bookingId: string): Promise<void> {
  if (dataSource() === 'mock') {
    const s = mockStore()
    const b = s.bookings.find(x => x.id === bookingId)
    if (!b) return
    for (const audience of ['guest', 'vendor'] as const) {
      if (!s.links.some(l => l.bookingId === bookingId && l.audience === audience && !l.vendorId && !l.revokedAt)) {
        const token = audience + '-' + randomBytes(12).toString('base64url')
        s.links.push({ id: newId('link'), bookingId, audience, vendorId: null, token, expiresAt: null, revokedAt: null })
        if (audience === 'guest') b.shareToken = token; else b.vendorShareToken = token
      }
    }
    return
  }
  const svc = createServiceSupabase()
  if (!svc) return
  const { data: existing } = await svc.from('share_links').select('audience').eq('booking_id', bookingId).is('revoked_at', null).is('vendor_id', null)
  for (const audience of ['guest', 'vendor'] as const) {
    if ((existing ?? []).some((l: { audience: string }) => l.audience === audience)) continue
    const token = randomBytes(18).toString('base64url')
    // token_hash is used for lookup; token lets admin/couple re-copy the link later.
    await svc.from('share_links').insert({ booking_id: bookingId, audience, token_hash: hashToken(token), token })
  }
}

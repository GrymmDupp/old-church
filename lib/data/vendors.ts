import 'server-only'
import { randomBytes } from 'node:crypto'
import { createServerSupabase, createServiceSupabase } from '@/lib/supabase/server'
import { dataSource } from './source'
import { mockStore, newId, hashToken } from '@/lib/mock/store'
import type { Vendor } from '@/lib/types/booking'

export type VendorRow = Vendor & { communityEmail?: string | null; linkToken?: string | null }

/** Vendors on a booking (owner view, through the owner's session). */
export async function listVendors(bookingId: string): Promise<VendorRow[]> {
  if (dataSource() === 'mock') {
    const s = mockStore()
    return s.vendors.filter(v => v.bookingId === bookingId).map(v => ({
      ...v, communityEmail: v.userId ? v.email : null, linkToken: s.links.find(l => l.vendorId === v.id && !l.revokedAt)?.token ?? null,
    }))
  }
  const sb = createServerSupabase()!
  const { data } = await sb.from('vendors').select('id, booking_id, name, role, email, phone, load_in_at, notes, user_id').eq('booking_id', bookingId).order('created_at')
  const rows = (data ?? []) as { id: string; booking_id: string; name: string; role: string | null; email: string | null; phone: string | null; load_in_at: string | null; notes: string | null; user_id: string | null }[]
  const ids = rows.map(r => r.id)
  const { data: links } = ids.length
    ? await sb.from('share_links').select('vendor_id, token').in('vendor_id', ids).eq('audience', 'vendor').is('revoked_at', null)
    : { data: [] as { vendor_id: string; token: string | null }[] }
  const tok = new Map((links ?? []).map((l: { vendor_id: string; token: string | null }) => [l.vendor_id, l.token]))
  return rows.map(r => ({
    id: r.id, bookingId: r.booking_id, name: r.name, role: r.role, email: r.email, phone: r.phone, loadInAt: r.load_in_at, notes: r.notes,
    userId: r.user_id ?? undefined, communityEmail: r.user_id ? r.email : null, linkToken: tok.get(r.id) ?? null,
  }))
}

export type NewVendor = { bookingId: string; name: string; role?: string; email?: string; notes?: string; linkToCommunityAccount: boolean }

/**
 * Add a vendor to a booking. If linkToCommunityAccount is set, the email must belong to an existing
 * COMMUNITY account (they signed up themselves). Couples and the owner can never be linked: the database
 * rejects it. Each vendor gets their own share link, so a community vendor sees only their own gig.
 */
export async function addVendor(v: NewVendor): Promise<{ ok: boolean; message: string }> {
  const name = v.name.trim().slice(0, 120)
  const email = (v.email ?? '').trim().toLowerCase()
  if (!name) return { ok: false, message: 'Vendor name is required.' }
  if (v.linkToCommunityAccount && !email) return { ok: false, message: 'Enter the community member’s email to link their account.' }

  if (dataSource() === 'mock') {
    const s = mockStore()
    let userId: string | undefined
    if (v.linkToCommunityAccount) {
      if (email !== 'siege.demo@example.com') return { ok: false, message: 'Demo mode: only siege.demo@example.com exists as a community account.' }
      userId = 'mock-community-vendor'
    }
    const id = newId('vendor')
    s.vendors.push({ id, bookingId: v.bookingId, name, role: v.role?.trim() || null, email: email || null, notes: v.notes?.trim() || null, userId })
    s.links.push({ id: newId('link'), bookingId: v.bookingId, audience: 'vendor', vendorId: id, token: 'vendor-' + randomBytes(9).toString('base64url'), expiresAt: null, revokedAt: null })
    return { ok: true, message: 'Vendor added' + (userId ? ' and linked to the community account.' : '.') }
  }

  const sb = createServerSupabase()!
  let userId: string | null = null
  if (v.linkToCommunityAccount) {
    const { data: p } = await sb.from('profiles').select('user_id, role').ilike('email', email).maybeSingle()
    if (!p) return { ok: false, message: 'No community account uses that email. They need to sign up at /signup first.' }
    if (p.role !== 'community' && p.role !== 'vendor_guest') return { ok: false, message: 'That account is not a community account, so it cannot be linked as a vendor.' }
    userId = p.user_id as string
  }
  const { data: row, error } = await sb.from('vendors').insert({
    booking_id: v.bookingId, name, role: v.role?.trim() || null, email: email || null, notes: v.notes?.trim() || null, user_id: userId,
  }).select('id').single()
  if (error || !row) return { ok: false, message: 'Could not add vendor: ' + (error?.message ?? 'unknown error') }

  const svc = createServiceSupabase()
  if (svc) {
    const token = randomBytes(18).toString('base64url')
    await svc.from('share_links').insert({ booking_id: v.bookingId, audience: 'vendor', vendor_id: row.id, token_hash: hashToken(token), token })
  }
  return { ok: true, message: 'Vendor added' + (userId ? ' and linked to the community account.' : '.') }
}

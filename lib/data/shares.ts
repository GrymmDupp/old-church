import 'server-only'
import { createServiceSupabase } from '@/lib/supabase/server'
import { dataSource, type DataSource } from './source'
import { mockStore, hashToken, newId } from '@/lib/mock/store'
import type { GuestShareView, VendorShareView, Vendor, ShareAudience } from '@/lib/types/booking'

type ResolvedLink = { id: string; bookingId: string; audience: ShareAudience; vendorId: string | null }

/**
 * Resolve a share token server-side with the service role. Returns null when the token is
 * unknown, for the wrong audience, expired, or revoked. Guests/vendors never query the DB directly.
 */
async function resolveToken(token: string, audience: ShareAudience): Promise<{ link: ResolvedLink; source: DataSource } | null> {
  if (!token || token.length > 200) return null
  const source = dataSource()
  const now = new Date()
  if (source === 'mock') {
    const l = mockStore().links.find(x => x.token === token && x.audience === audience)
    if (!l || l.revokedAt) return null
    if (l.expiresAt && new Date(l.expiresAt) < now) return null
    return { link: { id: l.id, bookingId: l.bookingId, audience, vendorId: l.vendorId }, source }
  }
  const svc = createServiceSupabase()!
  const { data } = await svc.from('share_links')
    .select('id, booking_id, audience, vendor_id, expires_at, revoked_at')
    .eq('token_hash', hashToken(token)).eq('audience', audience).maybeSingle()
  if (!data || data.revoked_at) return null
  if (data.expires_at && new Date(data.expires_at) < now) return null
  await svc.from('share_links').update({ last_access_at: now.toISOString() }).eq('id', data.id)
  return { link: { id: data.id, bookingId: data.booking_id, audience, vendorId: data.vendor_id }, source }
}

async function signedUrl(path: string): Promise<string> {
  const svc = createServiceSupabase()
  if (!svc) return ''
  const { data } = await svc.storage.from('guest-photos').createSignedUrl(path, 60 * 60)
  return data?.signedUrl ?? ''
}

export async function getGuestShare(token: string): Promise<(GuestShareView & { source: DataSource }) | null> {
  const r = await resolveToken(token, 'guest')
  if (!r) return null
  if (r.source === 'mock') {
    const s = mockStore()
    const b = s.bookings.find(x => x.id === r.link.bookingId)
    if (!b) return null
    return {
      source: 'mock', bookingId: b.id, coupleNames: b.coupleNames, eventDate: b.eventDate, ceremonyTime: b.ceremonyTime,
      uploads: s.uploads.filter(u => u.bookingId === b.id),
    }
  }
  const svc = createServiceSupabase()!
  const { data: b } = await svc.from('bookings').select('id, couple_names, event_date, ceremony_time').eq('id', r.link.bookingId).maybeSingle()
  if (!b) return null
  const { data: ups } = await svc.from('guest_uploads').select('*').eq('booking_id', b.id).eq('approved', true).order('created_at', { ascending: false }).limit(60)
  const uploads = await Promise.all((ups ?? []).map(async (u: { id: string; booking_id: string; uploader_name: string | null; caption: string | null; storage_path: string; created_at: string }) => ({
    id: u.id, bookingId: u.booking_id, uploaderName: u.uploader_name ?? '', caption: u.caption ?? '',
    photoUrl: await signedUrl(u.storage_path), uploadedAt: u.created_at,
  })))
  return { source: 'supabase', bookingId: b.id, coupleNames: b.couple_names, eventDate: b.event_date ?? '', ceremonyTime: b.ceremony_time ?? '', uploads }
}

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
const MAX_BYTES = 15 * 1024 * 1024

export async function uploadGuestPhoto(token: string, form: FormData): Promise<{ ok: boolean; message: string }> {
  const r = await resolveToken(token, 'guest')
  if (!r) return { ok: false, message: 'This share link is no longer valid.' }
  const file = form.get('photo')
  const uploaderName = String(form.get('name') ?? '').slice(0, 120)
  const caption = String(form.get('caption') ?? '').slice(0, 500)
  if (!(file instanceof File) || file.size === 0) return { ok: false, message: 'Please choose a photo.' }
  if (!ALLOWED_TYPES.includes(file.type)) return { ok: false, message: 'Please upload a JPG, PNG, WEBP or HEIC photo.' }
  if (file.size > MAX_BYTES) return { ok: false, message: 'Photos must be 15 MB or smaller.' }

  if (r.source === 'mock') {
    mockStore().uploads.unshift({
      id: newId('up'), bookingId: r.link.bookingId, uploaderName, caption,
      photoUrl: '', uploadedAt: new Date().toISOString(),
    })
    return { ok: true, message: 'Photo noted (demo mode: nothing is stored).' }
  }
  const svc = createServiceSupabase()!
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5)
  const path = r.link.bookingId + '/' + crypto.randomUUID() + '.' + ext
  const { error: upErr } = await svc.storage.from('guest-photos').upload(path, file, { contentType: file.type, upsert: false })
  if (upErr) return { ok: false, message: 'Upload failed: ' + upErr.message }
  const { error } = await svc.from('guest_uploads').insert({
    booking_id: r.link.bookingId, share_link_id: r.link.id, uploader_name: uploaderName || null,
    caption: caption || null, storage_path: path, mime_type: file.type, size_bytes: file.size,
  })
  if (error) return { ok: false, message: 'Upload failed: ' + error.message }
  return { ok: true, message: 'Thank you! Your photo was added to the couple’s album.' }
}

export async function getVendorShare(token: string): Promise<(VendorShareView & { source: DataSource }) | null> {
  const r = await resolveToken(token, 'vendor')
  if (!r) return null
  const mapVendor = (v: { id: string; booking_id: string; name: string; role: string | null; email: string | null; phone: string | null; load_in_at: string | null; notes: string | null }): Vendor => ({
    id: v.id, bookingId: v.booking_id, name: v.name, role: v.role, email: v.email, phone: v.phone, loadInAt: v.load_in_at, notes: v.notes,
  })
  if (r.source === 'mock') {
    const s = mockStore()
    const b = s.bookings.find(x => x.id === r.link.bookingId)
    if (!b) return null
    const vendors = s.vendors.filter(v => v.bookingId === b.id)
    return {
      source: 'mock', bookingId: b.id, coupleNames: b.coupleNames, eventDate: b.eventDate, ceremonyTime: b.ceremonyTime,
      vendor: vendors.find(v => v.id === r.link.vendorId) ?? null, vendors,
    }
  }
  const svc = createServiceSupabase()!
  const { data: b } = await svc.from('bookings').select('id, couple_names, event_date, ceremony_time').eq('id', r.link.bookingId).maybeSingle()
  if (!b) return null
  const { data: vs } = await svc.from('vendors').select('*').eq('booking_id', b.id)
  const vendors = (vs ?? []).map(mapVendor)
  return {
    source: 'supabase', bookingId: b.id, coupleNames: b.couple_names, eventDate: b.event_date ?? '', ceremonyTime: b.ceremony_time ?? '',
    vendor: r.link.vendorId ? vendors.find(v => v.id === r.link.vendorId) ?? null : null, vendors,
  }
}

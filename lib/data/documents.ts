import 'server-only'
import { createServerSupabase } from '@/lib/supabase/server'
import { dataSource } from './source'
import { mockStore, newId } from '@/lib/mock/store'
import type { BookingDocument } from '@/lib/types/booking'

type DocRow = {
  id: string; booking_id: string; name: string; storage_path: string; mime_type: string | null
  size_bytes: number | null; visible_to_couple: boolean; created_at: string
}

const BUCKET = 'booking-documents'
const ALLOWED = [
  'application/pdf', 'image/jpeg', 'image/png', 'text/plain',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]
const MAX_BYTES = 25 * 1024 * 1024

function mapDoc(r: DocRow, url?: string): BookingDocument {
  return {
    id: r.id, bookingId: r.booking_id, name: r.name, mimeType: r.mime_type, sizeBytes: r.size_bytes,
    visibleToCouple: r.visible_to_couple, createdAt: r.created_at, url,
  }
}

/**
 * Documents for a booking, through the CURRENT USER's session (RLS decides):
 * the owner sees all, a couple sees only visible documents of their own booking.
 * Signed URLs are short-lived; the bucket is private.
 */
export async function listBookingDocuments(bookingId: string): Promise<BookingDocument[]> {
  if (dataSource() === 'mock') return mockStore().documents.filter(d => d.bookingId === bookingId)
  const sb = createServerSupabase()!
  const { data } = await sb.from('booking_documents').select('*').eq('booking_id', bookingId).order('created_at', { ascending: false })
  const rows = (data ?? []) as DocRow[]
  return Promise.all(rows.map(async r => {
    const { data: signed } = await sb.storage.from(BUCKET).createSignedUrl(r.storage_path, 60 * 10)
    return mapDoc(r, signed?.signedUrl)
  }))
}

/** Owner upload. In demo mode this is a stub that records the name only. */
export async function uploadBookingDocument(bookingId: string, form: FormData): Promise<{ ok: boolean; message: string }> {
  const file = form.get('file')
  const visible = form.get('visible') !== 'off'
  if (!(file instanceof File) || file.size === 0) return { ok: false, message: 'Please choose a file.' }
  if (!ALLOWED.includes(file.type)) return { ok: false, message: 'Allowed: PDF, JPG, PNG, TXT or DOCX.' }
  if (file.size > MAX_BYTES) return { ok: false, message: 'Files must be 25 MB or smaller.' }

  if (dataSource() === 'mock') {
    mockStore().documents.push({
      id: newId('doc'), bookingId, name: file.name, mimeType: file.type, sizeBytes: file.size,
      visibleToCouple: visible, createdAt: new Date().toISOString(),
    })
    return { ok: true, message: 'Demo mode: document recorded by name only (nothing stored).' }
  }
  const sb = createServerSupabase()!
  const { data: { user } } = await sb.auth.getUser()
  const ext = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5)
  const path = bookingId + '/' + crypto.randomUUID() + '.' + ext
  const { error: upErr } = await sb.storage.from(BUCKET).upload(path, file, { contentType: file.type, upsert: false })
  if (upErr) return { ok: false, message: 'Upload failed: ' + upErr.message }
  const { error } = await sb.from('booking_documents').insert({
    booking_id: bookingId, name: file.name.slice(0, 200), storage_path: path, mime_type: file.type,
    size_bytes: file.size, visible_to_couple: visible, uploaded_by: user?.id ?? null,
  })
  if (error) {
    await sb.storage.from(BUCKET).remove([path])
    return { ok: false, message: 'Upload failed: ' + error.message }
  }
  return { ok: true, message: 'Document uploaded' + (visible ? ' and visible to the couple.' : ' (hidden from the couple).') }
}

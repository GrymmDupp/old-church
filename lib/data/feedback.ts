import 'server-only'
import { createServerSupabase } from '@/lib/supabase/server'
import { dataSource } from './source'
import { mockStore, newId, type MockFeedback } from '@/lib/mock/store'
import { getViewer } from './community'
import { checkOfficeAccess } from './admin'
import { getSession } from '@/lib/auth/session'

// COMMUNITY side only: member issue / feedback reports (table public.community_feedback,
// migration 20261219120000). Never reads or writes wedding tables.
// Reporters: community members and vendor-only accounts (couples are refused here and by RLS).
// Review: the owner only. Demo mode keeps reports in the per-process mock store.

export const FEEDBACK_CATEGORIES = ['bug', 'typo', 'missing_entry', 'feedback'] as const
export type FeedbackCategory = (typeof FEEDBACK_CATEGORIES)[number]
export const FEEDBACK_STATUSES = ['open', 'reviewed', 'resolved'] as const
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number]

export const CATEGORY_LABEL: Record<FeedbackCategory, string> = {
  bug: 'Bug',
  typo: 'Typo / correction',
  missing_entry: 'Missing Compendium entry',
  feedback: 'General feedback',
}

export type FeedbackItem = {
  id: string
  userId: string | null
  userEmail: string | null
  userName: string | null
  pageUrl: string
  category: FeedbackCategory
  message: string
  status: FeedbackStatus
  adminNotes: string | null
  createdAt: string
  resolvedAt: string | null
}

export const isCategory = (v: unknown): v is FeedbackCategory => typeof v === 'string' && (FEEDBACK_CATEGORIES as readonly string[]).includes(v)
export const isStatus = (v: unknown): v is FeedbackStatus => typeof v === 'string' && (FEEDBACK_STATUSES as readonly string[]).includes(v)

/** Keep only an in-app path (+ query), max 500 chars. Anything else falls back to /community. */
export function cleanPageUrl(v: unknown): string {
  if (typeof v !== 'string') return '/community'
  let s = v.trim()
  if (/^https?:\/\//i.test(s)) {
    try { const u = new URL(s); s = u.pathname + u.search } catch { return '/community' }
  }
  if (!s.startsWith('/') || s.startsWith('//')) return '/community'
  const path = s.split(/[?#]/)[0]
  if (!(path === '/community' || path.startsWith('/community/'))) return '/community'
  s = s.replace(/[\x00-\x1f\x7f]/g, '')
  return s.slice(0, 500) || '/community'
}

export type SubmitResult = { ok: true; id: string; demo: boolean } | { ok: false; status: number; message: string }

export async function submitFeedback(input: { pageUrl: unknown; category: unknown; message: unknown }): Promise<SubmitResult> {
  if (!isCategory(input.category)) return { ok: false, status: 400, message: 'Please choose what kind of report this is.' }
  const message = typeof input.message === 'string' ? input.message.trim() : ''
  if (message.length < 3) return { ok: false, status: 400, message: 'Please write a few words about the issue.' }
  if (message.length > 4000) return { ok: false, status: 400, message: 'Feedback is limited to 4000 characters.' }
  const pageUrl = cleanPageUrl(input.pageUrl)

  const v = await getViewer()
  if (v.kind === 'signed_out') return { ok: false, status: 401, message: 'Please sign in again to send feedback.' }
  if (v.kind === 'demo') {
    const item: MockFeedback = {
      id: newId('fb'), userId: 'mock-community-user', userEmail: 'demo@example.com', userName: 'Demo member',
      pageUrl, category: input.category, message, status: 'open', adminNotes: null,
      createdAt: new Date().toISOString(), resolvedAt: null,
    }
    mockStore().feedback.push(item)
    return { ok: true, id: item.id, demo: true }
  }
  if (v.role === 'couple') return { ok: false, status: 403, message: 'This form is for community members.' }

  // RLS insert policy + before-insert trigger stamp user, name, email and status.
  const { data, error } = await createServerSupabase()!
    .from('community_feedback')
    .insert({ page_url: pageUrl, category: input.category, message })
    .select('id')
    .single()
  if (error) {
    const friendly = /few words|4000 characters|several reports/.test(error.message) ? error.message : 'Sorry, your report could not be saved. Please try again.'
    return { ok: false, status: /several reports/.test(error.message) ? 429 : 400, message: friendly }
  }
  return { ok: true, id: (data as { id: string }).id, demo: false }
}

type Row = {
  id: string; user_id: string | null; user_email: string | null; user_name: string | null; page_url: string
  category: FeedbackCategory; message: string; status: FeedbackStatus; admin_notes: string | null
  created_at: string; resolved_at: string | null
}
const fromRow = (r: Row): FeedbackItem => ({
  id: r.id, userId: r.user_id, userEmail: r.user_email, userName: r.user_name, pageUrl: r.page_url,
  category: r.category, message: r.message, status: r.status, adminNotes: r.admin_notes,
  createdAt: r.created_at, resolvedAt: r.resolved_at,
})

/** Owner inbox, newest first. Returns null when the caller is not the owner. */
export async function adminListFeedback(): Promise<{ items: FeedbackItem[]; demo: boolean } | null> {
  const admin = await checkOfficeAccess()
  if (!admin.ok) return null
  if (dataSource() === 'mock') {
    const items = mockStore().feedback.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    return { items, demo: true }
  }
  const { data } = await createServerSupabase()!
    .from('community_feedback')
    .select('id, user_id, user_email, user_name, page_url, category, message, status, admin_notes, created_at, resolved_at')
    .order('created_at', { ascending: false })
    .limit(500)
  return { items: ((data ?? []) as Row[]).map(fromRow), demo: false }
}

export async function adminOpenFeedbackCount(): Promise<number> {
  const admin = await checkOfficeAccess()
  if (!admin.ok) return 0
  if (dataSource() === 'mock') return mockStore().feedback.filter(f => f.status === 'open').length
  const { count } = await createServerSupabase()!
    .from('community_feedback').select('id', { count: 'exact', head: true }).eq('status', 'open')
  return count ?? 0
}

export type UpdateResult = { ok: true; item: FeedbackItem } | { ok: false; status: number; message: string }

/** Owner review: change status and/or admin note. Strictly admin-checked; RLS enforces it again. */
export async function adminUpdateFeedback(id: string, patch: { status?: unknown; adminNotes?: unknown }): Promise<UpdateResult> {
  const admin = await checkOfficeAccess()
  if (!admin.ok) return { ok: false, status: admin.reason === 'signed_out' ? 401 : 403, message: 'Owner access required.' }
  if (!/^[0-9a-z-]{1,64}$/i.test(id)) return { ok: false, status: 400, message: 'We couldn’t process that request. Please refresh the page and try again.' }
  const update: { status?: FeedbackStatus; admin_notes?: string | null } = {}
  if (patch.status !== undefined) {
    if (!isStatus(patch.status)) return { ok: false, status: 400, message: 'Status must be open, reviewed or resolved.' }
    update.status = patch.status
  }
  if (patch.adminNotes !== undefined) {
    if (patch.adminNotes !== null && typeof patch.adminNotes !== 'string') return { ok: false, status: 400, message: 'Invalid note.' }
    const n = typeof patch.adminNotes === 'string' ? patch.adminNotes.trim().slice(0, 4000) : ''
    update.admin_notes = n || null
  }
  if (!Object.keys(update).length) return { ok: false, status: 400, message: 'Nothing to update.' }

  if (dataSource() === 'mock') {
    const item = mockStore().feedback.find(f => f.id === id)
    if (!item) return { ok: false, status: 404, message: 'We couldn’t find that report. Please go back and try again.' }
    if (update.status !== undefined) {
      if (update.status === 'resolved') { if (item.status !== 'resolved') item.resolvedAt = new Date().toISOString() }
      else item.resolvedAt = null
      item.status = update.status
    }
    if (update.admin_notes !== undefined) item.adminNotes = update.admin_notes
    return { ok: true, item }
  }
  const sb = createServerSupabase()!
  const s = await getSession()
  if (!s) return { ok: false, status: 401, message: 'Owner access required.' }
  const { data, error } = await sb.from('community_feedback').update(update).eq('id', id)
    .select('id, user_id, user_email, user_name, page_url, category, message, status, admin_notes, created_at, resolved_at')
    .maybeSingle()
  if (error) return { ok: false, status: 400, message: 'We couldn’t save the change. Please try again.' }
  if (!data) return { ok: false, status: 404, message: 'We couldn’t find that report. Please go back and try again.' }
  return { ok: true, item: fromRow(data as Row) }
}

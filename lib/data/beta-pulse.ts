import 'server-only'
import { createServerSupabase } from '@/lib/supabase/server'
import { dataSource } from './source'
import { checkOfficeAccess } from './admin'
import { adminListFeedback, CATEGORY_LABEL, type FeedbackCategory, type FeedbackStatus } from './feedback'

// Beta Pulse (owner only): privacy-safe product-level signals from
// public.community_usage_events (migration 20261227170000) plus tester feedback.
// Handles the pre-migration state (table missing) without breaking /admin.

export type Counted = { key: string; count: number }
export type BetaFeedbackItem = { id: string; category: string; message: string; status: FeedbackStatus; createdAt: string }
export type BetaErrorItem = { route: string; label: string | null; createdAt: string }

export type BetaPulse = {
  demo: boolean
  trackingReady: boolean
  feedback: { total7d: number; open: number; latest: BetaFeedbackItem[] }
  topPages: Counted[]
  emptySearches: Counted[]
  errors: BetaErrorItem[]
  errorCount7d: number
}

type EventRow = { event_type: string; route: string; label: string | null; created_at: string }

function tally(rows: EventRow[], pick: (r: EventRow) => string | null, limit: number): Counted[] {
  const m = new Map<string, number>()
  for (const r of rows) {
    const k = pick(r)
    if (!k) continue
    m.set(k, (m.get(k) ?? 0) + 1)
  }
  return Array.from(m.entries()).map(([key, count]) => ({ key, count }))
    .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key))
    .slice(0, limit)
}

export async function loadBetaPulse(): Promise<BetaPulse | null> {
  const admin = await checkOfficeAccess()
  if (!admin.ok) return null
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()

  const fb = await adminListFeedback().catch(() => null)
  const items = fb?.items ?? []
  const feedback = {
    total7d: items.filter(i => i.createdAt >= since).length,
    open: items.filter(i => i.status === 'open').length,
    latest: items.slice(0, 4).map(i => ({
      id: i.id,
      category: CATEGORY_LABEL[i.category as FeedbackCategory] ?? i.category,
      message: i.message.length > 140 ? i.message.slice(0, 140) + '…' : i.message,
      status: i.status,
      createdAt: i.createdAt,
    })),
  }

  const empty: BetaPulse = { demo: dataSource() === 'mock', trackingReady: false, feedback, topPages: [], emptySearches: [], errors: [], errorCount7d: 0 }
  if (dataSource() === 'mock') return empty

  try {
    const { data, error } = await createServerSupabase()!
      .from('community_usage_events')
      .select('event_type, route, label, created_at')
      .gte('created_at', since)
      .order('created_at', { ascending: false })
      .limit(5000)
    if (error) return empty
    const rows = (data ?? []) as EventRow[]
    const errors = rows.filter(r => r.event_type === 'ui_error')
    return {
      demo: false,
      trackingReady: true,
      feedback,
      topPages: tally(rows.filter(r => r.event_type === 'page_view'), r => r.route, 8),
      emptySearches: tally(rows.filter(r => r.event_type === 'search_empty'), r => r.label, 8),
      errors: errors.slice(0, 6).map(r => ({ route: r.route, label: r.label, createdAt: r.created_at })),
      errorCount7d: errors.length,
    }
  } catch {
    return empty
  }
}

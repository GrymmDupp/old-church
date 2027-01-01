import 'server-only'
import type { MilestoneKind } from '@/lib/types/booking'

// Google Calendar adapter for booking milestones. Stub only: logs, creates nothing.

export const MILESTONE_LABELS: Record<MilestoneKind, string> = {
  tour: 'Tour',
  deposit_due: 'Deposit due',
  final_payment: 'Final payment due',
  rehearsal: 'Rehearsal',
  wedding_day: 'Wedding day',
}

export type MilestoneEvent = {
  bookingId: string
  coupleNames: string
  kind: MilestoneKind
  startsAt: string // ISO
  endsAt?: string
  notes?: string
}

export type CalendarResult = { created: boolean; provider: 'google' | 'stub'; eventId?: string; message: string }

export interface CalendarAdapter {
  createMilestone(ev: MilestoneEvent): Promise<CalendarResult>
  updateMilestone(eventId: string, ev: MilestoneEvent): Promise<CalendarResult>
  deleteMilestone(eventId: string): Promise<CalendarResult>
}

export class StubCalendarAdapter implements CalendarAdapter {
  async createMilestone(ev: MilestoneEvent): Promise<CalendarResult> {
    console.log('[calendar stub] would create', MILESTONE_LABELS[ev.kind], 'for', ev.coupleNames, 'at', ev.startsAt)
    return { created: false, provider: 'stub', message: 'Calendar not connected: milestone logged only.' }
  }
  async updateMilestone(eventId: string): Promise<CalendarResult> {
    console.log('[calendar stub] would update', eventId)
    return { created: false, provider: 'stub', message: 'Calendar not connected: update logged only.' }
  }
  async deleteMilestone(eventId: string): Promise<CalendarResult> {
    console.log('[calendar stub] would delete', eventId)
    return { created: false, provider: 'stub', message: 'Calendar not connected: delete logged only.' }
  }
}

export function getCalendarAdapter(): CalendarAdapter {
  // TODO(google-oauth): when Google OAuth credentials are configured, return a GoogleCalendarAdapter
  // using the Calendar API (events.insert / update / delete on GOOGLE_CALENDAR_ID), scope
  // calendar.events, and store the returned event id in public.calendar_milestones.google_event_id.
  return new StubCalendarAdapter()
}

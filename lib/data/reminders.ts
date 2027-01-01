import 'server-only'
import { randomUUID } from 'node:crypto'
import { dataSource } from './source'
import { createServerSupabase } from '@/lib/supabase/server'
import { getViewer, canUseCodex } from './community'
import {
  DEFAULT_REMINDER_PREFS,
  type MemberReminderPrefs,
  type PushSubscriptionSummary,
  type Hemisphere,
} from '@/lib/community/reminders'
import { savePrivacySettings } from './pagan-features'

interface DemoRemindersState {
  prefs: MemberReminderPrefs
  subs: PushSubscriptionSummary[]
}

const g = globalThis as unknown as { __pdRemindersStage3B?: DemoRemindersState }

function demoReminders(): DemoRemindersState {
  if (!g.__pdRemindersStage3B) {
    g.__pdRemindersStage3B = {
      prefs: { ...DEFAULT_REMINDER_PREFS },
      subs: [],
    }
  }
  return g.__pdRemindersStage3B
}

export async function getReminderPrefs(): Promise<MemberReminderPrefs> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ...DEFAULT_REMINDER_PREFS }
  if (dataSource() === 'mock') return { ...demoReminders().prefs }

  const sb = await createServerSupabase()
  if (!sb) return { ...DEFAULT_REMINDER_PREFS }
  const { data } = await sb
    .from('member_reminder_prefs')
    .select('enabled, full_moon, full_moon_eve, new_moon, sabbats, sabbats_lead_days, wheel_of_week, hemisphere, delivery_hour, timezone, quiet_weekdays')
    .maybeSingle()

  if (!data) return { ...DEFAULT_REMINDER_PREFS }
  return {
    enabled: !!data.enabled,
    fullMoon: !!data.full_moon,
    fullMoonEve: !!data.full_moon_eve,
    newMoon: !!data.new_moon,
    sabbats: !!data.sabbats,
    sabbatsLeadDays: ([0, 1, 3].includes(Number(data.sabbats_lead_days)) ? Number(data.sabbats_lead_days) : 0) as 0 | 1 | 3,
    wheelOfWeek: !!data.wheel_of_week,
    hemisphere: (data.hemisphere === 'south' ? 'south' : 'north') as Hemisphere,
    deliveryHour: Math.min(20, Math.max(8, Number(data.delivery_hour ?? 9))),
    timezone: data.timezone || 'America/Detroit',
    quietWeekdays: Array.isArray(data.quiet_weekdays)
      ? data.quiet_weekdays.map(Number).filter(n => Number.isInteger(n) && n >= 0 && n <= 6)
      : [],
  }
}

export async function saveReminderPrefs(
  input: Partial<MemberReminderPrefs> & { discreetNotifications?: boolean }
): Promise<{ ok: true; prefs: MemberReminderPrefs } | { ok: false; message: string }> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ok: false, message: 'Sign in as a community member to save reminder preferences.' }

  const cur = await getReminderPrefs()
  const next: MemberReminderPrefs = {
    enabled: input.enabled !== undefined ? Boolean(input.enabled) : cur.enabled,
    fullMoon: input.fullMoon !== undefined ? Boolean(input.fullMoon) : cur.fullMoon,
    fullMoonEve: input.fullMoonEve !== undefined ? Boolean(input.fullMoonEve) : cur.fullMoonEve,
    newMoon: input.newMoon !== undefined ? Boolean(input.newMoon) : cur.newMoon,
    sabbats: input.sabbats !== undefined ? Boolean(input.sabbats) : cur.sabbats,
    sabbatsLeadDays: ([0, 1, 3].includes(Number(input.sabbatsLeadDays))
      ? Number(input.sabbatsLeadDays)
      : cur.sabbatsLeadDays) as 0 | 1 | 3,
    wheelOfWeek: input.wheelOfWeek !== undefined ? Boolean(input.wheelOfWeek) : cur.wheelOfWeek,
    hemisphere: input.hemisphere === 'south' ? 'south' : input.hemisphere === 'north' ? 'north' : cur.hemisphere,
    deliveryHour:
      input.deliveryHour !== undefined
        ? Math.min(20, Math.max(8, Math.round(Number(input.deliveryHour))))
        : cur.deliveryHour,
    timezone: (input.timezone?.trim() || cur.timezone || 'America/Detroit').slice(0, 64),
    quietWeekdays: Array.isArray(input.quietWeekdays)
      ? Array.from(new Set(input.quietWeekdays.map(Number).filter(n => Number.isInteger(n) && n >= 0 && n <= 6))).sort()
      : cur.quietWeekdays,
  }

  if (input.discreetNotifications !== undefined) {
    await savePrivacySettings({ discreetNotifications: Boolean(input.discreetNotifications) })
  }

  if (dataSource() === 'mock') {
    demoReminders().prefs = next
    return { ok: true, prefs: next }
  }

  const sb = await createServerSupabase()
  if (!sb) return { ok: false, message: 'We couldn’t reach our community records just now. Please try again in a moment.' }
  const { error } = await sb.from('member_reminder_prefs').upsert(
    {
      enabled: next.enabled,
      full_moon: next.fullMoon,
      full_moon_eve: next.fullMoonEve,
      new_moon: next.newMoon,
      sabbats: next.sabbats,
      sabbats_lead_days: next.sabbatsLeadDays,
      wheel_of_week: next.wheelOfWeek,
      hemisphere: next.hemisphere,
      delivery_hour: next.deliveryHour,
      timezone: next.timezone,
      quiet_weekdays: next.quietWeekdays,
    },
    { onConflict: 'user_id' }
  )
  if (error) return { ok: false, message: error.message }
  return { ok: true, prefs: next }
}

export async function listPushSubscriptions(): Promise<PushSubscriptionSummary[]> {
  const v = await getViewer()
  if (!canUseCodex(v)) return []
  if (dataSource() === 'mock') return [...demoReminders().subs]

  const sb = await createServerSupabase()
  if (!sb) return []
  const { data } = await sb
    .from('push_subscriptions')
    .select('id, endpoint, device_label, created_at, last_success_at')
    .order('created_at', { ascending: false })
    .limit(20)

  return (data ?? []).map(r => {
    let host = 'push-service'
    try {
      host = new URL(r.endpoint).host
    } catch {}
    return {
      id: r.id,
      deviceLabel: r.device_label ?? null,
      endpointHost: host,
      createdAt: r.created_at,
      lastSuccessAt: r.last_success_at ?? null,
    }
  })
}

export async function savePushSubscription(input: {
  endpoint: string
  p256dh: string
  authSecret: string
  deviceLabel?: string | null
}): Promise<{ ok: true; subscription: PushSubscriptionSummary } | { ok: false; status: number; message: string }> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ok: false, status: 401, message: 'Unauthorized' }

  const endpoint = input.endpoint.trim()
  const p256dh = input.p256dh.trim()
  const authSecret = input.authSecret.trim()
  if (!endpoint.startsWith('https://') || endpoint.length > 2000) {
    return { ok: false, status: 400, message: 'Push endpoint must be a valid HTTPS URL.' }
  }
  if (p256dh.length < 16 || p256dh.length > 255 || authSecret.length < 8 || authSecret.length > 255) {
    return { ok: false, status: 400, message: 'Invalid Web Push subscription keys.' }
  }
  const deviceLabel = input.deviceLabel?.trim() ? input.deviceLabel.trim().slice(0, 60) : 'This browser'

  let host = 'push-service'
  try {
    host = new URL(endpoint).host
  } catch {}

  if (dataSource() === 'mock') {
    const sub: PushSubscriptionSummary = {
      id: randomUUID(),
      deviceLabel,
      endpointHost: host,
      createdAt: new Date().toISOString(),
      lastSuccessAt: null,
    }
    demoReminders().subs.unshift(sub)
    return { ok: true, subscription: sub }
  }

  const sb = await createServerSupabase()
  if (!sb) return { ok: false, status: 500, message: 'We couldn’t reach our community records just now. Please try again in a moment.' }
  const { data, error } = await sb
    .from('push_subscriptions')
    .upsert(
      {
        endpoint,
        p256dh,
        auth_secret: authSecret,
        device_label: deviceLabel,
        failure_count: 0,
      },
      { onConflict: 'endpoint' }
    )
    .select('id, device_label, created_at, last_success_at')
    .single()

  if (error || !data) return { ok: false, status: 400, message: error?.message || 'Could not save subscription.' }
  return {
    ok: true,
    subscription: {
      id: data.id,
      deviceLabel: data.device_label ?? null,
      endpointHost: host,
      createdAt: data.created_at,
      lastSuccessAt: data.last_success_at ?? null,
    },
  }
}

export async function deletePushSubscription(id: string): Promise<{ ok: true } | { ok: false; message: string }> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ok: false, message: 'Unauthorized' }

  if (dataSource() === 'mock') {
    demoReminders().subs = demoReminders().subs.filter(s => s.id !== id)
    return { ok: true }
  }

  const sb = await createServerSupabase()
  if (!sb) return { ok: false, message: 'We couldn’t reach our community records just now. Please try again in a moment.' }
  const { error } = await sb.from('push_subscriptions').delete().eq('id', id)
  if (error) return { ok: false, message: error.message }
  return { ok: true }
}

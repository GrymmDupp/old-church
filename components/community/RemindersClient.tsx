'use client'
import { useMemo, useState } from 'react'
import {
  computeUpcomingReminders,
  WEEKDAY_LABELS,
  type MemberReminderPrefs,
  type PushSubscriptionSummary,
  type Hemisphere,
} from '@/lib/community/reminders'
import { COMMON_TIMEZONES } from '@/lib/community/bos'

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(base64)
  const out = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}

export default function RemindersClient({
  initialPrefs,
  initialDiscreet,
  initialSubscriptions,
  vapidPublicKey,
}: {
  initialPrefs: MemberReminderPrefs
  initialDiscreet: boolean
  initialSubscriptions: PushSubscriptionSummary[]
  vapidPublicKey: string | null
}) {
  const [prefs, setPrefs] = useState<MemberReminderPrefs>(initialPrefs)
  const [discreet, setDiscreet] = useState<boolean>(initialDiscreet)
  const [subs, setSubs] = useState<PushSubscriptionSummary[]>(initialSubscriptions)
  const [saving, setSaving] = useState(false)
  const [subBusy, setSubBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  const upcoming = useMemo(() => computeUpcomingReminders(prefs), [prefs])

  function toggleQuietDay(day: number) {
    setPrefs(p => ({
      ...p,
      quietWeekdays: p.quietWeekdays.includes(day)
        ? p.quietWeekdays.filter(d => d !== day)
        : [...p.quietWeekdays, day].sort(),
    }))
  }

  async function savePrefs(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setMsg('')
    setErr('')
    try {
      const res = await fetch('/api/community/reminders/prefs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...prefs, discreetNotifications: discreet }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.ok) {
        setErr(data.message || 'Could not save reminder preferences.')
        return
      }
      setPrefs(data.prefs)
      setMsg('Reminder preferences saved privately.')
    } catch {
      setErr('The connection was interrupted while saving. Please check your internet connection and try again.')
    } finally {
      setSaving(false)
    }
  }

  async function subscribeBrowser() {
    setSubBusy(true)
    setMsg('')
    setErr('')
    try {
      if (!vapidPublicKey) {
        setErr('Device notifications aren’t available yet, but your reminder schedule is saved here in the app.')
        return
      }
      if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator)) {
        setErr('This browser can’t send notifications right now. If you’re using an iPhone or iPad, add this app to your Home Screen and try again.')
        return
      }
      const perm = await Notification.requestPermission()
      if (perm !== 'granted') {
        setErr('Notifications are turned off for this device. You can still check your reminder schedule on this page.')
        return
      }
      const reg = await navigator.serviceWorker.ready
      const pushSub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey) as BufferSource,
      })
      const json = pushSub.toJSON()
      const res = await fetch('/api/community/reminders/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          endpoint: json.endpoint,
          p256dh: json.keys?.p256dh,
          authSecret: json.keys?.auth,
          deviceLabel: navigator.userAgent.includes('Mobile') ? 'Mobile browser' : 'Desktop browser',
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.ok) {
        setErr(data.message || 'Could not register push subscription.')
        return
      }
      setSubs(prev => [data.subscription, ...prev.filter(s => s.id !== data.subscription.id)])
      setMsg('This device is now subscribed for gentle reminders.')
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'We couldn’t turn on notifications in this browser. Please try again.')
    } finally {
      setSubBusy(false)
    }
  }

  async function removeSubscription(id: string) {
    setSubBusy(true)
    try {
      const res = await fetch('/api/community/reminders/subscribe?id=' + encodeURIComponent(id), { method: 'DELETE' })
      if (res.ok) {
        setSubs(prev => prev.filter(s => s.id !== id))
        setMsg('Device unsubscribed.')
      }
    } finally {
      setSubBusy(false)
    }
  }

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <form onSubmit={savePrefs} style={{ display: 'grid', gap: 16 }}>
        <section style={{ padding: 16, borderRadius: 10, border: '1px solid var(--line)', background: 'var(--surface)' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 16, fontWeight: 600, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={prefs.enabled}
              onChange={e => setPrefs(p => ({ ...p, enabled: e.target.checked }))}
            />
            Send me gentle reminders (never more than one a day, and never advertising)
          </label>
          <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--muted)' }}>
            Stored strictly under your private community account. Neither admins nor other members can read your reminder schedule.
          </p>
        </section>

        <section style={{ padding: 16, borderRadius: 10, border: '1px solid var(--line)', background: 'var(--surface)', display: 'grid', gap: 10 }}>
          <strong style={{ fontSize: 15 }}>Which reminders would you like?</strong>
          <label style={{ fontSize: 14 }}>
            <input type="checkbox" checked={prefs.fullMoon} onChange={e => setPrefs(p => ({ ...p, fullMoon: e.target.checked }))} /> Full Moon (day of)
          </label>
          <label style={{ fontSize: 14 }}>
            <input type="checkbox" checked={prefs.fullMoonEve} onChange={e => setPrefs(p => ({ ...p, fullMoonEve: e.target.checked }))} /> Full Moon Eve (day before)
          </label>
          <label style={{ fontSize: 14 }}>
            <input type="checkbox" checked={prefs.newMoon} onChange={e => setPrefs(p => ({ ...p, newMoon: e.target.checked }))} /> New Moon
          </label>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
            <label style={{ fontSize: 14 }}>
              <input type="checkbox" checked={prefs.sabbats} onChange={e => setPrefs(p => ({ ...p, sabbats: e.target.checked }))} /> The 8 Sabbats
            </label>
            <label style={{ fontSize: 13, color: 'var(--muted)' }}>
              Timing:{' '}
              <select
                value={prefs.sabbatsLeadDays}
                onChange={e => setPrefs(p => ({ ...p, sabbatsLeadDays: Number(e.target.value) as 0 | 1 | 3 }))}
                style={{ padding: '4px 8px', borderRadius: 6, border: '1px solid var(--line)', background: 'var(--raised)', color: 'var(--fg)' }}
              >
                <option value={0}>Day of Sabbat</option>
                <option value={1}>1 day before</option>
                <option value={3}>3 days before</option>
              </select>
            </label>
          </div>
          <label style={{ fontSize: 14 }}>
            <input type="checkbox" checked={prefs.wheelOfWeek} onChange={e => setPrefs(p => ({ ...p, wheelOfWeek: e.target.checked }))} /> Wheel of the Week (morning guild focus)
          </label>
        </section>

        <section style={{ padding: 16, borderRadius: 10, border: '1px solid var(--line)', background: 'var(--surface)', display: 'grid', gap: 12 }}>
          <strong style={{ fontSize: 15 }}>Hemisphere, Delivery Time &amp; Quiet Days</strong>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
            <label style={{ fontSize: 14 }}>
              Hemisphere (adjusts Sabbat dates)
              <select
                value={prefs.hemisphere}
                onChange={e => setPrefs(p => ({ ...p, hemisphere: e.target.value as Hemisphere }))}
                style={{ width: '100%', padding: 8, marginTop: 4, borderRadius: 6, border: '1px solid var(--line)', background: 'var(--raised)', color: 'var(--fg)' }}
              >
                <option value="north">Northern Hemisphere (Yule in Dec, Litha in Jun)</option>
                <option value="south">Southern Hemisphere (Yule in Jun, Litha in Dec)</option>
              </select>
            </label>

            <label style={{ fontSize: 14 }}>
              Delivery hour (local)
              <select
                value={prefs.deliveryHour}
                onChange={e => setPrefs(p => ({ ...p, deliveryHour: Number(e.target.value) }))}
                style={{ width: '100%', padding: 8, marginTop: 4, borderRadius: 6, border: '1px solid var(--line)', background: 'var(--raised)', color: 'var(--fg)' }}
              >
                {Array.from({ length: 13 }, (_, i) => i + 8).map(h => (
                  <option key={h} value={h}>
                    {h === 12 ? '12:00 PM' : h > 12 ? `${h - 12}:00 PM` : `${h}:00 AM`}
                  </option>
                ))}
              </select>
            </label>

            <label style={{ fontSize: 14 }}>
              Local timezone
              <select
                value={prefs.timezone}
                onChange={e => setPrefs(p => ({ ...p, timezone: e.target.value }))}
                style={{ width: '100%', padding: 8, marginTop: 4, borderRadius: 6, border: '1px solid var(--line)', background: 'var(--raised)', color: 'var(--fg)' }}
              >
                {COMMON_TIMEZONES.map(tz => (
                  <option key={tz} value={tz}>{tz}</option>
                ))}
              </select>
            </label>
          </div>

          <div>
            <div style={{ fontSize: 13, marginBottom: 6 }}>Quiet days (never send reminders on these weekdays):</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {WEEKDAY_LABELS.map((lbl, idx) => {
                const active = prefs.quietWeekdays.includes(idx)
                return (
                  <button
                    key={lbl}
                    type="button"
                    onClick={() => toggleQuietDay(idx)}
                    style={{
                      padding: '5px 10px',
                      borderRadius: 999,
                      border: '1px solid ' + (active ? 'var(--accent)' : 'var(--line)'),
                      background: active ? 'var(--raised)' : 'transparent',
                      color: active ? 'var(--accent)' : 'var(--fg)',
                      fontSize: 13,
                      cursor: 'pointer',
                    }}
                  >
                    {lbl}
                  </button>
                )
              })}
            </div>
          </div>
        </section>

        <section style={{ padding: 16, borderRadius: 10, border: '1px solid var(--line)', background: 'var(--surface)', display: 'grid', gap: 8 }}>
          <strong style={{ fontSize: 15 }}>Broom-Closet Discreet Wording</strong>
          <label style={{ fontSize: 14 }}>
            <input type="checkbox" checked={discreet} onChange={e => setDiscreet(e.target.checked)} /> Use discreet notification wording (no pagan or witchcraft terms on your lock screen)
          </label>
          <div style={{ padding: 10, borderRadius: 8, background: 'var(--raised)', fontSize: 13 }}>
            <span style={{ color: 'var(--muted)' }}>Preview: </span>
            <strong>{discreet ? 'Monthly calendar note' : 'Full Moon tonight'}</strong> —{' '}
            {discreet
              ? 'Your scheduled monthly note is ready to open.'
              : 'Check Today’s Sky & Wheel for tonight’s moon notes and correspondences.'}
          </div>
        </section>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
          <button
            type="submit"
            disabled={saving}
            style={{ padding: '9px 18px', borderRadius: 6, border: 'none', background: 'var(--btn-bg)', color: 'var(--btn-fg)', cursor: 'pointer', fontWeight: 600 }}
          >
            {saving ? 'Saving…' : 'Save Reminder Preferences'}
          </button>
          {msg && <span style={{ fontSize: 14, color: 'var(--accent)' }}>{msg}</span>}
          {err && <span style={{ fontSize: 14, color: 'var(--danger)' }}>{err}</span>}
        </div>
      </form>

      <section style={{ padding: 16, borderRadius: 10, border: '1px solid var(--line)', background: 'var(--surface)', display: 'grid', gap: 10 }}>
        <strong style={{ fontSize: 15 }}>Browser Push Devices</strong>
        {!vapidPublicKey ? (
          <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)' }}>
            Your reminder preferences are saved privately, and you can see your upcoming reminders here. When device notifications become available, you’ll be able to turn them on from this page.
          </p>
        ) : (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
            <button
              type="button"
              onClick={subscribeBrowser}
              disabled={subBusy || !prefs.enabled}
              style={{ padding: '7px 14px', borderRadius: 6, border: '1px solid var(--accent)', background: 'var(--raised)', color: 'var(--accent)', cursor: 'pointer', fontWeight: 600 }}
            >
              {subBusy ? 'Working…' : 'Enable push on this device'}
            </button>
            {!prefs.enabled && <span style={{ fontSize: 12, color: 'var(--muted)' }}>Please turn on reminders before choosing these options.</span>}
          </div>
        )}

        {subs.length > 0 && (
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13 }}>
            {subs.map(s => (
              <li key={s.id} style={{ marginBottom: 4 }}>
                {s.deviceLabel || 'Subscribed browser'} ({s.endpointHost}) · added {s.createdAt.slice(0, 10)}{' '}
                <button
                  type="button"
                  onClick={() => removeSubscription(s.id)}
                  style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', fontSize: 12 }}
                >
                  unsubscribe
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section style={{ padding: 16, borderRadius: 10, border: '1px solid var(--line)', background: 'var(--surface)' }}>
        <strong style={{ fontSize: 15, display: 'block', marginBottom: 8 }}>
          Upcoming Reminder Schedule ({prefs.hemisphere === 'south' ? 'Southern' : 'Northern'} Hemisphere)
        </strong>
        {upcoming.length === 0 ? (
          <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)' }}>
            Select one or more reminder types above (Full Moon, New Moon, Sabbats, or Wheel of the Week) to preview your upcoming dates.
          </p>
        ) : (
          <div style={{ display: 'grid', gap: 8 }}>
            {upcoming.slice(0, 14).map((u, idx) => (
              <div
                key={u.dateIso + '-' + u.kind + '-' + idx}
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  gap: 8,
                  padding: '8px 10px',
                  borderRadius: 6,
                  border: '1px solid var(--line)',
                  opacity: u.quietDaySkipped ? 0.55 : 1,
                  fontSize: 13,
                }}
              >
                <div>
                  <strong>{u.dateIso}</strong> · {discreet ? u.discreetTitle : u.standardTitle}
                  <div style={{ color: 'var(--muted)', fontSize: 12 }}>
                    {discreet ? u.discreetBody : u.standardBody}
                  </div>
                </div>
                {u.quietDaySkipped && (
                  <span style={{ fontSize: 11, color: 'var(--muted)', alignSelf: 'center' }}>Skipped (quiet day)</span>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

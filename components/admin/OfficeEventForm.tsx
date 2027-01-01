'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import type { GuildPostOption } from '@/lib/data/office-events'

const SERIES_OPTIONS = [
  ['soul-care', 'Soul Care Sunday'],
  ['bond-fyre', 'Bond Fyre'],
  ['wytch-craft', 'WytchCraft Night'],
  ['wheel-of-the-year', 'Wheel of the Year'],
  ['drum-sound', 'Drum & Sound'],
  ['classes', 'Classes & Workshops'],
  ['community', 'Community Gathering'],
] as const

const ART_CHOICES = [
  ['/events/type-soul-care.jpg', 'Soul Care'],
  ['/events/type-bond-fyre.jpg', 'Bond Fyre'],
  ['/events/type-wytch-craft.jpg', 'WytchCraft'],
  ['/events/type-wheel-of-the-year.jpg', 'Wheel'],
  ['/events/type-drum-circle.jpg', 'Drum & Sound'],
  ['/events/type-classes.jpg', 'Classes'],
  ['/events/type-imbolc.jpg', 'Imbolc'],
  ['/events/type-ostara.jpg', 'Ostara'],
  ['/events/type-litha.jpg', 'Litha'],
  ['/events/type-samhain.jpg', 'Samhain'],
  ['/events/type-yule.jpg', 'Yule'],
  ['/events/chapel-purple-doors.jpg', 'Purple Doors'],
] as const

const GUILD_SLUGS = [
  'guilds-alchemist-guild', 'guilds-ancestor-guild', 'guilds-animal-guild', 'guilds-artisan-guild',
  'guilds-astrology-guild', 'guilds-divination-guild', 'guilds-eco-guild', 'guilds-elder-guild',
  'guilds-forager-guild', 'guilds-healer-guild', 'guilds-herbalist-guild', 'guilds-lore-guild',
  'guilds-musician-guild', 'guilds-oracle-guild', 'guilds-warrior-guild', 'guilds-witchling-guild',
]

export interface EventFormValues {
  id?: string
  title: string
  series: string
  dateStr: string
  startTime: string
  endTime: string
  allDay: boolean
  location: string
  virtualUrl: string
  eventFormat: string
  hostName: string
  guildSlug: string
  guildPostId: string
  blurb: string
  body: string
  imageUrl: string
  capacity: string
  rsvpOpen: boolean
  waitlistEnabled: boolean
  status: 'draft' | 'published' | 'canceled'
  visibility: 'community' | 'office_only'
}

export default function OfficeEventForm({
  mode,
  initial,
  guildPosts,
  migrationPending,
}: {
  mode: 'create' | 'edit'
  initial: EventFormValues
  guildPosts: GuildPostOption[]
  migrationPending?: boolean
}) {
  const router = useRouter()
  const [form, setForm] = useState<EventFormValues>(initial)
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const set = <K extends keyof EventFormValues>(k: K, v: EventFormValues[K]) => setForm(prev => ({ ...prev, [k]: v }))

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setMsg(null)
    try {
      const url = mode === 'create' ? '/api/admin/events' : '/api/admin/events/' + encodeURIComponent(initial.id || '')
      const res = await fetch(url, {
        method: mode === 'create' ? 'POST' : 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: form.title,
          series: form.series,
          dateStr: form.dateStr,
          startTime: form.startTime,
          endTime: form.endTime,
          allDay: form.allDay,
          location: form.location,
          virtualUrl: form.virtualUrl || null,
          eventFormat: form.eventFormat || 'in_person',
          hostName: form.hostName || null,
          guildSlug: form.guildSlug || null,
          guildPostId: form.guildPostId || null,
          blurb: form.blurb,
          body: form.body,
          imageUrl: form.imageUrl || null,
          capacity: form.capacity === '' ? null : Number(form.capacity),
          rsvpOpen: form.rsvpOpen,
          waitlistEnabled: form.waitlistEnabled,
          status: form.status,
          visibility: form.visibility,
        }),
      })
      const data = await res.json()
      if (!res.ok || !data.ok) {
        setMsg({ ok: false, text: data.message || 'Could not save gathering.' })
      } else {
        setMsg({ ok: true, text: mode === 'create' ? 'Gathering created!' : 'Gathering updated!' })
        if (mode === 'create' && data.id) {
          router.push('/admin/events/' + data.id)
        } else {
          router.refresh()
        }
      }
    } catch {
      setMsg({ ok: false, text: 'Network error while saving.' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={onSubmit} style={{ display: 'grid', gap: 16 }}>
      {migrationPending ? (
        <div className="oe-banner">
          Saving requires migration <code>20261227140000_office_event_dashboard.sql</code> to be applied to Supabase.
        </div>
      ) : null}
      {msg ? <div className={'oe-banner ' + (msg.ok ? 'oe-banner-ok' : 'oe-banner-err')}>{msg.text}</div> : null}

      <div className="oe-grid-2">
        <label className="oe-field">
          <span>Gathering title *</span>
          <input value={form.title} onChange={e => set('title', e.target.value)} required placeholder="e.g. Bond Fyre: Pink Full Moon Communal Fire" />
        </label>
        <label className="oe-field">
          <span>Series</span>
          <select value={form.series} onChange={e => set('series', e.target.value)}>
            {SERIES_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
      </div>

      <div className="oe-grid-2">
        <label className="oe-field">
          <span>Date (America/Detroit) *</span>
          <input type="date" value={form.dateStr} onChange={e => set('dateStr', e.target.value)} required />
        </label>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <label className="oe-field">
            <span>Start time (ET)</span>
            <input type="time" value={form.startTime} onChange={e => set('startTime', e.target.value)} disabled={form.allDay} />
          </label>
          <label className="oe-field">
            <span>End time (ET)</span>
            <input type="time" value={form.endTime} onChange={e => set('endTime', e.target.value)} disabled={form.allDay} />
          </label>
        </div>
      </div>

      <div className="oe-grid-2">
        <label className="oe-field">
          <span>Format</span>
          <select value={form.eventFormat || 'in_person'} onChange={e => set('eventFormat', e.target.value)}>
            <option value="in_person">In Person</option>
            <option value="virtual">Virtual</option>
            <option value="both">Both (in person and virtual)</option>
          </select>
        </label>
      </div>

      <div className="oe-grid-2">
        <label className="oe-field">
          <span>Location</span>
          <input value={form.location} onChange={e => set('location', e.target.value)} />
        </label>
        <label className="oe-field">
          <span>Stream link (https only, optional)</span>
          <input type="url" value={form.virtualUrl} onChange={e => set('virtualUrl', e.target.value)} placeholder="https://..." />
        </label>
      </div>

      <div className="oe-grid-2">
        <label className="oe-field">
          <span>Host / facilitator</span>
          <input value={form.hostName} onChange={e => set('hostName', e.target.value)} placeholder="Gussy & Grymm" />
        </label>
        <label className="oe-field">
          <span>Capacity (blank = unlimited)</span>
          <input type="number" min={1} max={5000} value={form.capacity} onChange={e => set('capacity', e.target.value)} placeholder="e.g. 24" />
        </label>
      </div>

      <div className="oe-grid-2">
        <label className="oe-field">
          <span>Related guild (optional)</span>
          <select value={form.guildSlug} onChange={e => set('guildSlug', e.target.value)}>
            <option value="">None</option>
            {GUILD_SLUGS.map(s => <option key={s} value={s}>{s.replace(/^guilds-/, '').replace(/-/g, ' ')}</option>)}
          </select>
        </label>
        <label className="oe-field">
          <span>Link to Guild Post (optional)</span>
          <select value={form.guildPostId} onChange={e => set('guildPostId', e.target.value)}>
            <option value="">None</option>
            {guildPosts.map(gp => <option key={gp.id} value={gp.id}>{gp.postDate} — {gp.title}</option>)}
          </select>
        </label>
      </div>

      <div className="oe-grid-2">
        <label className="oe-field">
          <span>Status</span>
          <select value={form.status} onChange={e => set('status', e.target.value as EventFormValues['status'])}>
            <option value="published">Published (visible to community)</option>
            <option value="draft">Draft (Office only)</option>
            <option value="canceled">Canceled</option>
          </select>
        </label>
        <label className="oe-field">
          <span>Visibility</span>
          <select value={form.visibility} onChange={e => set('visibility', e.target.value as EventFormValues['visibility'])}>
            <option value="community">Community</option>
            <option value="office_only">Office only</option>
          </select>
        </label>
      </div>

      <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', fontSize: 14 }}>
        <label style={{ display: 'inline-flex', gap: 7, alignItems: 'center' }}>
          <input type="checkbox" checked={form.allDay} onChange={e => set('allDay', e.target.checked)} />
          All-day gathering
        </label>
        <label style={{ display: 'inline-flex', gap: 7, alignItems: 'center' }}>
          <input type="checkbox" checked={form.rsvpOpen} onChange={e => set('rsvpOpen', e.target.checked)} />
          RSVPs open
        </label>
        <label style={{ display: 'inline-flex', gap: 7, alignItems: 'center' }}>
          <input type="checkbox" checked={form.waitlistEnabled} onChange={e => set('waitlistEnabled', e.target.checked)} />
          Enable waitlist when full
        </label>
      </div>

      <div>
        <span style={{ display: 'block', fontSize: 13, color: '#cbbdd0', marginBottom: 8 }}>Gathering artwork (from The Old Church library)</span>
        <div className="oe-art-grid">
          {ART_CHOICES.map(([src, label]) => (
            <button
              key={src}
              type="button"
              className={'oe-art-opt' + (form.imageUrl === src ? ' is-on' : '')}
              onClick={() => set('imageUrl', src)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt={label} />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      <label className="oe-field">
        <span>Short blurb (shown on cards)</span>
        <textarea rows={2} value={form.blurb} onChange={e => set('blurb', e.target.value)} maxLength={2000} />
      </label>

      <label className="oe-field">
        <span>Full member-facing description</span>
        <textarea rows={5} value={form.body} onChange={e => set('body', e.target.value)} maxLength={20000} />
      </label>

      <div className="oe-actions">
        <button type="submit" disabled={saving || migrationPending} className="oe-btn oe-btn-primary">
          {saving ? 'Saving…' : mode === 'create' ? 'Create Gathering' : 'Save Gathering Changes'}
        </button>
      </div>
    </form>
  )
}

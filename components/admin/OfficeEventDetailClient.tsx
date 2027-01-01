'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import type { CommunityEventRecord } from '@/lib/community/events-db'
import type { ChecklistItem, GuildPostOption, OfficeAttendee, OfficeEventNotes, SupplyItem, VenueBusyDate } from '@/lib/data/office-events'
import OfficeEventForm, { type EventFormValues } from './OfficeEventForm'
import { displayArt, displayTitle } from '@/lib/community/gatherings'

function to24Time(label: string | null): string {
  if (!label) return ''
  const m = label.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i)
  if (!m) return ''
  let h = Number(m[1]) % 12
  if (/pm/i.test(m[3])) h += 12
  return String(h).padStart(2, '0') + ':' + m[2]
}

function fmtDate(dateStr: string): string {
  return new Date(dateStr + 'T12:00:00Z').toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC',
  })
}

export default function OfficeEventDetailClient({
  event,
  initialNotes,
  initialAttendees,
  venueBusyForDate,
  guildPosts,
  migrationPending,
}: {
  event: CommunityEventRecord
  initialNotes: OfficeEventNotes
  initialAttendees: OfficeAttendee[]
  venueBusyForDate: VenueBusyDate[]
  guildPosts: GuildPostOption[]
  migrationPending: boolean
}) {
  const router = useRouter()
  const [attendees, setAttendees] = useState<OfficeAttendee[]>(initialAttendees)
  const [filter, setFilter] = useState<'all' | 'going' | 'waitlist' | 'maybe' | 'checked_in'>('all')
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [rsvpOpen, setRsvpOpen] = useState(event.rsvpOpen)
  const [eventStatus, setEventStatus] = useState(event.status)
  const [showEdit, setShowEdit] = useState(false)

  // Internal office prep state
  const [officeNotes, setOfficeNotes] = useState(initialNotes.officeNotes)
  const [weatherPlan, setWeatherPlan] = useState(initialNotes.weatherPlan ?? '')
  const [checklist, setChecklist] = useState<ChecklistItem[]>(initialNotes.setupChecklist)
  const [supplies, setSupplies] = useState<SupplyItem[]>(initialNotes.suppliesNeeded)
  const [newTask, setNewTask] = useState('')
  const [newAssignee, setNewAssignee] = useState('')
  const [newSupply, setNewSupply] = useState('')
  const [newQty, setNewQty] = useState('1')
  const [savingNotes, setSavingNotes] = useState(false)

  const goingRows = attendees.filter(a => a.status === 'going')
  const goingHeadcount = goingRows.reduce((s, a) => s + 1 + a.guestCount, 0)
  const maybeCount = attendees.filter(a => a.status === 'interested' || a.status === 'maybe').length
  const waitlistCount = attendees.filter(a => a.status === 'waitlist').length
  const checkedInCount = attendees.filter(a => !!a.checkedInAt).length
  const checkedInHeadcount = attendees.filter(a => !!a.checkedInAt).reduce((s, a) => s + 1 + a.checkedInGuests, 0)

  const filteredAttendees = attendees.filter(a => {
    if (filter === 'all') return true
    if (filter === 'going') return a.status === 'going'
    if (filter === 'waitlist') return a.status === 'waitlist'
    if (filter === 'maybe') return a.status === 'interested' || a.status === 'maybe'
    return !!a.checkedInAt
  })

  async function toggleCheckIn(a: OfficeAttendee) {
    const next = !a.checkedInAt
    const res = await fetch('/api/admin/events/' + encodeURIComponent(event.id) + '/rsvps', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: a.userId, checkedIn: next, checkedInGuests: next ? a.guestCount : 0 }),
    })
    const data = await res.json()
    if (data.ok) {
      setAttendees(prev => prev.map(row => row.userId === a.userId ? {
        ...row,
        checkedInAt: next ? (data.checkedInAt || new Date().toISOString()) : null,
        checkedInGuests: next ? a.guestCount : 0,
      } : row))
      setStatusMsg({ ok: true, text: next ? `Checked in ${a.displayName} at the door.` : `Unchecked ${a.displayName}.` })
    } else {
      setStatusMsg({ ok: false, text: data.message || 'Check-in failed.' })
    }
  }

  async function promoteWaitlist(a: OfficeAttendee) {
    const res = await fetch('/api/admin/events/' + encodeURIComponent(event.id) + '/rsvps', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: a.userId, status: 'going' }),
    })
    const data = await res.json()
    if (data.ok) {
      setAttendees(prev => prev.map(row => row.userId === a.userId ? { ...row, status: 'going' } : row))
      setStatusMsg({ ok: true, text: `Promoted ${a.displayName} from waitlist to Going.` })
    } else {
      setStatusMsg({ ok: false, text: data.message || 'Could not promote attendee.' })
    }
  }

  async function toggleRsvpOpen() {
    const next = !rsvpOpen
    const res = await fetch('/api/admin/events/' + encodeURIComponent(event.id), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rsvpOpen: next }),
    })
    const data = await res.json()
    if (data.ok) { setRsvpOpen(next); setStatusMsg({ ok: true, text: next ? 'RSVPs reopened.' : 'RSVPs closed.' }) }
    else setStatusMsg({ ok: false, text: data.message || 'Could not update RSVP toggle.' })
  }

  async function toggleCanceled() {
    const next = eventStatus === 'canceled' ? 'published' : 'canceled'
    const res = await fetch('/api/admin/events/' + encodeURIComponent(event.id), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: next }),
    })
    const data = await res.json()
    if (data.ok) { setEventStatus(next); setStatusMsg({ ok: true, text: next === 'canceled' ? 'Gathering marked canceled.' : 'Gathering restored to published.' }) }
    else setStatusMsg({ ok: false, text: data.message || 'Could not update status.' })
  }

  async function duplicateNextMonth() {
    const d = new Date(event.date + 'T12:00:00Z')
    d.setUTCDate(d.getUTCDate() + 28)
    const nextDate = d.toISOString().slice(0, 10)
    const res = await fetch('/api/admin/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: event.title,
        series: event.series,
        dateStr: nextDate,
        startTime: to24Time(event.startLabel) || '17:30',
        endTime: to24Time(event.endLabel) || '19:30',
        allDay: event.allDay,
        location: event.place,
        hostName: event.hostName,
        blurb: event.summary,
        body: event.body,
        imageUrl: event.imageUrl,
        capacity: event.capacity,
        rsvpOpen: true,
        waitlistEnabled: event.waitlistEnabled,
        status: 'draft',
        visibility: 'community',
      }),
    })
    const data = await res.json()
    if (data.ok && data.id) router.push('/admin/events/' + data.id)
    else setStatusMsg({ ok: false, text: data.message || 'Could not duplicate gathering.' })
  }

  async function saveNotes() {
    setSavingNotes(true)
    setStatusMsg(null)
    try {
      const res = await fetch('/api/admin/events/' + encodeURIComponent(event.id) + '/notes', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ officeNotes, weatherPlan, setupChecklist: checklist, suppliesNeeded: supplies }),
      })
      const data = await res.json()
      setStatusMsg(data.ok ? { ok: true, text: 'Private office notes & prep saved.' } : { ok: false, text: data.message || 'Failed to save notes.' })
    } finally {
      setSavingNotes(false)
    }
  }

  const initialForm: EventFormValues = {
    id: event.id,
    title: event.title,
    series: event.series,
    dateStr: event.date,
    startTime: to24Time(event.startLabel) || '17:00',
    endTime: to24Time(event.endLabel) || '19:00',
    allDay: event.allDay,
    location: event.place,
    virtualUrl: event.virtualUrl ?? '',
    eventFormat: (event as { eventFormat?: string | null }).eventFormat ?? 'in_person',
    hostName: event.hostName ?? 'Gussy & Grymm',
    guildSlug: event.guildSlug ?? '',
    guildPostId: event.guildPostId ?? '',
    blurb: event.summary,
    body: event.body,
    imageUrl: event.imageUrl ?? '/events/chapel-purple-doors.jpg',
    capacity: event.capacity === null ? '' : String(event.capacity),
    rsvpOpen,
    waitlistEnabled: event.waitlistEnabled,
    status: eventStatus,
    visibility: event.visibility,
  }

  return (
    <div className="oe-wrap">
      <p className="oe-crumb">
        <a href="/admin">← Owner area</a>
        <span>·</span>
        <a href="/admin/events">Office Event Dashboard</a>
        <span>·</span>
        <a href={'/community/events/' + event.id}>View member page →</a>
      </p>

      <header className="oe-head">
        <div>
          <div className="oe-pills" style={{ marginBottom: 8 }}>
            <span className={'oe-pill ' + (eventStatus === 'published' ? 'oe-pill-ok' : eventStatus === 'canceled' ? 'oe-pill-danger' : 'oe-pill-warn')}>
              {eventStatus}
            </span>
            <span className="oe-pill">{rsvpOpen ? 'RSVP open' : 'RSVP closed'}</span>
            {venueBusyForDate.length > 0 ? <span className="oe-busy-chip">🔒 Venue busy — private booking</span> : null}
          </div>
          <h1 className="oe-title">{displayTitle(event)}</h1>
          <p className="oe-sub">
            {fmtDate(event.date)} · {event.startLabel ? event.startLabel + (event.endLabel ? ' – ' + event.endLabel : '') : 'TBA'} ET · {event.place}
          </p>
        </div>
        <div className="oe-actions">
          <a href={'/api/admin/events/' + encodeURIComponent(event.id) + '/export'} className="oe-btn oe-btn-sm">⤓ Export CSV</a>
          <button type="button" disabled={migrationPending} onClick={toggleRsvpOpen} className="oe-btn oe-btn-sm">
            {rsvpOpen ? 'Close RSVPs' : 'Reopen RSVPs'}
          </button>
          <button type="button" disabled={migrationPending} onClick={duplicateNextMonth} className="oe-btn oe-btn-sm">
            Duplicate (+4 wks)
          </button>
          <button type="button" onClick={() => setShowEdit(v => !v)} className="oe-btn oe-btn-sm oe-btn-primary">
            {showEdit ? 'Hide Editor' : 'Edit Details'}
          </button>
          <button type="button" disabled={migrationPending} onClick={toggleCanceled} className="oe-btn oe-btn-sm oe-btn-danger">
            {eventStatus === 'canceled' ? 'Restore' : 'Cancel Event'}
          </button>
        </div>
      </header>

      {migrationPending ? (
        <div className="oe-banner">
          Showing live RSVPs in read-only preview. Door check-in, editing, waitlist promotion, and private office notes activate once <code>20261227140000_office_event_dashboard.sql</code> is applied.
        </div>
      ) : null}
      {statusMsg ? (
        <div className={'oe-banner ' + (statusMsg.ok ? 'oe-banner-ok' : 'oe-banner-err')} role="status">
          {statusMsg.text}
        </div>
      ) : null}

      <section className="oe-kpis">
        <div className="oe-kpi">
          <div className="oe-kpi-label">Going Headcount</div>
          <div className="oe-kpi-val">{goingHeadcount}</div>
          <div className="oe-kpi-sub">{goingRows.length} members{event.capacity ? ` / ${event.capacity} cap` : ''}</div>
        </div>
        <div className="oe-kpi">
          <div className="oe-kpi-label">Checked In at Door</div>
          <div className="oe-kpi-val">{checkedInHeadcount}</div>
          <div className="oe-kpi-sub">{checkedInCount} check-ins</div>
        </div>
        <div className="oe-kpi">
          <div className="oe-kpi-label">Maybe</div>
          <div className="oe-kpi-val">{maybeCount}</div>
          <div className="oe-kpi-sub">incl. Interested</div>
        </div>
        <div className="oe-kpi">
          <div className="oe-kpi-label">Waitlist</div>
          <div className="oe-kpi-val">{waitlistCount}</div>
          <div className="oe-kpi-sub">ready to promote</div>
        </div>
      </section>

      {showEdit ? (
        <section className="oe-panel">
          <h2>Edit Gathering Details</h2>
          <OfficeEventForm mode="edit" initial={initialForm} guildPosts={guildPosts} migrationPending={migrationPending} />
        </section>
      ) : null}

      <section className="oe-panel">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
          <h2 style={{ margin: 0 }}>Attendee &amp; Door Check-In Roster</h2>
          <div className="oe-tabs" style={{ margin: 0 }}>
            {([
              ['all', `All (${attendees.length})`],
              ['going', `Going (${goingRows.length})`],
              ['waitlist', `Waitlist (${waitlistCount})`],
              ['maybe', `Maybe (${maybeCount})`],
              ['checked_in', `Checked In (${checkedInCount})`],
            ] as const).map(([k, label]) => (
              <button key={k} type="button" className={'oe-tab' + (filter === k ? ' is-on' : '')} onClick={() => setFilter(k)}>{label}</button>
            ))}
          </div>
        </div>

        {filteredAttendees.length === 0 ? (
          <p style={{ color: '#cbbdd0', margin: 0 }}>No attendees in this view yet.</p>
        ) : (
          <div className="oe-table-wrap">
            <table className="oe-table">
              <thead>
                <tr>
                  <th>Member</th>
                  <th>Status</th>
                  <th>Guests</th>
                  <th>Notes / Potluck / Accessibility</th>
                  <th>Door Check-In</th>
                </tr>
              </thead>
              <tbody>
                {filteredAttendees.map(a => (
                  <tr key={a.userId}>
                    <td>
                      <strong style={{ color: '#fcf4f3' }}>{a.displayName}</strong>
                      {a.email ? <div style={{ fontSize: 12, color: '#cbbdd0' }}>{a.email}</div> : null}
                      <div style={{ fontSize: 11, color: '#a89b8c' }}>{a.shareName ? 'Name shared with members' : 'Name private to Office'}</div>
                    </td>
                    <td>
                      <span className={'oe-pill ' + (a.status === 'going' ? 'oe-pill-ok' : a.status === 'waitlist' ? 'oe-pill-warn' : '')}>
                        {a.status === 'interested' ? 'maybe' : a.status}
                      </span>
                      {a.status === 'waitlist' && !migrationPending ? (
                        <div style={{ marginTop: 6 }}>
                          <button type="button" onClick={() => promoteWaitlist(a)} className="oe-btn oe-btn-sm">Promote → Going</button>
                        </div>
                      ) : null}
                    </td>
                    <td>{a.guestCount > 0 ? '+' + a.guestCount : '0'}</td>
                    <td style={{ maxWidth: 280 }}>
                      {a.note || <span style={{ color: '#8f8296' }}>—</span>}
                      {a.dietaryNote ? <div style={{ fontSize: 12, color: '#cbbdd0' }}>Dietary: {a.dietaryNote}</div> : null}
                      {a.accessibilityNote ? <div style={{ fontSize: 12, color: '#cbbdd0' }}>Access: {a.accessibilityNote}</div> : null}
                    </td>
                    <td>
                      <button
                        type="button"
                        disabled={migrationPending}
                        onClick={() => toggleCheckIn(a)}
                        className={'oe-btn oe-btn-sm ' + (a.checkedInAt ? 'oe-btn-ok' : '')}
                      >
                        {a.checkedInAt ? '✓ Checked In' : 'Check In at Door'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="oe-panel">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 10 }}>
          <h2>Prep &amp; Internal Office Notes</h2>
          <span className="oe-pill oe-pill-copper">Private to Office — never visible to members</span>
        </div>

        <div className="oe-grid-2" style={{ marginBottom: 16 }}>
          <label className="oe-field">
            <span>Pinned office notes</span>
            <textarea rows={4} value={officeNotes} onChange={e => setOfficeNotes(e.target.value)} placeholder="Doors open early, setup notes, facilitator reminders..." />
          </label>
          <label className="oe-field">
            <span>Weather / indoor backup plan</span>
            <textarea rows={4} value={weatherPlan} onChange={e => setWeatherPlan(e.target.value)} placeholder="e.g. Bond Fyre moves indoors if heavy rain or wind." />
          </label>
        </div>

        <div className="oe-grid-2">
          <div>
            <h3 style={{ margin: '0 0 8px', fontSize: 16, color: '#d4a496' }}>Setup Checklist</h3>
            <div className="oe-checklist">
              {checklist.map((item, i) => (
                <div key={i} className="oe-check-row">
                  <input type="checkbox" checked={item.done} onChange={() => setChecklist(prev => prev.map((c, j) => j === i ? { ...c, done: !c.done } : c))} />
                  <span style={{ flex: 1, textDecoration: item.done ? 'line-through' : 'none', color: item.done ? '#a89b8c' : '#fcf4f3' }}>
                    {item.text}{item.assignee ? ` (${item.assignee})` : ''}
                  </span>
                  <button type="button" onClick={() => setChecklist(prev => prev.filter((_, j) => j !== i))} style={{ background: 'none', border: 'none', color: '#f0a3a3', cursor: 'pointer' }}>×</button>
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <input value={newTask} onChange={e => setNewTask(e.target.value)} placeholder="Add checklist item" style={{ flex: 1, background: 'rgba(12,6,16,.65)', border: '1px solid rgba(212,164,150,.3)', borderRadius: 8, padding: '7px 10px', color: '#fff' }} />
              <input value={newAssignee} onChange={e => setNewAssignee(e.target.value)} placeholder="Who" style={{ width: 96, background: 'rgba(12,6,16,.65)', border: '1px solid rgba(212,164,150,.3)', borderRadius: 8, padding: '7px 10px', color: '#fff' }} />
              <button type="button" className="oe-btn oe-btn-sm" onClick={() => { if (!newTask.trim()) return; setChecklist(prev => [...prev, { text: newTask.trim(), done: false, assignee: newAssignee.trim() || undefined }]); setNewTask(''); setNewAssignee('') }}>Add</button>
            </div>
          </div>

          <div>
            <h3 style={{ margin: '0 0 8px', fontSize: 16, color: '#d4a496' }}>Supplies Needed</h3>
            <div className="oe-checklist">
              {supplies.map((s, i) => (
                <div key={i} className="oe-check-row">
                  <input type="checkbox" checked={s.have} onChange={() => setSupplies(prev => prev.map((x, j) => j === i ? { ...x, have: !x.have } : x))} />
                  <span style={{ flex: 1, textDecoration: s.have ? 'line-through' : 'none', color: s.have ? '#a89b8c' : '#fcf4f3' }}>
                    {s.qty}× {s.item}
                  </span>
                  <button type="button" onClick={() => setSupplies(prev => prev.filter((_, j) => j !== i))} style={{ background: 'none', border: 'none', color: '#f0a3a3', cursor: 'pointer' }}>×</button>
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <input value={newSupply} onChange={e => setNewSupply(e.target.value)} placeholder="Add supply item" style={{ flex: 1, background: 'rgba(12,6,16,.65)', border: '1px solid rgba(212,164,150,.3)', borderRadius: 8, padding: '7px 10px', color: '#fff' }} />
              <input type="number" min={1} value={newQty} onChange={e => setNewQty(e.target.value)} style={{ width: 68, background: 'rgba(12,6,16,.65)', border: '1px solid rgba(212,164,150,.3)', borderRadius: 8, padding: '7px 10px', color: '#fff' }} />
              <button type="button" className="oe-btn oe-btn-sm" onClick={() => { if (!newSupply.trim()) return; setSupplies(prev => [...prev, { item: newSupply.trim(), qty: Math.max(1, Number(newQty) || 1), have: false }]); setNewSupply(''); setNewQty('1') }}>Add</button>
            </div>
          </div>
        </div>

        <div style={{ marginTop: 16 }}>
          <button type="button" disabled={savingNotes || migrationPending} onClick={saveNotes} className="oe-btn oe-btn-primary">
            {savingNotes ? 'Saving…' : 'Save Private Office Notes'}
          </button>
        </div>
      </section>
    </div>
  )
}

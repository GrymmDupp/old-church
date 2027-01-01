'use client'
import { useMemo, useState } from 'react'
import type { CalendarSyncLog, OfficeEventSummary, VenueBusyDate } from '@/lib/data/office-events'
import { displayArt, displayTitle } from '@/lib/community/gatherings'

type RangeKey = '7' | '30' | '90' | 'all' | 'past'

const SERIES_LABEL: Record<string, string> = {
  'soul-care': 'Soul Care Sunday',
  'bond-fyre': 'Bond Fyre',
  'wytch-craft': 'WytchCraft Night',
  'wheel-of-the-year': 'Wheel of the Year',
  'drum-sound': 'Drum & Sound',
  classes: 'Classes',
  community: 'Community',
}

function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr + 'T12:00:00Z')
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

function fmtDate(dateStr: string): string {
  return new Date(dateStr + 'T12:00:00Z').toLocaleDateString('en-US', {
    weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
  })
}

function fmtSyncTime(iso: string): string {
  return new Date(iso).toLocaleString('en-US', {
    timeZone: 'America/Detroit', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
  }) + ' ET'
}

export default function OfficeEventsClient({
  events,
  venueBusyDates: initialBusy,
  lastSync: initialSync,
  migrationPending,
  today,
}: {
  events: OfficeEventSummary[]
  venueBusyDates: VenueBusyDate[]
  lastSync: CalendarSyncLog | null
  migrationPending: boolean
  today: string
}) {
  const [range, setRange] = useState<RangeKey>('30')
  const [syncing, setSyncing] = useState(false)
  const [syncMsg, setSyncMsg] = useState<{ kind: 'ok' | 'info' | 'err'; text: string } | null>(null)
  const [lastSync, setLastSync] = useState<CalendarSyncLog | null>(initialSync)
  const [busyDates, setBusyDates] = useState<VenueBusyDate[]>(initialBusy)
  const [showAddBusy, setShowAddBusy] = useState(false)
  const [newBusyStart, setNewBusyStart] = useState('')
  const [newBusyEnd, setNewBusyEnd] = useState('')

  const d7 = addDays(today, 7)
  const d30 = addDays(today, 30)
  const d90 = addDays(today, 90)

  const buckets = useMemo(() => {
    const r7 = events.filter(e => e.date >= today && e.date <= d7)
    const r30 = events.filter(e => e.date >= today && e.date <= d30)
    const r90 = events.filter(e => e.date >= today && e.date <= d90)
    const all = events.filter(e => e.date >= today)
    const past = events.filter(e => e.date < today).slice().reverse()
    return { '7': r7, '30': r30, '90': r90, all, past }
  }, [events, today, d7, d30, d90])

  const shown = buckets[range]

  const stats = useMemo(() => {
    let goingHeadcount = 0
    let maybe = 0
    let waitlist = 0
    let nearCap = 0
    let conflicts = 0
    for (const e of shown) {
      goingHeadcount += e.headcount
      maybe += e.maybe
      waitlist += e.waitlist
      if (e.capacity && e.headcount >= Math.ceil(e.capacity * 0.8)) nearCap++
      if (e.venueBusy) conflicts++
    }
    return { count: shown.length, goingHeadcount, maybe, waitlist, nearCap, conflicts }
  }, [shown])

  async function handleSync() {
    setSyncing(true)
    setSyncMsg(null)
    try {
      const res = await fetch('/api/admin/events/sync-calendar', { method: 'POST' })
      const data = await res.json()
      if (data.ok) {
        setSyncMsg({
          kind: 'ok',
          text: `Synced ${data.communityCreated} new / ${data.communityUpdated} updated gatherings, ${data.busyUpserted} anonymous venue holds, ${data.ignoredCount} ignored.`,
        })
        setLastSync({
          id: 'latest',
          syncedAt: data.syncedAt,
          source: data.source,
          communityUpserted: data.communityUpserted,
          busyUpserted: data.busyUpserted,
          ignoredCount: data.ignoredCount,
          status: 'ok',
          summary: null,
        })
      } else if (data.needsSource) {
        setSyncMsg({ kind: 'info', text: data.message })
      } else {
        setSyncMsg({ kind: 'err', text: data.message || 'Calendar sync failed.' })
      }
    } catch {
      setSyncMsg({ kind: 'err', text: 'Could not reach sync endpoint.' })
    } finally {
      setSyncing(false)
    }
  }

  async function handleAddBusy(ev: React.FormEvent) {
    ev.preventDefault()
    if (!newBusyStart) return
    const res = await fetch('/api/admin/events/venue-busy', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ busyDate: newBusyStart, busyEndDate: newBusyEnd || newBusyStart }),
    })
    const data = await res.json()
    if (data.ok) {
      setBusyDates(prev => [...prev, {
        id: data.id,
        busyDate: newBusyStart,
        busyEndDate: newBusyEnd || newBusyStart,
        startAt: newBusyStart + 'T12:00:00Z',
        endAt: null,
        allDay: true,
        source: 'manual',
        label: 'Venue busy — private booking',
        syncedAt: new Date().toISOString(),
      }])
      setNewBusyStart('')
      setNewBusyEnd('')
      setShowAddBusy(false)
      setSyncMsg({ kind: 'ok', text: 'Anonymous venue hold added.' })
    } else {
      setSyncMsg({ kind: 'err', text: data.message || 'Could not save venue hold.' })
    }
  }

  return (
    <div className="oe-wrap">
      <p className="oe-crumb">
        <a href="/admin">← Owner area</a>
        <span>·</span>
        <a href="/community/events">View member gatherings →</a>
      </p>

      <header className="oe-head">
        <div>
          <p className="oe-eyebrow">The Old Church with the Purple Door · Office</p>
          <h1 className="oe-title">Office Event Dashboard</h1>
          <p className="oe-sub">
            Community gatherings, RSVPs, capacity, waitlists, and door check-in — kept strictly separate from private Celebrations Wedding Chapel bookings.
          </p>
          <p style={{ margin: '8px 0 0', fontSize: 13, color: '#cbbdd0' }}>
            {lastSync
              ? `Last calendar sync: ${fmtSyncTime(lastSync.syncedAt)} (${lastSync.source}) · ${lastSync.communityUpserted} gatherings, ${lastSync.busyUpserted} anonymous holds`
              : 'Google Calendar sync is ready.'}
          </p>
        </div>
        <div className="oe-actions">
          <button type="button" onClick={handleSync} disabled={syncing} className="oe-btn">
            {syncing ? 'Syncing…' : (<><svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ verticalAlign: '-2px', marginRight: 6 }}><path d="M21 12a9 9 0 1 1-2.64-6.36" /><path d="M21 3v6h-6" /></svg>Sync from Google Calendar</>)}
          </button>
          <a href="/admin/events/new" className="oe-btn oe-btn-primary">+ New Gathering</a>
        </div>
      </header>

      {migrationPending ? (
        <div className="oe-banner" role="status">
          <strong>Local preview mode (migration pending):</strong> Showing all 24 existing gatherings plus the 5 March 2027 gatherings verified from Google Calendar. Live RSVPs remain linked — creating, editing, door check-in, and anonymous venue holds unlock once <code>20261227140000_office_event_dashboard.sql</code> is applied.
        </div>
      ) : null}

      {syncMsg ? (
        <div className={'oe-banner ' + (syncMsg.kind === 'ok' ? 'oe-banner-ok' : syncMsg.kind === 'err' ? 'oe-banner-err' : '')} role="status">
          {syncMsg.text}
        </div>
      ) : null}

      <section className="oe-kpis" aria-label="Range summary">
        <div className="oe-kpi">
          <div className="oe-kpi-label">Gatherings</div>
          <div className="oe-kpi-val">{stats.count}</div>
          <div className="oe-kpi-sub">in selected window</div>
        </div>
        <div className="oe-kpi">
          <div className="oe-kpi-label">Going Headcount</div>
          <div className="oe-kpi-val">{stats.goingHeadcount}</div>
          <div className="oe-kpi-sub">members + extra guests</div>
        </div>
        <div className="oe-kpi">
          <div className="oe-kpi-label">Maybe</div>
          <div className="oe-kpi-val">{stats.maybe}</div>
          <div className="oe-kpi-sub">incl. Interested RSVPs</div>
        </div>
        <div className="oe-kpi">
          <div className="oe-kpi-label">Waitlist</div>
          <div className="oe-kpi-val">{stats.waitlist}</div>
          <div className="oe-kpi-sub">waiting for open spot</div>
        </div>
        <div className="oe-kpi">
          <div className="oe-kpi-label">Near / At Cap</div>
          <div className="oe-kpi-val">{stats.nearCap}</div>
          <div className="oe-kpi-sub">≥ 80% capacity</div>
        </div>
        <div className="oe-kpi">
          <div className="oe-kpi-label">Venue Holds</div>
          <div className="oe-kpi-val">{busyDates.length}</div>
          <div className="oe-kpi-sub">{stats.conflicts > 0 ? `${stats.conflicts} date overlap` : 'anonymous dates only'}</div>
        </div>
      </section>

      <div className="oe-busy-strip">
        <strong style={{ color: '#d4a496' }}>Anonymous venue holds:</strong>
        {busyDates.length === 0 ? (
          <span style={{ color: '#cbbdd0' }}>No private booking holds synced yet.</span>
        ) : (
          busyDates.map(b => (
            <span key={b.id} className="oe-busy-chip">
              🔒 {fmtDate(b.busyDate)}{b.busyEndDate && b.busyEndDate !== b.busyDate ? ' – ' + fmtDate(b.busyEndDate) : ''} · Venue busy — private booking
            </span>
          ))
        )}
        {!migrationPending ? (
          <button type="button" onClick={() => setShowAddBusy(v => !v)} className="oe-btn oe-btn-sm" style={{ marginLeft: 'auto' }}>
            {showAddBusy ? 'Cancel' : '+ Add busy date'}
          </button>
        ) : null}
      </div>

      {showAddBusy ? (
        <form onSubmit={handleAddBusy} className="oe-panel" style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <label className="oe-field" style={{ minWidth: 180 }}>
            <span>Start date</span>
            <input type="date" value={newBusyStart} onChange={e => setNewBusyStart(e.target.value)} required />
          </label>
          <label className="oe-field" style={{ minWidth: 180 }}>
            <span>End date (optional)</span>
            <input type="date" value={newBusyEnd} onChange={e => setNewBusyEnd(e.target.value)} />
          </label>
          <button type="submit" className="oe-btn oe-btn-primary oe-btn-sm">Save anonymous hold</button>
        </form>
      ) : null}

      <nav className="oe-tabs" aria-label="Date range filter">
        {([
          ['7', `Next 7 days (${buckets['7'].length})`],
          ['30', `Next 30 days (${buckets['30'].length})`],
          ['90', `Next 90 days (${buckets['90'].length})`],
          ['all', `All upcoming (${buckets.all.length})`],
          ['past', `Past (${buckets.past.length})`],
        ] as [RangeKey, string][]).map(([k, label]) => (
          <button
            key={k}
            type="button"
            className={'oe-tab' + (range === k ? ' is-on' : '')}
            onClick={() => setRange(k)}
          >
            {label}
          </button>
        ))}
      </nav>

      {shown.length === 0 ? (
        <div className="oe-panel" style={{ textAlign: 'center', color: '#cbbdd0' }}>
          No community gatherings in this range. Try expanding to <strong>Next 90 days</strong> or add one.
        </div>
      ) : (
        <div className="oe-list">
          {shown.map(e => {
            const pct = e.capacity ? Math.min(100, Math.round((e.headcount / e.capacity) * 100)) : 0
            const isFull = !!e.capacity && e.headcount >= e.capacity
            return (
              <article key={e.id} className="oe-card">
                <a href={'/admin/events/' + e.id}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={displayArt(e) || '/events/chapel-purple-doors.jpg'}
                    alt={displayTitle(e)}
                    className="oe-card-art"
                    width={168}
                    height={112}
                  />
                </a>

                <div>
                  <div className="oe-pills">
                    <span className="oe-pill oe-pill-copper">{SERIES_LABEL[e.series] ?? e.series}</span>
                    <span className={'oe-pill ' + (e.status === 'published' ? 'oe-pill-ok' : e.status === 'canceled' ? 'oe-pill-danger' : 'oe-pill-warn')}>
                      {e.status}
                    </span>
                    <span className="oe-pill">{e.rsvpOpen ? 'RSVP open' : 'RSVP closed'}</span>
                    {e.source === 'march_preview' ? <span className="oe-pill oe-pill-warn">March 2027 · pending migration</span> : null}
                    {e.venueBusy ? <span className="oe-busy-chip">🔒 Venue busy — private booking</span> : null}
                  </div>
                  <h2 className="oe-card-title">
                    <a href={'/admin/events/' + e.id}>{displayTitle(e)}</a>
                  </h2>
                  <p style={{ margin: '0 0 6px', fontSize: 14, color: '#e6d8e9' }}>
                    {fmtDate(e.date)} · {e.startLabel ? e.startLabel + (e.endLabel ? ' – ' + e.endLabel : '') : 'TBA'} ET
                  </p>
                  <p style={{ margin: 0, fontSize: 13, color: '#cbbdd0' }}>
                    {e.place}
                    {e.hostName ? ` · Host: ${e.hostName}` : ''}
                  </p>
                  <div className="oe-pills" style={{ marginTop: 8 }}>
                    {e.checklistTotal > 0 ? <span className="oe-pill">Checklist {e.checklistDone}/{e.checklistTotal}</span> : null}
                    {e.suppliesRemaining > 0 ? <span className="oe-pill oe-pill-warn">{e.suppliesRemaining} supplies needed</span> : null}
                    {e.hasNotes ? <span className="oe-pill">Pinned note</span> : null}
                    {e.checkedIn > 0 ? <span className="oe-pill oe-pill-ok">✓ {e.checkedInHeadcount} checked in</span> : null}
                  </div>
                </div>

                <div className="oe-metrics">
                  <div className="oe-counts-row">
                    <div><strong>{e.headcount}</strong>going</div>
                    <div><strong>{e.maybe}</strong>maybe</div>
                    <div><strong>{e.waitlist}</strong>waitlist</div>
                  </div>
                  <div style={{ width: '100%' }}>
                    {e.capacity ? (
                      <>
                        <div className="oe-cap-bar">
                          <div className={'oe-cap-fill' + (isFull ? ' is-full' : '')} style={{ width: pct + '%' }} />
                        </div>
                        <div style={{ fontSize: 12, color: '#cbbdd0', textAlign: 'right', marginTop: 3 }}>
                          {e.headcount} / {e.capacity} capacity ({pct}%)
                        </div>
                      </>
                    ) : (
                      <div style={{ fontSize: 12, color: '#cbbdd0', textAlign: 'right' }}>No limit set</div>
                    )}
                  </div>
                  <div className="oe-actions">
                    <a href={'/admin/events/' + e.id} className="oe-btn oe-btn-sm oe-btn-primary">Manage &amp; Check In →</a>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}

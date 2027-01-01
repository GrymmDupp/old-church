'use client'
import { useMemo, useState } from 'react'

export type CalendarEvent = {
  id: string
  date: string
  title: string
  startLabel: string | null
  endLabel: string | null
  kind: string
  kindLabel: string
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

const longDate = (iso: string) =>
  new Date(iso + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
const monthTitle = (y: number, m: number) =>
  new Date(y, m, 1, 12).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
const pad = (n: number) => String(n).padStart(2, '0')

export default function EventsMonthCalendar({ events, today }: { events: CalendarEvent[]; today: string }) {
  const byDate = useMemo(() => {
    const m = new Map<string, CalendarEvent[]>()
    for (const e of events) {
      const list = m.get(e.date) ?? []
      list.push(e)
      m.set(e.date, list)
    }
    return m
  }, [events])

  const [year, setYear] = useState(() => Number(today.slice(0, 4)))
  const [month, setMonth] = useState(() => Number(today.slice(5, 7)) - 1)
  const [selected, setSelected] = useState<string>(today)

  const firstDow = new Date(year, month, 1, 12).getDay()
  const daysInMonth = new Date(year, month + 1, 0, 12).getDate()
  const cells: (string | null)[] = []
  for (let i = 0; i < firstDow; i++) cells.push(null)
  for (let d = 1; d <= daysInMonth; d++) cells.push(year + '-' + pad(month + 1) + '-' + pad(d))
  while (cells.length % 7 !== 0) cells.push(null)

  const monthPrefix = year + '-' + pad(month + 1)
  const monthEvents = events.filter(e => e.date.startsWith(monthPrefix))
  const selectedInMonth = selected.startsWith(monthPrefix)
  const selectedEvents = selectedInMonth ? byDate.get(selected) ?? [] : []

  function go(delta: number) {
    const d = new Date(year, month + delta, 1, 12)
    setYear(d.getFullYear())
    setMonth(d.getMonth())
    const prefix = d.getFullYear() + '-' + pad(d.getMonth() + 1)
    setSelected(today.startsWith(prefix) ? today : prefix + '-01')
  }

  return (
    <div className="gx-cal">
      <div className="gx-cal-bar">
        <button type="button" className="gx-cal-nav" onClick={() => go(-1)} aria-label="Previous month">‹ Previous</button>
        <h3 className="gx-cal-title" aria-live="polite">{monthTitle(year, month)}</h3>
        <button type="button" className="gx-cal-nav" onClick={() => go(1)} aria-label="Next month">Next ›</button>
      </div>

      <div className="gx-cal-grid" role="grid" aria-label={'Calendar for ' + monthTitle(year, month)}>
        {WEEKDAYS.map(w => <div key={w} className="gx-cal-dow" role="columnheader">{w}</div>)}
        {cells.map((iso, i) => {
          if (!iso) return <div key={'b' + i} className="gx-cal-cell is-blank" aria-hidden="true" />
          const list = byDate.get(iso) ?? []
          const isToday = iso === today
          const isSel = iso === selected
          return (
            <div
              key={iso}
              role="gridcell"
              className={'gx-cal-cell' + (isToday ? ' is-today' : '') + (isSel ? ' is-selected' : '') + (list.length ? ' has-events' : '')}
            >
              <button
                type="button"
                className="gx-cal-day"
                onClick={() => setSelected(iso)}
                aria-pressed={isSel}
                aria-label={longDate(iso) + (list.length ? ', ' + list.length + (list.length === 1 ? ' gathering' : ' gatherings') : '')}
              >
                {Number(iso.slice(8))}
              </button>
              <div className="gx-cal-events">
                {list.map(e => (
                  <a key={e.id} href={'/community/events/' + e.id} className={'gx-cal-event kind-' + e.kind} title={e.title}>
                    {e.startLabel ? <span className="gx-cal-time">{e.startLabel.replace(':00', '')}</span> : null}
                    <span className="gx-cal-name">{e.title}</span>
                  </a>
                ))}
              </div>
              {list.length ? <span className="gx-cal-dots" aria-hidden="true">{list.map(e => <i key={e.id} className={'kind-' + e.kind} />)}</span> : null}
            </div>
          )
        })}
      </div>

      <div className="gx-cal-agenda">
        {selectedInMonth ? (
          <section aria-label={'Gatherings on ' + longDate(selected)}>
            <h4 className="gx-cal-agenda-title">{longDate(selected)}</h4>
            {selectedEvents.length ? (
              <ul className="gx-cal-agenda-list">
                {selectedEvents.map(e => (
                  <li key={e.id}>
                    <a href={'/community/events/' + e.id} className={'gx-cal-agenda-item kind-' + e.kind}>
                      <span className="gx-cal-agenda-kind">{e.kindLabel}</span>
                      <strong>{e.title}</strong>
                      <span className="gx-cal-agenda-time">{e.startLabel ? e.startLabel + (e.endLabel ? ' to ' + e.endLabel : '') + ' ET' : ''}</span>
                    </a>
                  </li>
                ))}
              </ul>
            ) : <p className="gx-cal-empty">There are no gatherings on this day. Choose a day marked with a dot to see what’s planned.</p>}
          </section>
        ) : null}

        <section aria-label={'All gatherings in ' + monthTitle(year, month)}>
          <h4 className="gx-cal-agenda-title">All gatherings in {monthTitle(year, month)}</h4>
          {monthEvents.length ? (
            <ul className="gx-cal-agenda-list">
              {monthEvents.map(e => (
                <li key={e.id}>
                  <a href={'/community/events/' + e.id} className={'gx-cal-agenda-item kind-' + e.kind}>
                    <span className="gx-cal-agenda-date">{longDate(e.date)}</span>
                    <strong>{e.title}</strong>
                    <span className="gx-cal-agenda-time">{e.startLabel ? e.startLabel + (e.endLabel ? ' to ' + e.endLabel : '') + ' ET' : ''} · {e.kindLabel}</span>
                  </a>
                </li>
              ))}
            </ul>
          ) : <p className="gx-cal-empty">We haven’t announced any gatherings for this month yet.</p>}
        </section>
      </div>
    </div>
  )
}

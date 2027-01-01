import { page, muted, link } from '@/components/community/ui'
import EventCards from '@/components/community/EventCards'
import GatheringRsvp from '@/components/community/GatheringRsvp'
import { getUpcomingCommunityEvents, getEarlierCommunityEvents, listPublishedCommunityEvents, eventMatchesFormat } from '@/lib/community/events-db'
import { todayDate } from '@/lib/community/events'
import EventsMonthCalendar, { type CalendarEvent } from '@/components/community/EventsMonthCalendar'
import { getEventRsvpSummary } from '@/lib/data/pagan-features'
import {
  ART, KIND_LABEL, LOCATION, artFor, copyFor, displayTitle, displayArt, mealCopy, isPotluckGathering, kindOf,
  type GatheringKind,
} from '@/lib/community/gatherings'
import { SABBATS_2027, sabbatDayLabel } from '@/lib/community/purple-door'

export const dynamic = 'force-dynamic'

const shortSummary = (text: string, max = 180) => {
  const t = (text || '').replace(/\s+/g, ' ').trim()
  if (t.length <= max) return t
  const cut = t.slice(0, max)
  return cut.slice(0, Math.max(cut.lastIndexOf(' '), 80)).replace(/[,;:.\s]+$/, '') + '…'
}

const FILTERS: GatheringKind[] = ['soul-care', 'bond-fyre', 'wytch-craft', 'wheel-of-the-year', 'drum-sound', 'classes']

const dayParts = (date: string) => {
  const d = new Date(date + 'T12:00:00')
  return {
    weekday: d.toLocaleDateString('en-US', { weekday: 'long' }),
    month: d.toLocaleDateString('en-US', { month: 'short' }),
    day: String(d.getDate()),
    full: d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }),
  }
}

export default async function Events({ searchParams }: { searchParams: { series?: string; view?: string; rsvp?: string; rsvpError?: string; format?: string } }) {
  const [{ events: up }, earlier, all] = await Promise.all([getUpcomingCommunityEvents(new Date()), getEarlierCommunityEvents(new Date()), listPublishedCommunityEvents()])
  const today = todayDate(new Date())
  // Calendar is the default view; ?view=list shows the card list.
  const view: 'calendar' | 'list' = searchParams.view === 'list' ? 'list' : 'calendar'
  const series = FILTERS.includes(searchParams.series as GatheringKind) ? (searchParams.series as GatheringKind) : null
  const format: 'all' | 'in_person' | 'virtual' = searchParams.format === 'in_person' || searchParams.format === 'virtual' ? searchParams.format : 'all'
  const shown = (series ? up.filter(e => kindOf(e.title) === series) : up)
    .filter(e => eventMatchesFormat(e.eventFormat, format))
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date) || (a.startAt || '').localeCompare(b.startAt || ''))
  const { counts, mine } = await getEventRsvpSummary(up.map(e => e.id))
  // No #fragment here: the RSVP action appends ?rsvp=..., which must stay in the query so the page reloads fresh.
  const formatParam = format === 'all' ? '' : 'format=' + format
  const returnTo = '/community/events' + (series || view === 'list' || formatParam ? '?' + [series ? 'series=' + series : '', view === 'list' ? 'view=list' : '', formatParam].filter(Boolean).join('&') : '')
  const viewHref = (v: 'calendar' | 'list') => '/community/events?' + [series ? 'series=' + series : '', v === 'list' ? 'view=list' : '', formatParam].filter(Boolean).join('&') + '#upcoming-gatherings'
  const filterHref = (f: GatheringKind | null) => '/community/events?' + [f ? 'series=' + f : '', view === 'list' ? 'view=list' : '', formatParam].filter(Boolean).join('&') + '#upcoming-gatherings'
  const formatHref = (f: 'all' | 'in_person' | 'virtual') => '/community/events?' + [series ? 'series=' + series : '', view === 'list' ? 'view=list' : '', f === 'all' ? '' : 'format=' + f].filter(Boolean).join('&') + '#upcoming-gatherings'
  // Calendar shows the whole current month (including days already past) plus everything ahead.
  const monthStart = today.slice(0, 8) + '01'
  const calendarEvents: CalendarEvent[] = all.events
    .filter(e => e.date >= monthStart && (!series || kindOf(e.title) === series) && eventMatchesFormat(e.eventFormat, format))
    .map(e => { const kind = kindOf(e.title); return { id: e.id, date: e.date, title: displayTitle(e), startLabel: e.startLabel, endLabel: e.endLabel, kind, kindLabel: KIND_LABEL[kind] } })
    .sort((a, b) => a.date.localeCompare(b.date))

  return (
    <main style={{ ...page, maxWidth: 1120 }} className="gx">
      <header className="gx-top">
        <p className="gx-eyebrow">The Old Church with the Purple Door · Horton, Michigan</p>
        <h1 className="gx-top-title">Gatherings at the Purple Door</h1>
        <p className="gx-sub">See which gatherings are coming up next, and let us know if you’ll be joining us.</p>
      </header>


      {searchParams.rsvp === 'saved' ? <p className="gx-flash" role="status">Your RSVP is saved. Thank you!</p> : null}
      {searchParams.rsvp === 'waitlisted' ? <p className="gx-flash" role="status">This gathering is full, so we’ve added you to the waitlist.</p> : null}
      {searchParams.rsvp === 'withdrawn' ? <p className="gx-flash" role="status">We’ve removed your RSVP for this gathering.</p> : null}
      {searchParams.rsvpError ? <p className="gx-flash gx-flash-error" role="alert">{searchParams.rsvpError}</p> : null}

      <section id="upcoming-gatherings" className="gx-section gx-upcoming-top">
        <span id="upcoming" aria-hidden="true" />
        <div className="gx-section-head">
          <h2 className="gx-h2">Upcoming Gatherings</h2>
          <p className="gx-sub">All times are Eastern (Detroit). Every gathering is at {LOCATION}.</p>
        </div>

        <nav className="gx-filters" aria-label="Filter gatherings by type">
          <a href={filterHref(null)} className={'gx-chip' + (!series ? ' is-on' : '')} aria-current={!series ? 'true' : undefined}>All gatherings</a>
          {FILTERS.map(f => (
            <a key={f} href={filterHref(f)} className={'gx-chip' + (series === f ? ' is-on' : '')} aria-current={series === f ? 'true' : undefined}>
              {KIND_LABEL[f]}
            </a>
          ))}
        </nav>

        <nav className="gx-filters gx-format-filters" aria-label="Filter gatherings by in person or virtual">
          {([['all', 'All'], ['in_person', 'In Person'], ['virtual', 'Virtual']] as const).map(([key, label]) => (
            <a key={key} href={formatHref(key)} className={'gx-chip gx-chip-format' + (format === key ? ' is-on' : '')} aria-current={format === key ? 'true' : undefined}>
              {label}
            </a>
          ))}
        </nav>

        <div className="gx-view-toggle" role="group" aria-label="Choose calendar or list view">
          <a href={viewHref('calendar')} className={'gx-chip' + (view === 'calendar' ? ' is-on' : '')} aria-current={view === 'calendar' ? 'true' : undefined}>Calendar</a>
          <a href={viewHref('list')} className={'gx-chip' + (view === 'list' ? ' is-on' : '')} aria-current={view === 'list' ? 'true' : undefined}>List</a>
        </div>

        {view === 'calendar' ? (
          <EventsMonthCalendar events={calendarEvents} today={today} />
        ) : shown.length === 0 ? (
          <p className="gx-empty">We haven’t announced any upcoming {series ? KIND_LABEL[series] : ''} gatherings yet. Please check back soon, or explore our other kinds of gatherings on this page.</p>
        ) : (
          <div className="gx-cards">
            {shown.map(e => {
              const { src, kind } = artFor(e)
              const d = dayParts(e.date)
              const copy = copyFor(e)
              return (
                <article key={e.id} id={'g-' + e.id} className="gx-card">
                  <a href={'/community/events/' + e.id} className="gx-card-art" aria-label={displayTitle(e)}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={displayArt(e) || src} alt={displayTitle(e) + ' artwork'} loading="lazy" width={1400} height={788} />
                    <span className="gx-badge">{KIND_LABEL[kind]}</span>
                  </a>
                  <div className="gx-card-body">
                    <p className="gx-when">
                      <span className="gx-pill gx-pill-when">{d.weekday.slice(0, 3)}, {d.month} {d.day}{e.startLabel ? ' · ' + e.startLabel : ''}</span>
                      {e.endLabel ? <span className="gx-pill">until {e.endLabel} ET</span> : null}
                      {isPotluckGathering(e) ? <span className="gx-pill gx-pill-potluck">Potluck</span> : null}
                      {typeof e.capacity === 'number' && e.capacity > 0 ? <span className="gx-pill">{Math.max(0, e.capacity - ((counts[e.id]?.going ?? 0) + (counts[e.id]?.guests ?? 0)))} of {e.capacity} spots left</span> : null}
                      {!e.rsvpOpen ? <span className="gx-pill">RSVPs closed</span> : null}
                    </p>
                    <h3 className="gx-card-title"><a href={'/community/events/' + e.id}>{displayTitle(e)}</a></h3>
                    <p className="gx-where">📍 {LOCATION}</p>
                    <p className="gx-desc gx-summary">{shortSummary(mealCopy(e, copy.description[0] || e.pack?.blurb || e.summary))}</p>
                    {isPotluckGathering(e) ? (
                      <p className="gx-more"><a href={'/community/events/' + e.id + '#potluck'} style={link}>What I’m Bringing to the Table: potluck dish sign-up →</a></p>
                    ) : null}
                    <GatheringRsvp eventId={e.id} count={counts[e.id]} mine={mine[e.id]} returnTo={returnTo} capacity={e.capacity} rsvpOpen={e.rsvpOpen} waitlistEnabled={e.waitlistEnabled} />
                    <p className="gx-more"><a href={'/community/events/' + e.id} style={link}>View details →</a></p>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>


      <section className="gx-section gx-sabbats">
        <div className="gx-sabbat-art">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={ART.stainedGlass} alt="Stained glass window inside the chapel" loading="lazy" />
        </div>
        <div>
          <p className="gx-eyebrow">The turning year</p>
          <h2 className="gx-h2">Wheel of the Year 2027</h2>
          <p className="gx-sub">These are the dates of the seasonal festivals themselves. When we schedule a Ceremony Day at the church, you’ll find it among our upcoming gatherings.</p>
          <ul className="gx-sabbat-list">
            {SABBATS_2027.map(s => <li key={s.title}><strong>{s.title}</strong><span>{sabbatDayLabel(s.date)}</span></li>)}
          </ul>
          <div className="gx-sabbat-tiles">
            {[[ART.imbolc, 'Imbolc'], [ART.ostara, 'Ostara'], [ART.litha, 'Litha'], [ART.samhain, 'Samhain'], [ART.yule, 'Yule']].map(([src, name]) => (
              <figure key={name}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt={name + ' artwork'} loading="lazy" />
                <figcaption>{name}</figcaption>
              </figure>
            ))}
          </div>
          <p><a href="/community/wheel-of-the-year" style={link}>More on the Wheel of the Year →</a></p>
        </div>
      </section>

      {earlier.length ? (
        <details className="gx-earlier">
          <summary>Earlier gatherings this month</summary>
          <EventCards events={earlier} />
        </details>
      ) : null}
      <p style={muted}>Standing gatherings: <a href="/community/soul-care-sunday" style={link}>Soul Care Sunday</a> · <a href="/community/gatherings/bond-fyre" style={link}>Bond Fyre</a> · <a href="/community/wytchcraft-night" style={link}>WytchCraft Night</a> · <a href="/community/wheel-of-the-year" style={link}>Wheel of the Year</a> · <a href="/community/drumming-and-sound" style={link}>Drumming and Sound</a></p>
    </main>
  )
}

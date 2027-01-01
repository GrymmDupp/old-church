import { notFound } from 'next/navigation'
import { ChatSeen } from '@/components/community/ChatHubClient'
import { page, H1, H2, Card, Facts, muted, link } from '@/components/community/ui'
import Md from '@/components/community/Md'
import { dayLabel } from '@/lib/community/events'
import { getCommunityEventById } from '@/lib/community/events-db'
import { getEventRsvpSummary } from '@/lib/data/pagan-features'
import { getSkySnapshot } from '@/lib/community/sky'
import EventRsvpBox from '@/components/community/EventRsvpBox'
import GatheringRsvp from '@/components/community/GatheringRsvp'
import { KIND_LABEL, LOCATION, artFor, displayArt, hasCuratedCopy, mealCopy, copyFor, displayTitle, isPotluckGathering, isSundaySpecial, soulCareMeal, SUNDAY_OVERLAP_NOTE, CEREMONY_DAY_TIMING, kindOf } from '@/lib/community/gatherings'
import PotluckDishes from '@/components/community/PotluckDishes'
import { listPotluckDishes } from '@/lib/data/potluck'
import CommentThread from '@/components/community/social/CommentThread'
import { getViewer } from '@/lib/data/community'

export const dynamic = 'force-dynamic'

export default async function EventPage({ params, searchParams }: { params: { id: string }; searchParams: { rsvp?: string; rsvpError?: string; dish?: string; dishError?: string } }) {
  const e = await getCommunityEventById(params.id)
  if (!e) notFound()
  const p = e.pack
  const { counts, mine } = await getEventRsvpSummary([e.id])
  const isPast = e.date < getSkySnapshot().localDate
  const potluck = isPotluckGathering(e)
  const dishList = potluck ? await listPotluckDishes(e.id) : { dishes: [], unavailable: false }
  const curated = hasCuratedCopy(e)
  // The Dec 27 media image is the same flyer that reads "Brunch"; the supper-time cover above replaces it.
  const hideBrunchFlyer = soulCareMeal(e) === 'Supper' && e.date === '2026-12-27'
  const mediaImages = (e.media?.images ?? []).filter(i => i.src && !(hideBrunchFlyer && /2026-12-27/.test(i.src)))
  const time = e.startLabel ? e.startLabel + (e.endLabel ? ' to ' + e.endLabel : '') + ' (Eastern)' : 'Not published'
  return (
    <main style={page}>
      <p style={muted}><a href="/community/events" style={link}>Events</a></p>
      {(() => { const a = artFor(e); return (
        <div className="gx-card-art" style={{ borderRadius: 16, border: '1px solid rgba(212, 164, 150,.4)', margin: '8px 0 16px' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={displayArt(e) || a.src} alt={displayTitle(e) + ' artwork'} />
          <span className="gx-badge">{KIND_LABEL[a.kind]}</span>
        </div>
      ) })()}
      <H1>{displayTitle(e)}</H1>
      {soulCareMeal(e) ? <p style={muted}>Every Soul Care Sunday is a potluck. This is the {soulCareMeal(e) === 'Supper' ? '5:00 PM Soul Care Sunday Supper' : 'noon Soul Care Sunday Brunch'}.</p> : null}
      {kindOf(e.title) === 'wheel-of-the-year' ? <p style={muted}>Ceremony Day: {CEREMONY_DAY_TIMING}</p> : null}
      {isSundaySpecial(e) ? <p style={muted}>{SUNDAY_OVERLAP_NOTE}</p> : null}
      {!isPast ? <GatheringRsvp eventId={e.id} count={counts[e.id]} mine={mine[e.id]} returnTo={'/community/events/' + e.id} capacity={e.capacity} rsvpOpen={e.rsvpOpen} waitlistEnabled={e.waitlistEnabled} /> : null}
      <EventRsvpBox eventId={e.id} isPast={isPast} count={counts[e.id]} mine={mine[e.id]} returnTo={'/community/events/' + e.id} feedback={searchParams.rsvp} error={searchParams.rsvpError} capacity={e.capacity} rsvpOpen={e.rsvpOpen} waitlistEnabled={e.waitlistEnabled} />
      <Card><Facts items={[
        { label: 'Date', value: dayLabel(e.date) }, { label: 'Time', value: time }, { label: 'Where', value: e.place },
        ...(p && displayTitle({ title: p.title, startLabel: e.startLabel }) !== displayTitle(e) ? [{ label: 'Also titled', value: displayTitle({ title: p.title, startLabel: e.startLabel }) }] : []),
      ]} /></Card>
      {e.conflicts.length ? (
        <Card style={{ borderColor: 'var(--warn)', background: 'var(--raised)' }}>
          <strong>Please note</strong>
          <ul style={{ margin: '6px 0 0' }}>{e.conflicts.map((c, i) => <li key={i}>{c}</li>)}</ul>
        </Card>
      ) : null}
      {potluck ? (
        <PotluckDishes eventId={e.id} dishes={dishList.dishes} unavailable={dishList.unavailable} isPast={isPast} feedback={searchParams.dish} error={searchParams.dishError} />
      ) : null}
      <div className="gx-desc">{copyFor(e).description.map((t, i) => <p key={i}>{t}</p>)}{copyFor(e).notes?.length ? <ul>{copyFor(e).notes!.map((n, i) => <li key={i}>{n}</li>)}</ul> : null}</div>
      <p style={muted}>{LOCATION}</p>
      {e.summary && !p && !copyFor(e) ? <p>{e.summary}</p> : null}
      {mediaImages.length ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 10, margin: '0 0 16px' }}>
          {mediaImages.map(i => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={i.driveFileId} src={i.src!} alt={e.title + ' event art'} loading="lazy" style={{ width: '100%', height: 'auto', borderRadius: 'var(--radius)', border: '1px solid var(--line)', background: 'var(--surface)' }} />
          ))}
        </div>
      ) : e.media?.images.length ? <p style={muted}>Event art is in Drive and is not shared publicly yet.</p> : null}
      {curated ? null : p?.body ? <Md text={mealCopy(e, p.body)} /> : e.body ? <Md text={mealCopy(e, e.body)} /> : !p && e.media?.description ? <p>{mealCopy(e, e.media.description)}</p> : null}
      {p?.schedule.length ? (
        <>
          <H2>Schedule</H2>
          <Card><Facts items={p.schedule.map(s => ({ label: s.time, value: s.what + (s.where ? ' · ' + s.where : '') }))} /></Card>
        </>
      ) : null}
      {p ? <p style={muted}>RSVP: {p.rsvpLink ? 'see the host’s Facebook event.' : 'no ticket or RSVP link has been set yet.'}</p> : null}
      <p style={muted}>
        {e.codex ? 'Listing from the Purple Door Compendium calendar. ' : ''}
        {p ? 'Description from the Drive event pack “' + p.driveFolderName + '” (' + p.source + ').' + (e.media?.images.some(i => i.src) ? ' Event art from the Drive event media pack.' : ' Cover art lives in Drive and is not shown here yet.') : ''}
      </p>
          {await (async () => {
        const ev = await getViewer()
        return (
          <section id="event-chatter" style={{ scrollMarginTop: 96, marginTop: 28 }}>
            <ChatSeen userId={ev.kind === 'member' ? ev.userId : 'mock-community-user'} room={'event:' + e.id} />
            <CommentThread
              targetType="event"
              targetId={e.id}
              href={'/community/events/' + encodeURIComponent(e.id) + '#event-chatter'}
              title="Event Chatter — Carpools, Potluck & Questions"
              placeholder="Coordinate carpools, ask a question, or share what you’re looking forward to…"
              defaultExpanded
              currentUserId={ev.kind === 'member' ? ev.userId : null}
              isAdmin={ev.kind === 'member' && ev.role === 'admin'}
            />
          </section>
        )
      })()}
    </main>
  )
}

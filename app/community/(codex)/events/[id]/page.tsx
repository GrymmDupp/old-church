import { notFound } from 'next/navigation'
import { page, H1, H2, Card, Facts, muted, link } from '@/components/community/ui'
import Md from '@/components/community/Md'
import { cevent, dayLabel } from '@/lib/community/events'

export const dynamic = 'force-dynamic'

export default function EventPage({ params }: { params: { id: string } }) {
  const e = cevent(params.id)
  if (!e) notFound()
  const p = e.pack
  const time = e.startLabel ? e.startLabel + (e.endLabel ? ' to ' + e.endLabel : '') + ' (Eastern)' : 'Not published'
  return (
    <main style={page}>
      <p style={muted}><a href="/community/events" style={link}>Events</a></p>
      <H1>{e.title}</H1>
      <Card><Facts items={[
        { label: 'Date', value: dayLabel(e.date) }, { label: 'Time', value: time }, { label: 'Where', value: e.place },
        ...(p && p.title !== e.title ? [{ label: 'Also titled', value: p.title }] : []),
      ]} /></Card>
      {e.conflicts.length ? (
        <Card style={{ borderColor: 'var(--warn)', background: 'var(--raised)' }}>
          <strong>Please note</strong>
          <ul style={{ margin: '6px 0 0' }}>{e.conflicts.map((c, i) => <li key={i}>{c}</li>)}</ul>
        </Card>
      ) : null}
      {e.summary && !p ? <p>{e.summary}</p> : null}
      {p?.body ? <Md text={p.body} /> : null}
      {p?.schedule.length ? (
        <>
          <H2>Schedule</H2>
          <Card><Facts items={p.schedule.map(s => ({ label: s.time, value: s.what + (s.where ? ' · ' + s.where : '') }))} /></Card>
        </>
      ) : null}
      {p ? <p style={muted}>RSVP: {p.rsvpLink ? 'see the host’s Facebook event.' : 'no ticket or RSVP link has been set yet.'}</p> : null}
      <p style={muted}>
        {e.codex ? 'Listing from the Purple Door Codex calendar. ' : ''}
        {p ? 'Description from the Drive event pack “' + p.driveFolderName + '” (' + p.source + '). Cover art lives in Drive and is not shown here yet.' : ''}
      </p>
    </main>
  )
}

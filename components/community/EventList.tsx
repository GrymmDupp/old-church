import { fmtDay, fmtTime, type ChurchEvent } from '@/lib/community/codex'
import { Card, muted } from './ui'

export default function EventList({ events, empty = 'There are no upcoming gatherings here right now. Please check back soon.' }: { events: ChurchEvent[]; empty?: string }) {
  if (!events.length) return <p style={muted}>{empty}</p>
  return (
    <>
      {events.map(e => (
        <Card key={e.id} style={{ marginBottom: 12 }}>
          <strong>{e.title}</strong>
          <div style={muted}>{fmtDay(e.start)} · {fmtTime(e.start)} to {fmtTime(e.end)} (Eastern)</div>
          <p style={{ margin: '6px 0 0' }}>{e.blurb}</p>
          <div style={muted}>{e.place}</div>
        </Card>
      ))}
    </>
  )
}

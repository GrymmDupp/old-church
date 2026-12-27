import { Card, muted, link, PURPLE } from './ui'
import { dayLabel, type CEvent } from '@/lib/community/events'
import { displayTitle, mealCopy } from '@/lib/community/gatherings'

export default function EventCards({ events, empty = 'No events listed.' }: { events: CEvent[]; empty?: string }) {
  if (!events.length) return <p style={muted}>{empty}</p>
  return (
    <>
      {events.map(e => (
        <Card key={e.id} style={{ marginBottom: 14, display: 'flex', gap: 16, padding: 0, overflow: 'hidden' }}>
          <div style={{ background: PURPLE, color: 'var(--fg)', padding: '14px 16px', minWidth: 92, textAlign: 'center' }}>
            <div style={{ fontSize: 13, textTransform: 'uppercase', letterSpacing: 1 }}>{new Date(e.date + 'T12:00:00').toLocaleDateString('en-US', { month: 'short' })}</div>
            <div style={{ fontSize: 34, lineHeight: 1.1, }}>{Number(e.date.slice(8))}</div>
            <div style={{ fontSize: 12 }}>{new Date(e.date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short' })}</div>
          </div>
          <div style={{ padding: '14px 16px 14px 0' }}>
            <a href={'/community/events/' + e.id} style={{ ...link, fontWeight: 700, fontSize: 18 }}>{displayTitle(e)}</a>
            <div style={muted}>
              {e.startLabel ? e.startLabel + (e.endLabel ? ' to ' + e.endLabel : '') + ' (Eastern)' : 'Time not published'}
              {e.pack?.time && e.conflicts.some(c => c.startsWith('Time')) ? ' · event pack says ' + e.pack.time.start + ' to ' + e.pack.time.end : ''}
            </div>
            <p style={{ margin: '6px 0 0' }}>{mealCopy(e, e.pack?.blurb || e.summary).slice(0, 260)}{(e.pack?.blurb || e.summary).length > 260 ? '…' : ''}</p>
            {e.pack && !e.media ? <div style={muted}>Event pack on file{e.pack.images.length ? ' · ' + e.pack.images.length + ' image' + (e.pack.images.length > 1 ? 's' : '') + ' in Drive' : ''}</div> : null}
            {e.media?.images.some(i => i.src) ? (
              <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                {e.media.images.filter(i => i.src).slice(0, 3).map(i => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={i.driveFileId} src={i.src!} alt="" width={96} height={64} loading="lazy" style={{ width: 96, height: 64, objectFit: 'cover', borderRadius: 'var(--radius)', border: '1px solid var(--line)' }} />
                ))}
              </div>
            ) : null}
          </div>
        </Card>
      ))}
    </>
  )
}
export { dayLabel }

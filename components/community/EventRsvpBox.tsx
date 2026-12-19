import { Card, btn, input, muted } from './ui'
import { saveRsvpAction, withdrawRsvpAction } from '@/app/community/(codex)/pagan-actions'
import type { EventRsvp, EventRsvpCount } from '@/lib/data/pagan-features'

export default function EventRsvpBox({
  eventId,
  isPast,
  count,
  mine,
  returnTo,
  feedback,
  error,
}: {
  eventId: string
  isPast: boolean
  count?: EventRsvpCount
  mine?: EventRsvp
  returnTo: string
  feedback?: string
  error?: string
}) {
  const going = count?.going ?? 0
  const interested = count?.interested ?? 0
  const guests = count?.guests ?? 0

  return (
    <Card style={{ borderColor: 'var(--accent)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 }}>
        <strong>Community RSVP</strong>
        <span style={muted}>
          {going} going{guests > 0 ? ` (+${guests} guest${guests === 1 ? '' : 's'})` : ''} · {interested} interested
        </span>
      </div>

      {isPast ? (
        <p style={{ ...muted, margin: '8px 0 0' }}>This gathering has passed — RSVPs are closed.</p>
      ) : (
        <form action={saveRsvpAction} style={{ display: 'grid', gap: 10, marginTop: 12 }}>
          <input type="hidden" name="eventId" value={eventId} />
          <input type="hidden" name="returnTo" value={returnTo} />

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 14 }}>
              Extra guests (0–10):
              <input
                type="number"
                name="guestCount"
                min={0}
                max={10}
                defaultValue={mine?.guestCount ?? 0}
                style={{ ...input, width: 72, padding: '6px 8px' }}
              />
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 14 }}>
              <input type="checkbox" name="shareName" defaultChecked={mine?.shareName ?? false} />
              Allow my display name on the attendee list
            </label>
          </div>

          <input
            name="note"
            defaultValue={mine?.note ?? ''}
            maxLength={500}
            placeholder="Optional note (potluck dish, accessibility needs)"
            style={input}
          />

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <button
              type="submit"
              name="status"
              value="going"
              style={{
                ...btn,
                background: mine?.status === 'going' ? 'var(--accent)' : 'var(--raised)',
                color: mine?.status === 'going' ? 'var(--bg)' : 'var(--ink)',
                border: '1px solid var(--accent)',
              }}
            >
              {mine?.status === 'going' ? '✓ Going (update)' : 'Going'}
            </button>
            <button
              type="submit"
              name="status"
              value="interested"
              style={{
                ...btn,
                background: mine?.status === 'interested' ? 'var(--accent)' : 'var(--surface)',
                color: mine?.status === 'interested' ? 'var(--bg)' : 'var(--ink)',
                border: '1px solid var(--line)',
              }}
            >
              {mine?.status === 'interested' ? '✓ Interested (update)' : 'Interested'}
            </button>
          </div>
        </form>
      )}

      {mine && !isPast ? (
        <form action={withdrawRsvpAction} style={{ marginTop: 10 }}>
          <input type="hidden" name="eventId" value={eventId} />
          <input type="hidden" name="returnTo" value={returnTo} />
          <button
            type="submit"
            style={{ background: 'none', border: 'none', padding: 0, color: 'var(--muted)', textDecoration: 'underline', cursor: 'pointer', fontSize: 13 }}
          >
            Withdraw my RSVP
          </button>
        </form>
      ) : null}

      {feedback === 'saved' ? <p style={{ color: 'var(--accent)', margin: '8px 0 0', fontSize: 14 }}>RSVP saved.</p> : null}
      {feedback === 'withdrawn' ? <p style={{ ...muted, margin: '8px 0 0', fontSize: 14 }}>RSVP withdrawn.</p> : null}
      {error ? <p style={{ color: 'var(--danger)', margin: '8px 0 0', fontSize: 14 }}>{error}</p> : null}
    </Card>
  )
}

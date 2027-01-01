import { Card, btn, input, muted } from './ui'
import { saveRsvpAction, withdrawRsvpAction } from '@/app/community/(codex)/pagan-actions'
import type { EventRsvp, EventRsvpCount } from '@/lib/data/pagan-features'

export default function JoinUsRsvp({
  eventId,
  isPast,
  count,
  mine,
  returnTo,
  feedback,
  error,
  capacity,
  rsvpOpen = true,
  waitlistEnabled = true,
}: {
  eventId: string
  isPast: boolean
  count?: EventRsvpCount
  mine?: EventRsvp
  returnTo: string
  feedback?: string
  error?: string
  capacity?: number | null
  rsvpOpen?: boolean
  waitlistEnabled?: boolean
}) {
  const going = count?.going ?? 0
  const maybe = count?.maybe ?? count?.interested ?? 0
  const waitlist = count?.waitlist ?? 0
  const guests = count?.guests ?? 0
  const headcount = going + guests
  const isFull = typeof capacity === 'number' && capacity > 0 && headcount >= capacity
  const status = mine?.status
  const isMaybe = status === 'interested' || status === 'maybe'
  const closed = isPast || !rsvpOpen

  return (
    <Card style={{ borderColor: 'var(--accent)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 }}>
        <strong>Will you join us?</strong>
        <span style={muted}>
          {going} going{guests > 0 ? ' (+' + guests + ' guest' + (guests === 1 ? '' : 's') + ')' : ''} · {maybe} maybe
          {waitlist > 0 ? ' · ' + waitlist + ' waitlist' : ''}
          {typeof capacity === 'number' && capacity > 0 ? ' · ' + headcount + '/' + capacity + ' spots' : ''}
        </span>
      </div>

      {closed ? (
        <p style={{ ...muted, margin: '8px 0 0' }}>
          {isPast ? 'This gathering has passed, so RSVPs are closed.' : 'RSVPs are currently closed for this gathering.'}
        </p>
      ) : (
        <>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 12 }}>
            <form action={saveRsvpAction}>
              <input type="hidden" name="eventId" value={eventId} />
              <input type="hidden" name="returnTo" value={returnTo} />
              <input type="hidden" name="guestCount" value={mine?.guestCount ?? 0} />
              {mine?.note ? <input type="hidden" name="note" value={mine.note} /> : null}
              {mine?.shareName ? <input type="hidden" name="shareName" value="on" /> : null}
              <button
                type="submit"
                name="status"
                value="going"
                aria-pressed={status === 'going' || status === 'waitlist'}
                disabled={isFull && !waitlistEnabled && status !== 'going'}
                style={{
                  ...btn,
                  background: status === 'going' || status === 'waitlist' ? 'var(--accent)' : 'var(--raised)',
                  color: status === 'going' || status === 'waitlist' ? 'var(--bg)' : 'var(--ink)',
                  border: '1px solid var(--accent)',
                }}
              >
                {status === 'going' ? 'Going' : status === 'waitlist' ? 'Waitlisted' : isFull && waitlistEnabled ? 'Join Waitlist' : 'Going'}
              </button>
            </form>
            <form action={saveRsvpAction}>
              <input type="hidden" name="eventId" value={eventId} />
              <input type="hidden" name="returnTo" value={returnTo} />
              <input type="hidden" name="guestCount" value={mine?.guestCount ?? 0} />
              {mine?.note ? <input type="hidden" name="note" value={mine.note} /> : null}
              {mine?.shareName ? <input type="hidden" name="shareName" value="on" /> : null}
              <button
                type="submit"
                name="status"
                value="interested"
                aria-pressed={isMaybe}
                style={{
                  ...btn,
                  background: isMaybe ? 'var(--accent)' : 'var(--surface)',
                  color: isMaybe ? 'var(--bg)' : 'var(--ink)',
                  border: '1px solid var(--line)',
                }}
              >
                Maybe
              </button>
            </form>
            <form action={withdrawRsvpAction}>
              <input type="hidden" name="eventId" value={eventId} />
              <input type="hidden" name="returnTo" value={returnTo} />
              <button
                type="submit"
                aria-pressed={!status}
                style={{
                  ...btn,
                  background: !status ? 'var(--raised)' : 'transparent',
                  color: 'var(--fg)',
                  border: '1px solid var(--line)',
                }}
              >
                Can’t make it
              </button>
            </form>
          </div>

          <details style={{ marginTop: 12 }}>
            <summary style={{ cursor: 'pointer', color: 'var(--accent)' }}>More options</summary>
            {!status ? <p style={{ ...muted, marginTop: 10 }}>Choose Going or Maybe first, then you can add guests, a note, or your name.</p> : (
            <form action={saveRsvpAction} style={{ display: 'grid', gap: 10, marginTop: 10 }}>
              <input type="hidden" name="eventId" value={eventId} />
              <input type="hidden" name="returnTo" value={returnTo} />
              <input type="hidden" name="status" value={status === 'maybe' ? 'interested' : status} />
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 14 }}>
                Extra guests (0–10):
                <input type="number" name="guestCount" min={0} max={10} defaultValue={mine?.guestCount ?? 0} style={{ ...input, width: 72, padding: '6px 8px' }} />
              </label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 14 }}>
                <input type="checkbox" name="shareName" defaultChecked={mine?.shareName ?? false} />
                Allow my display name on the attendee list
              </label>
              <input name="note" defaultValue={mine?.note ?? ''} maxLength={500} placeholder="Optional note, such as a potluck dish or accessibility needs" style={input} />
              <button type="submit" style={{ ...btn, justifySelf: 'start' }}>Save these options</button>
            </form>
            )}
          </details>
        </>
      )}

      {feedback === 'saved' ? <p style={{ color: 'var(--accent)', margin: '8px 0 0', fontSize: 14 }}>Your RSVP is saved. Thank you.</p> : null}
      {feedback === 'waitlisted' ? <p style={{ color: 'var(--warn)', margin: '8px 0 0', fontSize: 14 }}>This gathering is full, so we’ve added you to the waitlist.</p> : null}
      {feedback === 'withdrawn' ? <p style={{ ...muted, margin: '8px 0 0', fontSize: 14 }}>We’ve noted that you can’t make it.</p> : null}
      {error ? <p style={{ color: 'var(--danger)', margin: '8px 0 0', fontSize: 14 }}>{error}</p> : null}
    </Card>
  )
}

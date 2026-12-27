import { saveRsvpAction, withdrawRsvpAction } from '@/app/community/(codex)/pagan-actions'
import type { EventRsvp, EventRsvpCount } from '@/lib/data/pagan-features'

// Going / Maybe / Not Going controls shown on each upcoming gathering card.
// Legacy 'interested' rows are counted and displayed as Maybe.
export default function GatheringRsvp({
  eventId, count, mine, returnTo, capacity, rsvpOpen = true, waitlistEnabled = true,
}: {
  eventId: string
  count?: EventRsvpCount
  mine?: EventRsvp
  returnTo: string
  capacity?: number | null
  rsvpOpen?: boolean
  waitlistEnabled?: boolean
}) {
  const going = count?.going ?? 0
  const guests = count?.guests ?? 0
  const headcount = going + guests
  const maybe = count?.maybe ?? count?.interested ?? 0
  const waitlist = count?.waitlist ?? 0
  const status = mine?.status
  const isMaybe = status === 'interested' || status === 'maybe'
  const isFull = typeof capacity === 'number' && capacity > 0 && headcount >= capacity
  const spotsLeft = typeof capacity === 'number' && capacity > 0 ? Math.max(0, capacity - headcount) : null

  return (
    <div className="gx-rsvp">
      <div className="gx-counts" aria-live="polite">
        <span><strong>{headcount}</strong> going</span>
        <span className="gx-dot" aria-hidden="true">·</span>
        <span><strong>{maybe}</strong> maybe</span>
        {waitlist > 0 ? (
          <>
            <span className="gx-dot" aria-hidden="true">·</span>
            <span><strong>{waitlist}</strong> waitlist</span>
          </>
        ) : null}
        {spotsLeft !== null ? (
          <>
            <span className="gx-dot" aria-hidden="true">·</span>
            <span>{isFull ? (waitlistEnabled ? 'Full (waitlist open)' : 'Full') : `${spotsLeft} of ${capacity} left`}</span>
          </>
        ) : null}
        {status ? (
          <span className="gx-mine">
            You: {status === 'going' ? 'Going' : status === 'waitlist' ? 'Waitlisted' : 'Maybe'}
          </span>
        ) : null}
      </div>
      {!rsvpOpen ? (
        <p style={{ fontSize: 13, color: 'var(--muted)', margin: '6px 0 0' }}>RSVPs are closed for this gathering.</p>
      ) : (
        <div className="gx-rsvp-buttons">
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
              className={'gx-btn gx-btn-going' + (status === 'going' || status === 'waitlist' ? ' is-on' : '')}
            >
              {status === 'going' ? '✓ Going' : status === 'waitlist' ? '✓ Waitlisted' : isFull && waitlistEnabled ? 'Join Waitlist' : 'Going'}
            </button>
          </form>
          <form action={saveRsvpAction}>
            <input type="hidden" name="eventId" value={eventId} />
            <input type="hidden" name="returnTo" value={returnTo} />
            <input type="hidden" name="guestCount" value={mine?.guestCount ?? 0} />
            {mine?.note ? <input type="hidden" name="note" value={mine.note} /> : null}
            {mine?.shareName ? <input type="hidden" name="shareName" value="on" /> : null}
            <button type="submit" name="status" value="interested" aria-pressed={isMaybe} className={'gx-btn gx-btn-interested' + (isMaybe ? ' is-on' : '')}>
              {isMaybe ? '★ Maybe' : 'Maybe'}
            </button>
          </form>
          <form action={withdrawRsvpAction}>
            <input type="hidden" name="eventId" value={eventId} />
            <input type="hidden" name="returnTo" value={returnTo} />
            <button type="submit" aria-pressed={!status} className={'gx-btn gx-btn-not' + (!status ? ' is-idle' : '')}>Not Going</button>
          </form>
        </div>
      )}
    </div>
  )
}

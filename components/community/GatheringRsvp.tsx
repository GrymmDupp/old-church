import { saveRsvpAction, withdrawRsvpAction } from '@/app/community/(codex)/pagan-actions'
import type { EventRsvp, EventRsvpCount } from '@/lib/data/pagan-features'

// Going / Interested / Not Going controls shown on each upcoming gathering card.
// "Not Going" withdraws the member's RSVP (the RSVP table stores going | interested).
export default function GatheringRsvp({
  eventId, count, mine, returnTo,
}: { eventId: string; count?: EventRsvpCount; mine?: EventRsvp; returnTo: string }) {
  const going = count?.going ?? 0
  const guests = count?.guests ?? 0
  const interested = count?.interested ?? 0
  const status = mine?.status
  return (
    <div className="gx-rsvp">
      <div className="gx-counts" aria-live="polite">
        <span><strong>{going + guests}</strong> going</span>
        <span className="gx-dot" aria-hidden="true">·</span>
        <span><strong>{interested}</strong> interested</span>
        {status ? <span className="gx-mine">You: {status === 'going' ? 'Going' : 'Interested'}</span> : null}
      </div>
      <div className="gx-rsvp-buttons">
        <form action={saveRsvpAction}>
          <input type="hidden" name="eventId" value={eventId} />
          <input type="hidden" name="returnTo" value={returnTo} />
          <input type="hidden" name="guestCount" value={mine?.guestCount ?? 0} />
          {mine?.note ? <input type="hidden" name="note" value={mine.note} /> : null}
          {mine?.shareName ? <input type="hidden" name="shareName" value="on" /> : null}
          <button type="submit" name="status" value="going" aria-pressed={status === 'going'} className={'gx-btn gx-btn-going' + (status === 'going' ? ' is-on' : '')}>
            {status === 'going' ? '✓ Going' : 'Going'}
          </button>
        </form>
        <form action={saveRsvpAction}>
          <input type="hidden" name="eventId" value={eventId} />
          <input type="hidden" name="returnTo" value={returnTo} />
          <input type="hidden" name="guestCount" value={mine?.guestCount ?? 0} />
          {mine?.note ? <input type="hidden" name="note" value={mine.note} /> : null}
          {mine?.shareName ? <input type="hidden" name="shareName" value="on" /> : null}
          <button type="submit" name="status" value="interested" aria-pressed={status === 'interested'} className={'gx-btn gx-btn-interested' + (status === 'interested' ? ' is-on' : '')}>
            {status === 'interested' ? '★ Interested' : 'Interested'}
          </button>
        </form>
        <form action={withdrawRsvpAction}>
          <input type="hidden" name="eventId" value={eventId} />
          <input type="hidden" name="returnTo" value={returnTo} />
          <button type="submit" aria-pressed={!status} className={'gx-btn gx-btn-not' + (!status ? ' is-idle' : '')}>Not Going</button>
        </form>
      </div>
    </div>
  )
}

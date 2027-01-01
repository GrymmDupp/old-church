import { Card, H2, muted, input, btn } from './ui'
import { addPotluckDishAction, updatePotluckDishAction, removePotluckDishAction } from '@/app/community/(codex)/potluck-actions'
import { DISH_CATEGORIES, dishCategoryLabel, type PotluckDish } from '@/lib/data/potluck'

// "What I'm Bringing to the Table": potluck dish sign-up shown with the RSVP on potluck gatherings.
export default function PotluckDishes({
  eventId, dishes, unavailable, isPast, feedback, error,
}: {
  eventId: string
  dishes: PotluckDish[]
  unavailable: boolean
  isPast: boolean
  feedback?: string
  error?: string
}) {
  const returnTo = '/community/events/' + eventId + '#potluck'
  const mine = dishes.filter(d => d.isMine)
  const selectStyle = { ...input, width: 'auto', minWidth: 120 }
  return (
    <section id="potluck" aria-labelledby="potluck-heading" style={{ margin: '18px 0' }}>
      <H2><span id="potluck-heading">What I&rsquo;m Bringing to the Table</span></H2>
      <Card style={{ borderColor: '#d4a496' }}>
        <p style={{ ...muted, marginTop: 0 }}>
          This gathering is a potluck. Add the dish you plan to bring so everyone can see what is coming to the table. Bringing nothing is always welcome too.
        </p>
        {feedback === 'added' ? <p role="status" style={{ color: 'var(--accent)' }}>Your dish is on the list. Thank you!</p> : null}
        {feedback === 'updated' ? <p role="status" style={{ color: 'var(--accent)' }}>Your dish was updated.</p> : null}
        {feedback === 'removed' ? <p role="status" style={{ color: 'var(--accent)' }}>Your dish was removed from the list.</p> : null}
        {error ? <p role="alert" style={{ color: 'var(--danger)' }}>{error}</p> : null}
        {unavailable ? (
          <p style={muted}>The potluck dish sign-up is not open yet. Please check back soon.</p>
        ) : dishes.length === 0 ? (
          <p style={muted}>No one has added a dish to the potluck yet. You’re welcome to be the first!</p>
        ) : (
          <ul style={{ listStyle: 'none', padding: 0, margin: '8px 0 14px', display: 'grid', gap: 8 }}>
            {dishes.map(d => (
              <li key={d.id} style={{ border: '1px solid var(--line)', borderRadius: 'var(--radius)', padding: '10px 12px', background: 'var(--surface)' }}>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'baseline' }}>
                  <strong>{d.dishName}</strong>
                  <span style={{ fontSize: 13, border: '1px solid #d4a496', color: '#8f5b52', borderRadius: 999, padding: '1px 9px' }}>{dishCategoryLabel(d.category)}</span>
                  <span style={muted}>brought by {d.isMine ? 'you' : d.displayName}</span>
                </div>
                {d.dietaryNote ? <div style={muted}>Dietary note: {d.dietaryNote}</div> : null}
                {d.isMine && !isPast ? (
                  <details style={{ marginTop: 6 }}>
                    <summary style={{ cursor: 'pointer', color: 'var(--accent)', fontSize: 14 }}>Edit or remove my dish</summary>
                    <form action={updatePotluckDishAction} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 8 }}>
                      <input type="hidden" name="id" value={d.id} />
                      <input type="hidden" name="eventId" value={eventId} />
                      <input type="hidden" name="returnTo" value={returnTo} />
                      <input name="dishName" defaultValue={d.dishName} maxLength={120} required aria-label="Dish name" style={{ ...input, width: 'auto', flex: '1 1 180px' }} />
                      <select name="category" defaultValue={d.category} aria-label="Dish category" style={selectStyle}>
                        {DISH_CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                      </select>
                      <input name="dietaryNote" defaultValue={d.dietaryNote ?? ''} maxLength={200} placeholder="Dietary note (optional)" aria-label="Dietary note" style={{ ...input, width: 'auto', flex: '1 1 180px' }} />
                      <button type="submit" style={btn}>Save</button>
                    </form>
                    <form action={removePotluckDishAction} style={{ marginTop: 8 }}>
                      <input type="hidden" name="id" value={d.id} />
                      <input type="hidden" name="eventId" value={eventId} />
                      <input type="hidden" name="returnTo" value={returnTo} />
                      <button type="submit" style={{ ...btn, background: 'transparent', color: 'var(--danger)', border: '1px solid var(--danger)' }}>Remove my dish</button>
                    </form>
                  </details>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        {!isPast && !unavailable ? (
          <form action={addPotluckDishAction} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', borderTop: '1px solid var(--line)', paddingTop: 12 }}>
            <input type="hidden" name="eventId" value={eventId} />
            <input type="hidden" name="returnTo" value={returnTo} />
            <input name="dishName" maxLength={120} required placeholder={mine.length ? 'Add another dish' : 'What are you bringing?'} aria-label="Dish name" style={{ ...input, width: 'auto', flex: '1 1 200px' }} />
            <select name="category" defaultValue="main" aria-label="Dish category" style={selectStyle}>
              {DISH_CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
            <input name="dietaryNote" maxLength={200} placeholder="Dietary note (optional)" aria-label="Dietary note" style={{ ...input, width: 'auto', flex: '1 1 180px' }} />
            <button type="submit" style={btn}>Add my dish</button>
          </form>
        ) : isPast ? <p style={muted}>This gathering has passed, so the dish list is closed.</p> : null}
      </Card>
    </section>
  )
}

import { checkAdmin } from '@/lib/data/admin'
import { AdminDenied, DemoBanner } from '../AdminGate'
import { adminListPotluckDishes, dishCategoryLabel } from '@/lib/data/potluck'
import { CEVENTS, dayLabel, todayDate } from '@/lib/community/events'
import { displayTitle, isPotluckGathering } from '@/lib/community/gatherings'
import { dataSource } from '@/lib/data/source'

export const dynamic = 'force-dynamic'

// Office view of the potluck dish sign-ups ("What I'm Bringing to the Table") for Gussy & Grymm.
export default async function AdminEvents() {
  const admin = await checkAdmin()
  if (!admin.ok) return <AdminDenied check={admin} />
  const { dishes, unavailable } = await adminListPotluckDishes()
  const today = todayDate()
  const potlucks = CEVENTS.filter(isPotluckGathering).filter(e => e.date >= today || dishes.some(d => d.eventId === e.id))
  const th: React.CSSProperties = { textAlign: 'left', padding: 8, borderBottom: '1px solid var(--line)', verticalAlign: 'top' }
  return (
    <main style={{ maxWidth: 1000, margin: '0 auto', padding: '28px 20px 60px', color: 'var(--fg)' }}>
      <p><a href="/admin" style={{ color: 'var(--accent)' }}>← Owner area</a></p>
      <h1>Gatherings &amp; potluck dishes</h1>
      <DemoBanner show={dataSource() === 'mock'} />
      <p style={{ color: 'var(--muted)' }}>
        What members are bringing to the table, from the &ldquo;What I&rsquo;m Bringing to the Table&rdquo; sign-up on each potluck gathering
        (every Soul Care Sunday Brunch and Supper, and every Ceremony Day feast).
      </p>
      {unavailable ? (
        <div style={{ border: '1px solid var(--line)', background: 'var(--surface)', borderRadius: 'var(--radius)', padding: 14 }}>
          The potluck dish list is not available yet. It opens once the <code>community_event_potluck_dishes</code> table is added to the database.
        </div>
      ) : null}
      {potlucks.length === 0 ? <p>No upcoming potluck gatherings are on the calendar.</p> : null}
      {potlucks.map(e => {
        const list = dishes.filter(d => d.eventId === e.id)
        return (
          <section key={e.id} style={{ border: '1px solid #d4a496', background: 'var(--surface)', borderRadius: 'var(--radius)', padding: 14, marginBottom: 14 }}>
            <h2 style={{ margin: '0 0 4px', color: 'var(--accent)', fontSize: 20 }}>{displayTitle(e)}</h2>
            <p style={{ margin: '0 0 8px', color: 'var(--muted)', fontSize: 14 }}>
              {dayLabel(e.date)}{e.startLabel ? ' · ' + e.startLabel + (e.endLabel ? ' – ' + e.endLabel : '') + ' ET' : ''} · {list.length} dish{list.length === 1 ? '' : 'es'} · <a href={'/community/events/' + e.id + '#potluck'} style={{ color: 'var(--accent)' }}>Open gathering</a>
            </p>
            {list.length === 0 ? <p style={{ margin: 0, color: 'var(--muted)' }}>No dishes signed up yet.</p> : (
              <table style={{ borderCollapse: 'collapse', width: '100%' }}>
                <thead><tr><th style={th}>Dish</th><th style={th}>Category</th><th style={th}>Dietary note</th><th style={th}>Member</th></tr></thead>
                <tbody>
                  {list.map(d => (
                    <tr key={d.id}><td style={th}>{d.dishName}</td><td style={th}>{dishCategoryLabel(d.category)}</td><td style={th}>{d.dietaryNote ?? ''}</td><td style={th}>{d.displayName}</td></tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        )
      })}
    </main>
  )
}

import './office-events.css'
import { checkOfficeAccess } from '@/lib/data/admin'
import { AdminDenied, DemoBanner } from '../AdminGate'
import { listOfficeDashboardData } from '@/lib/data/office-events'
import OfficeEventsClient from '@/components/admin/OfficeEventsClient'
import { adminListPotluckDishes, dishCategoryLabel } from '@/lib/data/potluck'
import { CEVENTS, dayLabel, todayDate } from '@/lib/community/events'
import { displayTitle, isPotluckGathering } from '@/lib/community/gatherings'

export const dynamic = 'force-dynamic'

export default async function AdminEventsPage() {
  const admin = await checkOfficeAccess()
  if (!admin.ok) return <AdminDenied check={admin} />
  const [data, potluck] = await Promise.all([listOfficeDashboardData(), adminListPotluckDishes()])
  const { dishes, unavailable } = potluck
  const today = todayDate()
  const potlucks = CEVENTS.filter(isPotluckGathering).filter(e => e.date >= today || dishes.some(d => d.eventId === e.id))
  const th: React.CSSProperties = { textAlign: 'left', padding: 8, borderBottom: '1px solid rgba(212,164,150,.35)', verticalAlign: 'top' }

  return (
    <main>
      <DemoBanner show={admin.demo} />
      <OfficeEventsClient
        events={data.events}
        venueBusyDates={data.venueBusyDates}
        lastSync={data.lastSync}
        migrationPending={data.migrationPending}
        today={data.today}
      />

      {/* "What I'm Bringing to the Table": potluck dish sign-ups, shown right inside the Office Event Dashboard. */}
      <section id="potluck-dishes" className="oe-panel" style={{ maxWidth: 1100, margin: '24px auto 48px', padding: '0 16px' }} aria-labelledby="potluck-dishes-title">
        <h2 id="potluck-dishes-title">What I&rsquo;m Bringing to the Table</h2>
        <p style={{ color: '#cbbdd0' }}>
          Potluck dishes members signed up to bring (every Soul Care Sunday Brunch and Supper, and every Ceremony Day feast).
          {' '}{dishes.length} dish{dishes.length === 1 ? '' : 'es'} signed up in total.
        </p>
        {unavailable ? (
          <p>The potluck dish list is not available yet. It opens once the <code>community_event_potluck_dishes</code> table is added to the database.</p>
        ) : null}
        {potlucks.length === 0 ? <p>No upcoming potluck gatherings are on the calendar.</p> : null}
        {potlucks.map(e => {
          const list = dishes.filter(d => d.eventId === e.id)
          const inDashboard = data.events.some(o => o.id === e.id)
          return (
            <div key={e.id} style={{ border: '1px solid rgba(212,164,150,.4)', borderRadius: 12, padding: 14, marginBottom: 14 }}>
              <h3 style={{ margin: '0 0 4px' }}>{displayTitle(e)}</h3>
              <p style={{ margin: '0 0 8px', fontSize: 14, color: '#cbbdd0' }}>
                {dayLabel(e.date)}{e.startLabel ? ' · ' + e.startLabel + (e.endLabel ? ' – ' + e.endLabel : '') + ' ET' : ''} · {list.length} dish{list.length === 1 ? '' : 'es'}
                {inDashboard ? <> · <a href={'/admin/events/' + e.id + '#potluck-dishes'}>Open in dashboard</a></> : null}
                {' · '}<a href={'/community/events/' + e.id + '#potluck'}>Open gathering</a>
              </p>
              {list.length === 0 ? <p style={{ margin: 0 }}>No dishes signed up yet.</p> : (
                <table style={{ borderCollapse: 'collapse', width: '100%' }}>
                  <thead><tr><th style={th}>Dish</th><th style={th}>Category</th><th style={th}>Dietary note</th><th style={th}>Member</th></tr></thead>
                  <tbody>
                    {list.map(d => (
                      <tr key={d.id}><td style={th}>{d.dishName}</td><td style={th}>{dishCategoryLabel(d.category)}</td><td style={th}>{d.dietaryNote ?? ''}</td><td style={th}>{d.displayName}</td></tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )
        })}
      </section>
    </main>
  )
}

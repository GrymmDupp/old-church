import '../office-events.css'
import { notFound } from 'next/navigation'
import { checkOfficeAccess } from '@/lib/data/admin'
import { AdminDenied, DemoBanner } from '../../AdminGate'
import { getOfficeEventDetail } from '@/lib/data/office-events'
import OfficeEventDetailClient from '@/components/admin/OfficeEventDetailClient'
import { adminListPotluckDishes, dishCategoryLabel } from '@/lib/data/potluck'
import { displayTitle, isPotluckGathering } from '@/lib/community/gatherings'

export const dynamic = 'force-dynamic'

export default async function AdminEventDetailPage({ params }: { params: { id: string } }) {
  const admin = await checkOfficeAccess()
  if (!admin.ok) return <AdminDenied check={admin} />
  const detail = await getOfficeEventDetail(params.id)
  if (!detail.event) notFound()
  const potluck = isPotluckGathering(detail.event)
  const potluckList = potluck ? await adminListPotluckDishes() : { dishes: [], unavailable: false }
  const dishes = potluckList.dishes.filter(d => d.eventId === detail.event!.id)
  const th: React.CSSProperties = { textAlign: 'left', padding: 8, borderBottom: '1px solid rgba(212,164,150,.35)', verticalAlign: 'top' }

  return (
    <main>
      <DemoBanner show={admin.demo} />
      <OfficeEventDetailClient
        event={detail.event}
        initialNotes={detail.notes}
        initialAttendees={detail.attendees}
        venueBusyForDate={detail.venueBusyForDate}
        guildPosts={detail.guildPosts}
        migrationPending={detail.migrationPending}
      />
      {potluck ? (
        <section id="potluck-dishes" className="oe-panel" style={{ maxWidth: 1100, margin: '0 auto 48px' }} aria-labelledby="potluck-dishes-title">
          <h2 id="potluck-dishes-title">What I&rsquo;m Bringing to the Table</h2>
          <p style={{ color: '#cbbdd0' }}>
            {displayTitle(detail.event)} · {dishes.length} dish{dishes.length === 1 ? '' : 'es'} signed up
            {' · '}<a href={'/community/events/' + detail.event.id + '#potluck'}>Open gathering</a>
          </p>
          {potluckList.unavailable ? (
            <p>The potluck dish list is not available yet. It opens once the <code>community_event_potluck_dishes</code> table is added to the database.</p>
          ) : dishes.length === 0 ? <p style={{ margin: 0 }}>No dishes signed up yet.</p> : (
            <table style={{ borderCollapse: 'collapse', width: '100%' }}>
              <thead><tr><th style={th}>Dish</th><th style={th}>Category</th><th style={th}>Dietary note</th><th style={th}>Member</th></tr></thead>
              <tbody>
                {dishes.map(d => (
                  <tr key={d.id}><td style={th}>{d.dishName}</td><td style={th}>{dishCategoryLabel(d.category)}</td><td style={th}>{d.dietaryNote ?? ''}</td><td style={th}>{d.displayName}</td></tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      ) : null}
    </main>
  )
}

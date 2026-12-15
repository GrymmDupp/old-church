import { getGuestShare } from '@/lib/data/shares'
import UploadForm from './UploadForm'
import PlaceholderNote from '@/components/venue/Placeholder'
import { VENUE, PLACEHOLDERS } from '@/lib/venue'

export const dynamic = 'force-dynamic'

function InvalidLink() {
  return (
    <main style={{ fontFamily: 'Georgia, serif', maxWidth: 600, margin: '60px auto', padding: 20, color: '#2c1810', textAlign: 'center' }}>
      <h1 style={{ color: '#4a1942' }}>This link isn’t available</h1>
      <p>The guest link may have expired or been turned off. Please check with the couple.</p>
    </main>
  )
}

export default async function GuestView({ params }: { params: { token: string } }) {
  const share = await getGuestShare(params.token)
  if (!share) return <InvalidLink />

  return (
    <main style={{ fontFamily: 'Georgia, serif', maxWidth: 800, margin: '0 auto', padding: '40px 20px', color: '#2c1810', background: '#faf8f5', minHeight: '100vh' }}>
      <header style={{ textAlign: 'center', marginBottom: 40 }}>
        <h1 style={{ color: '#4a1942', margin: 0 }}>Welcome to The Old Church</h1>
        <p>with the Purple Door · Horton, Michigan</p>
        <p style={{ fontSize: 18 }}>{share.coupleNames}{share.eventDate ? ' · ' + share.eventDate : ''}{share.ceremonyTime ? ' · ' + share.ceremonyTime : ''}</p>
      </header>

      <section style={{ background: '#fff', padding: 24, borderRadius: 8, marginBottom: 24, border: '1px solid #e8e0d8' }}>
        <h2 style={{ color: '#4a1942', marginTop: 0 }}>Venue Info</h2>
        <p style={{ margin: '0 0 6px' }}><strong>Address:</strong> {VENUE.address} · <a href={VENUE.mapUrl} target="_blank" rel="noreferrer" style={{ color: '#4a1942' }}>Open in Maps</a></p>
        <p style={{ margin: '0 0 6px' }}><strong>Where:</strong> {VENUE.name}</p>
        <PlaceholderNote p={PLACEHOLDERS.parking} />
        <PlaceholderNote p={PLACEHOLDERS.rules} />
        <PlaceholderNote p={PLACEHOLDERS.arrival} />
      </section>

      <section style={{ background: '#fff', padding: 24, borderRadius: 8, marginBottom: 24, border: '1px solid #e8e0d8' }}>
        <h2 style={{ color: '#4a1942', marginTop: 0 }}>Share Your Photos</h2>
        <UploadForm token={params.token} />
        {share.uploads.length > 0 && (
          <div style={{ marginTop: 16 }}>
            <strong>Shared photos:</strong>
            <ul>{share.uploads.map(u => <li key={u.id}>{u.uploaderName || 'Guest'}: {u.caption || 'photo'}{u.photoUrl && <> · <a href={u.photoUrl} target="_blank" style={{ color: '#4a1942' }}>view</a></>}</li>)}</ul>
          </div>
        )}
      </section>

      <p style={{ textAlign: 'center', fontSize: 14, color: '#666' }}>
        Shared for guests of the couple. Photos go to their private album, and only the couple and the church can see them. Questions: {VENUE.contactEmail}.
      </p>
    </main>
  )
}

import { checkAdmin } from '@/lib/data/admin'
import { listAudioPractices } from '@/lib/data/audio-practices'
import { AdminDenied, DemoBanner } from '../AdminGate'
import AudioAdminClient from '@/components/admin/AudioAdminClient'
import { dataSource } from '@/lib/data/source'

export const dynamic = 'force-dynamic'

export default async function AdminAudioPage() {
  const admin = await checkAdmin()
  if (!admin.ok) return <AdminDenied check={admin} />
  const items = await listAudioPractices({ includeDraftsForAdmin: true })

  return (
    <main style={{ maxWidth: 1000, margin: '32px auto', padding: 20, color: 'var(--fg)' }}>
      <a href="/admin" style={{ color: 'var(--accent)' }}>← Owner area</a>
      <h1>Audio Practices Library (Admin)</h1>
      <DemoBanner show={dataSource() === 'mock'} />
      <p style={{ color: 'var(--muted)' }}>
        Upload and publish human-recorded meditations, chants, grounding breathwork, and Soul Care audio for community members. Stored in the private <code>audio-practices</code> bucket (community members &amp; admins only).
      </p>
      <AudioAdminClient initialItems={items} />
    </main>
  )
}

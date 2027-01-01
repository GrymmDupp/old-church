import { page, H1, muted, link } from '@/components/community/ui'
import { listAudioPractices } from '@/lib/data/audio-practices'
import AudioPracticesClient from '@/components/community/AudioPracticesClient'

export const dynamic = 'force-dynamic'

export default async function CommunityAudioLibraryPage() {
  const items = await listAudioPractices()

  return (
    <main style={page}>
      <p style={muted}>
        <a href="/community" style={link}>Community Home</a> / Audio Practices
      </p>
      <H1>Human-Recorded Audio Practices</H1>
      <p style={muted}>
        Guided meditations, grounding breathwork, chants, and Soul Care recordings made by real people — Gussy, Grymm, and Purple Door guild contributors. Never AI voices.
      </p>

      <AudioPracticesClient initialItems={items} />
    </main>
  )
}

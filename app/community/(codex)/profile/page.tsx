import { page, H1, muted, link } from '@/components/community/ui'
import { getMyProfile } from '@/lib/data/social'
import ProfileEditorClient from '@/components/community/social/ProfileEditorClient'

export const dynamic = 'force-dynamic'

export default async function ProfileSettingsPage() {
  const me = await getMyProfile()

  return (
    <main style={page}>
      <p style={muted}>
        <a href="/community" style={link}>Community Home</a> / My Profile
      </p>
      <H1>My Profile &amp; Privacy</H1>
      <p style={muted}>
        Choose how you appear to fellow signed-in community members. Your email address is never shared with other members.
      </p>
      <ProfileEditorClient initial={me} />
    </main>
  )
}

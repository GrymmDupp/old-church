import { ChatSeen } from '@/components/community/ChatHubClient'
import { page, H1, muted, link } from '@/components/community/ui'
import { getViewer } from '@/lib/data/community'
import { getMyProfile, listHearthPosts } from '@/lib/data/social'
import HearthFeedClient from '@/components/community/social/HearthFeedClient'

export const dynamic = 'force-dynamic'

export default async function HearthPage({ searchParams }: { searchParams?: { guild?: string; wheel?: string } }) {
  const v = await getViewer()
  const [me, posts] = await Promise.all([
    getMyProfile(),
    listHearthPosts({
      guildSlug: searchParams?.guild || null,
      wheelTag: searchParams?.wheel || null,
      limit: 50,
    }),
  ])
  const currentUserId = v.kind === 'member' ? v.userId : null
  const isAdmin = v.kind === 'member' && v.role === 'admin'

  return (
    <main style={page}>
      <p style={muted}>
        <a href="/community" style={link}>Community Home</a> / The Hearth
      </p>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 10 }}>
        <H1>The Hearth</H1>
        {!searchParams?.guild && !searchParams?.wheel && <ChatSeen userId={v.kind === 'member' ? v.userId : 'mock-community-user'} room="hearth" />}
        <div style={{ display: 'flex', gap: 12, fontSize: 13 }}>
          <a href="/community/members" style={link}>Member Directory</a>
          <a href="/community/profile" style={link}>My Profile</a>
        </div>
      </div>
      <p style={muted}>
        Pull up a chair with your Purple Door neighbors — share garden updates, crafts, altar moments, questions, and wheel-of-the-year reflections.
        Your Book of Shadows and Foraging Log stay private unless you explicitly choose to share.
      </p>
      <HearthFeedClient
        initialPosts={posts}
        currentUserId={currentUserId}
        isAdmin={isAdmin}
        isMuted={Boolean(me?.isMuted)}
        showFilters
      />
    </main>
  )
}

import { notFound } from 'next/navigation'
import { page, H1, H2, Card, muted, link } from '@/components/community/ui'
import { getViewer } from '@/lib/data/community'
import {
  getMemberProfileByHandle,
  getMemberPublicBadges,
  getMemberPublicGuilds,
  getMyProfile,
  isBlockedByMe,
  listHearthPosts,
} from '@/lib/data/social'
import { guildPostGuildName } from '@/lib/community/guild-posts'
import { memberHandle, memberLabel } from '@/lib/community/social'
import HearthFeedClient from '@/components/community/social/HearthFeedClient'
import MemberActionsClient from '@/components/community/social/MemberActionsClient'

export const dynamic = 'force-dynamic'

export default async function MemberProfilePage({ params }: { params: { handle: string } }) {
  const decoded = decodeURIComponent(params.handle)
  const profile = await getMemberProfileByHandle(decoded)
  if (!profile) notFound()

  const v = await getViewer()
  const currentUserId = v.kind === 'member' ? v.userId : null
  const isMe = currentUserId === profile.userId
  const isAdmin = v.kind === 'member' && v.role === 'admin'

  const [me, guilds, badges, posts, blocked] = await Promise.all([
    getMyProfile(),
    getMemberPublicGuilds(profile.userId),
    getMemberPublicBadges(profile.userId),
    listHearthPosts({ authorId: profile.userId, limit: 20 }),
    !isMe ? isBlockedByMe(profile.userId) : Promise.resolve(false),
  ])

  return (
    <main style={page}>
      <p style={muted}>
        <a href="/community/members" style={link}>Member Directory</a> / {memberLabel(profile)}
      </p>

      <Card style={{ display: 'grid', gap: 14, background: '#2a1531', borderColor: 'rgba(212, 164, 150, 0.35)' }}>
        <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
          <span style={{ width: 64, height: 64, borderRadius: 999, background: '#36203e', border: '1px solid #d4a496', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 32 }} aria-hidden="true">
            {profile.avatarSigil || '🕯️'}
          </span>
          <div style={{ flex: '1 1 220px' }}>
            <H1>{memberLabel(profile)}</H1>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, color: '#d4a496', fontSize: 14, marginTop: 2 }}>
              {memberHandle(profile) && <span>{memberHandle(profile)}</span>}
              {profile.usdaZone && <span>· Zone {profile.usdaZone}</span>}
            </div>
          </div>
          {isMe && (
            <a href="/community/profile" style={{ ...link, fontSize: 14, border: '1px solid rgba(212,164,150,0.45)', borderRadius: 8, padding: '6px 12px' }}>
              Edit profile
            </a>
          )}
        </div>

        {profile.bio && (
          <p style={{ margin: 0, color: '#fcf4f3', fontSize: 15, lineHeight: 1.55, whiteSpace: 'pre-wrap' }}>{profile.bio}</p>
        )}

        {!isMe && currentUserId && (
          <MemberActionsClient
            otherUserId={profile.userId}
            otherAllowsDms={profile.allowDms}
            meAllowsDms={Boolean(me?.allowDms)}
            initialBlocked={blocked}
          />
        )}
      </Card>

      {guilds.length > 0 && (
        <section>
          <H2>Joined Guilds</H2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {guilds.map(g => (
              <a
                key={g.guildId}
                href={'/community/guilds/' + g.guildId}
                style={{ padding: '6px 12px', borderRadius: 999, background: '#2a1531', border: '1px solid rgba(212, 164, 150, 0.35)', color: '#fcf4f3', textDecoration: 'none', fontSize: 13 }}
              >
                {guildPostGuildName(g.guildId)} Guild · {g.rank}
              </a>
            ))}
          </div>
        </section>
      )}

      {badges.length > 0 && (
        <section>
          <H2>Earned Badges</H2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {badges.map(b => (
              <span
                key={b.badgeId + (b.guildSlug ?? '')}
                style={{ padding: '5px 11px', borderRadius: 999, background: 'rgba(143, 91, 82, 0.28)', border: '1px solid #d4a496', color: '#fcf4f3', fontSize: 12 }}
              >
                {b.badgeId.replace(/[-_]/g, ' ')}
              </span>
            ))}
          </div>
        </section>
      )}

      <section>
        <H2>Recent Hearth Posts</H2>
        <HearthFeedClient
          initialPosts={posts}
          currentUserId={currentUserId}
          isAdmin={isAdmin}
          isMuted={true}
          showFilters={false}
        />
      </section>
    </main>
  )
}

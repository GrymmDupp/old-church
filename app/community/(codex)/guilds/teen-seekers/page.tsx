import { page, H1, H2, Card, muted, link, btn } from '@/components/community/ui'
import { getMyGuilds } from '@/lib/data/community'
import { getMinorProfileStatus, listTeenSeekersPosts } from '@/lib/data/teen-seekers'
import TeenSeekersSpaceClient from '@/components/community/TeenSeekersSpaceClient'
import { join, leave } from '../../actions'
import { teenExploreYourPath } from '@/lib/community/resources'

export const dynamic = 'force-dynamic'

const GUILD_ID = 'guilds-teen-seekers'

export default async function TeenSeekersPage() {
  const [status, mine] = await Promise.all([
    getMinorProfileStatus(),
    getMyGuilds(),
  ])
  const isJoined = mine.some(m => m.guildId === GUILD_ID)
  const canSeeSpace = Boolean(status?.canAccessTeenSeekers)
  const posts = canSeeSpace ? await listTeenSeekersPosts() : []

  return (
    <main style={page}>
      <p style={muted}><a href="/community/guilds" style={link}>← Back to Guilds</a></p>
      <div style={{ display: 'flex', gap: 20, alignItems: 'center', flexWrap: 'wrap', marginBottom: 16 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/canva/guilds/square/witchling-square.webp"
          alt="Teen Seekers"
          width={110}
          height={110}
          style={{ width: 110, height: 110, borderRadius: 14, objectFit: 'cover', border: '1px solid #d4a49655' }}
        />
        <div style={{ flex: '1 1 320px' }}>
          <H1>Teen Seekers (Ages 14–17)</H1>
          <p style={{ margin: 0 }}>
            A separate, steward-moderated youth group outside the Witchling Guild for teens ages 14–17 to learn, ask questions, and share creative and nature-based practice in a safe circle.
          </p>
        </div>
      </div>

      <Card style={{ borderColor: '#d4a49666', background: 'var(--surface)', marginBottom: 18 }}>
        <H2>How we keep Teen Seekers safe</H2>
        <ul style={{ margin: '8px 0 0', paddingLeft: 20, lineHeight: 1.6 }}>
          <li><strong>Guardian confirmation:</strong> Every teen account (ages 14–17) is confirmed by a parent or guardian before it becomes active.</li>
          <li><strong>No private teen–adult DMs:</strong> Private messages between teens and adults are blocked. Only a teen&apos;s own confirmed parent or guardian can message them privately.</li>
          <li><strong>Private, moderated group space:</strong> Only confirmed teens, their confirmed guardians, and church stewards can see or post in the Teen Seekers board. Stewards and admins can remove posts, and anyone can report a concern.</li>
          <li><strong>Personal detail check:</strong> Teens receive a gentle reminder before posting anything that looks like a phone number, address, email, or school name.</li>
        </ul>
      </Card>

      {status?.isConfirmedTeen ? (
        <Card style={{ marginBottom: 18 }}>
          {isJoined ? (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <span>You are a member of <strong>Teen Seekers</strong>.</span>
              <form action={leave}>
                <input type="hidden" name="guildId" value={GUILD_ID} />
                <input type="hidden" name="returnTo" value="/community/guilds/teen-seekers" />
                <button type="submit" style={{ ...btn, background: 'transparent', border: '1px solid #d4a49666' }}>Leave Teen Seekers</button>
              </form>
            </div>
          ) : (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <span>Ready to join Teen Seekers?</span>
              <form action={join}>
                <input type="hidden" name="guildId" value={GUILD_ID} />
                <input type="hidden" name="returnTo" value="/community/guilds/teen-seekers" />
                <button type="submit" style={btn}>Join Teen Seekers</button>
              </form>
            </div>
          )}
        </Card>
      ) : (
        <Card style={{ marginBottom: 18 }}>
          <p style={{ ...muted, margin: 0 }}>
            {status?.canModerateTeenSeekers
              ? 'You are viewing Teen Seekers as church staff. Only confirmed teen members (ages 14–17) join as members, and you can view, post, and moderate the board below.'
              : status?.isConfirmedGuardian
                ? 'You are viewing Teen Seekers as a confirmed parent or guardian. Only confirmed teens (ages 14–17) join as members, and you are welcome to view and participate in the board below.'
                : 'Joining Teen Seekers is reserved for confirmed teen accounts (ages 14–17). Families with children ages 3–13 are welcome in the '}
            {!status?.canModerateTeenSeekers && !status?.isConfirmedGuardian ? (
              <a href="/community/guilds/guilds-witchling-guild" style={link}>Witchling Guild →</a>
            ) : null}
          </p>
        </Card>
      )}

      {teenExploreYourPath().length ? (
        <section aria-labelledby="teen-explore-your-path" style={{ marginBottom: 18 }}>
          <h2 id="teen-explore-your-path" style={{ color: 'var(--accent)', fontSize: 24, margin: '28px 0 10px' }}>Explore Your Path</h2>
          <p style={muted}>These introductions from Traditions &amp; Paths in The Purple Door Compendium are chosen for Teen Seekers.</p>
          {teenExploreYourPath().map(r => (
            <Card key={r.id} style={{ marginBottom: 10, padding: 14, display: 'flex', gap: 14 }}>
              {r.plate ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={r.plate} alt="" width={64} height={64} loading="lazy" style={{ width: 64, height: 64, flex: '0 0 64px', objectFit: ['path-wicca', 'path-folk-magic'].includes(r.id) ? 'contain' : 'cover', borderRadius: 'var(--radius)', background: '#1e0c23' }} />
              ) : null}
              <div>
                <a href={'/community/resources/' + r.category + '/' + r.id} style={{ ...link, fontWeight: 600 }}>{r.title}</a>
                <div style={{ fontSize: 15 }}>{r.summary}</div>
              </div>
            </Card>
          ))}
        </section>
      ) : null}

      <H2>Teen Seekers Group Space</H2>
      {canSeeSpace && status ? (
        <Card style={{ background: 'var(--surface)' }}>
          <TeenSeekersSpaceClient
            initialPosts={posts}
            currentUserId={status.userId}
            isMinor={status.isMinor}
            canModerate={status.canModerateTeenSeekers}
          />
        </Card>
      ) : (
        <Card style={{ background: 'var(--surface)' }}>
          <p style={{ margin: 0, lineHeight: 1.6 }}>
            This space is private and visible only to confirmed Teen Seekers members (ages 14–17), their confirmed parents or guardians, and church stewards.
          </p>
        </Card>
      )}
    </main>
  )
}

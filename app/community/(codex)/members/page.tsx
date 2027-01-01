import { page, H1, Card, muted, link } from '@/components/community/ui'
import { listMemberProfiles } from '@/lib/data/social'
import { memberHandle, memberLabel, memberProfileHref } from '@/lib/community/social'

export const dynamic = 'force-dynamic'

export default async function MembersDirectoryPage() {
  const profiles = await listMemberProfiles()

  return (
    <main style={page}>
      <p style={muted}>
        <a href="/community" style={link}>Community Home</a> / <a href="/community/hearth" style={link}>The Hearth</a> / Members
      </p>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 10 }}>
        <H1>Member Directory</H1>
        <a href="/community/profile" style={{ ...link, fontSize: 14 }}>Edit my profile →</a>
      </div>
      <p style={muted}>
        Here are the Purple Door neighbors who share this community with you. We always keep everyone’s email address private.
      </p>
      {profiles.length === 0 ? (
        <Card>No one has added a profile yet. You can be the first by adding your display name or craft name in <a href="/community/profile" style={link}>My Profile</a>.</Card>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 12 }}>
          {profiles.map(p => (
            <a
              key={p.userId}
              href={memberProfileHref(p)}
              style={{
                display: 'grid',
                gap: 6,
                padding: 16,
                borderRadius: 12,
                background: '#2a1531',
                border: '1px solid rgba(212, 164, 150, 0.28)',
                textDecoration: 'none',
                color: '#fcf4f3',
                fontFamily: 'var(--font-body, Newsreader, Georgia, serif)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ width: 38, height: 38, borderRadius: 999, background: '#36203e', border: '1px solid rgba(212, 164, 150, 0.4)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 19 }} aria-hidden="true">
                  {p.avatarSigil || '🕯️'}
                </span>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 15 }}>{memberLabel(p)}</div>
                  {memberHandle(p) && <div style={{ color: '#d4a496', fontSize: 12 }}>{memberHandle(p)}</div>}
                </div>
              </div>
              {p.bio && (
                <p style={{ margin: 0, fontSize: 13, color: '#cbbdd0', lineHeight: 1.4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                  {p.bio}
                </p>
              )}
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', fontSize: 12, color: '#d4a496' }}>
                {p.usdaZone && <span>Zone {p.usdaZone}</span>}
                {p.allowDms && <span>· DMs open</span>}
              </div>
            </a>
          ))}
        </div>
      )}
    </main>
  )
}

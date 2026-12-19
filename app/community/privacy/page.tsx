import { page, H1, Card, muted, link } from '@/components/community/ui'

export const dynamic = 'force-dynamic'

const PROMISES: { title: string; body: string }[] = [
  {
    title: 'We don’t sell your data.',
    body: 'Not to anyone, ever. Your community account is never used to build ad profiles or sold to third parties.',
  },
  {
    title: 'No ad tracking.',
    body: 'No advertising cookies, no third-party ad networks, and no cross-site analytics trackers following you around the app.',
  },
  {
    title: 'Your Book of Shadows is yours.',
    body: 'Your journal entries, bookmarks, and privacy preferences are private by default. Other members cannot read them, and neither can admins.',
  },
  {
    title: 'Strict separation from wedding tools.',
    body: 'Community accounts and wedding-couple tools are completely separate. Wedding clients never see community member data, and community accounts never see wedding records.',
  },
  {
    title: 'Broom-closet friendly by design.',
    body: 'Choose a neutral home-screen name and icon (Field Notes, Botanical Journal, or Notes), use one-tap Quick-Hide, and keep notification wording discreet.',
  },
  {
    title: 'Delete means delete.',
    body: 'You can delete your journal entries, bookmarks, altar candles, or RSVPs at any time, and we remove them from our database.',
  },
  {
    title: 'Offline Compendium with safety intact.',
    body: 'Cached offline reference data contains only public Compendium entries and toxic-plant warnings — never another member’s private pages.',
  },
  {
    title: 'Real people, real voices.',
    body: 'Our community writings, eZine issues, and guild guides are created by real people at The Old Church with the Purple Door, and we credit them.',
  },
]

export default function PrivacyPromisePage() {
  return (
    <main style={page}>
      <p style={muted}><a href="/community" style={link}>Community Home</a> / Privacy Promise</p>
      <H1>Our Privacy Promise</H1>
      <p style={{ fontSize: 17, marginTop: 0 }}>
        Plain English from The Old Church with the Purple Door in Horton, Michigan.
      </p>

      <div style={{ display: 'grid', gap: 12 }}>
        {PROMISES.map(p => (
          <Card key={p.title} style={{ marginBottom: 0 }}>
            <strong style={{ color: 'var(--accent)' }}>{p.title}</strong>
            <p style={{ margin: '6px 0 0' }}>{p.body}</p>
          </Card>
        ))}
      </div>

      <p style={{ ...muted, marginTop: 20 }}>
        Looking for neutral home-screen icons or Quick-Hide?{' '}
        <a href="/community/settings/privacy" style={link}>Open Broom-Closet Privacy Settings →</a>
      </p>
    </main>
  )
}

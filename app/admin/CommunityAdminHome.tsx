import SignOut from '@/components/SignOut'
import BetaPulseCard from '@/components/admin/BetaPulseCard'
import { adminOpenFeedbackCount } from '@/lib/data/feedback'
import { adminUpcomingEventCount7Days } from '@/lib/data/office-events'
import { adminOpenFlagCount } from '@/lib/data/social'
import { getUnreadOfficeMessageCount } from '@/lib/data/office-messages'

type CardLink = {
  href: string
  title: string
  text: string
  badge?: number
  badgeLabel?: string
}

// Office landing page. Admin sees the full community office; Steward sees their trimmed community-management office.
export default async function CommunityAdminHome({ role = 'admin' }: { role?: 'admin' | 'steward' }) {
  const isAdmin = role === 'admin'
  const [openFeedback, upcomingEvents7d, openFlags, unreadOfficeMessages] = await Promise.all([
    adminOpenFeedbackCount().catch(() => 0),
    adminUpcomingEventCount7Days().catch(() => 0),
    isAdmin ? adminOpenFlagCount().catch(() => 0) : Promise.resolve(0),
    getUnreadOfficeMessageCount().catch(() => 0),
  ])

  const sharedLinks: CardLink[] = [
    {
      href: '/admin/messages',
      title: 'Office Messages',
      text: isAdmin
        ? 'Private 1:1 messages between your Office and the Steward Office. Never shown in Community Chat.'
        : "Private 1:1 messages with Grymm & Gussy's Office. Never shown in Community Chat.",
      badge: unreadOfficeMessages,
      badgeLabel: unreadOfficeMessages === 1 ? '1 unread' : unreadOfficeMessages + ' unread',
    },
    {
      href: '/admin/youth',
      title: 'Teen Seekers & Guardians',
      text: 'Confirm parents or guardians for ages 14–17 signups, copy confirmation links, and step into the moderated Teen Seekers space.',
    },
    {
      href: '/admin/shop',
      title: 'Beyond the Veil Shop',
      text: 'Approve makers and listings, manage Beyond the Veil draft inventory, edit Artisan Guild perks, and handle reservations or questions.',
    },
    {
      href: '/admin/fundraisers',
      title: 'Fundraisers',
      text: 'Create and run fundraisers, add items, set pickup or shipping, track orders, and manage Guild charities & future ideas.',
    },
    {
      href: '/admin/events',
      title: 'Events & Gatherings',
      text: 'Create, edit and publish community gatherings, manage RSVPs and potluck signups, and export attendance.',
      badge: upcomingEvents7d,
      badgeLabel: upcomingEvents7d === 1 ? '1 this week' : upcomingEvents7d + ' this week',
    },
    {
      href: '/admin/feedback',
      title: 'Member feedback',
      text: 'Bug reports, broken links and suggestions sent from the community app. Review, add notes and mark resolved.',
      badge: openFeedback,
    },
    {
      href: '/admin/community-sources',
      title: 'Community sources',
      text: 'See where community content comes from and the rolling punch list of open items.',
    },
  ]

  const adminOnlyLinks: CardLink[] = isAdmin
    ? [
        {
          href: '/admin/moderation',
          title: 'Community moderation',
          text: 'Review reported posts and comments from The Hearth and Guilds. Hide, restore or mute.',
          badge: openFlags,
        },
        { href: '/admin/guilds', title: 'Guild progression', text: 'Review Apprentice → Journeyman → Master advancement requests and award member badges.' },
        { href: '/admin/audio', title: 'Audio practices', text: 'Upload and publish guided meditations, spell workings, and audio practices for the community.' },
        { href: '/admin/ezine', title: 'eZine Editor Dashboard', text: 'Review community eZine submissions: claim, move through the Drive stages, notes, files and .zip issue export.' },
        { href: '/admin/chat', title: 'Chat moderation', text: 'Review and moderate Community Chat and the Soul Care Sundays chat.' },
      ]
    : []

  const communityHomeLink: CardLink = {
    href: '/community',
    title: 'Community home',
    text: 'See the community the way members do: events, guilds, Compendium, journal, fundraisers and more.',
  }

  const links: CardLink[] = [...sharedLinks, ...adminOnlyLinks, communityHomeLink]

  return (
    <main className="container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 12 }}>
        <h1 style={{ margin: 0 }}>{isAdmin ? 'Owner Office' : 'Steward Office'}</h1>
        <SignOut />
      </div>
      <p style={{ color: 'var(--muted)' }}>
        {isAdmin
          ? 'Manage the community side of The Old Church.'
          : 'Manage fundraisers, community gatherings, member feedback, and private office messages.'}
      </p>
      <BetaPulseCard />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 16 }}>
        {links.map(l => (
          <a key={l.href} href={l.href} className="card" style={{ display: 'block', textDecoration: 'none', color: 'var(--fg)' }}>
            <h2 style={{ margin: '0 0 6px', color: 'var(--accent)' }}>
              {l.title}
              {(l.badge ?? 0) > 0 && (
                <span aria-label={l.badgeLabel ? l.badgeLabel : l.badge + ' open'} style={{ marginLeft: 8, fontSize: 13, verticalAlign: 'middle', background: 'var(--accent)', color: 'var(--btn-fg)', borderRadius: 999, padding: '2px 9px', whiteSpace: 'nowrap', display: 'inline-block' }}>
                  {l.badgeLabel ? l.badgeLabel : l.badge + ' open'}
                </span>
              )}
            </h2>
            <p style={{ margin: 0, color: 'var(--muted)', fontSize: 15 }}>{l.text}</p>
          </a>
        ))}
      </div>
    </main>
  )
}

import SignOut from '@/components/SignOut'
import { adminOpenFeedbackCount } from '@/lib/data/feedback'
import { adminPendingGuildReviewCount } from '@/lib/data/guild-progression'
import { adminUpcomingEventCount7Days } from '@/lib/data/office-events'
import { adminOpenFlagCount } from '@/lib/data/social'
import BetaPulseCard from '@/components/admin/BetaPulseCard'

// Owner home while weddings are hidden: community tools only, no bookings board.
export default async function CommunityAdminHome() {
  const [openFeedback, pendingGuilds, upcoming7, openFlags] = await Promise.all([
    adminOpenFeedbackCount(),
    adminPendingGuildReviewCount(),
    adminUpcomingEventCount7Days(),
    adminOpenFlagCount(),
  ])
  const links = [
    { href: '/admin/events', title: 'Office Event Dashboard', text: 'Manage community gatherings, live RSVPs, capacity, waitlists, door check-in, Google Calendar auto-sync, and what members are bringing to the table for each potluck gathering.', badge: upcoming7, badgeLabel: upcoming7 + ' in the next 7 days' },
    { href: '/admin/moderation', title: 'Civility & Flagged Content', text: 'Light-touch inbox for member flags on verbal abuse, bullying, harassment, threats, or spam. No pre-approval queues.', badge: openFlags },
    { href: '/admin/feedback', title: 'Community Feedback', text: 'Bugs, typos, missing Compendium entries and feedback reported by community members.', badge: openFeedback },
    { href: '/admin/guilds', title: 'Guild Progression Review', text: 'Review guild contributions and rank advancement requests across all 16 guilds (including Elder / Master sign-off).', badge: pendingGuilds },
    { href: '/admin/ezine', title: 'eZine Editor Dashboard', text: 'Review community eZine submissions: claim, move through the Drive stages, notes, files and .zip issue export.' },
    { href: '/admin/chat', title: 'Chat moderation', text: 'Review and moderate Community Chat and the Soul Care Sundays chat.' },
    { href: '/admin/community-sources', title: 'Community sources', text: 'See where community content comes from and what still needs attention.' },
    { href: '/community', title: 'Community home', text: 'See the community the way members do: events, guilds, Compendium, journal and more.' },
  ]
  return (
    <main className="container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 12 }}>
        <h1 style={{ margin: 0 }}>Owner area</h1>
        <SignOut />
      </div>
      <p style={{ color: 'var(--muted)' }}>Manage the community side of The Old Church.</p>
      <BetaPulseCard />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 16 }}>
        {links.map(l => (
          <a key={l.href} href={l.href} className="card" style={{ display: 'block', textDecoration: 'none', color: 'var(--fg)' }}>
            <h2 style={{ margin: '0 0 6px', color: 'var(--accent)' }}>
              {l.title}
              {'badge' in l && (l.badge ?? 0) > 0 && (
                <span aria-label={'badgeLabel' in l && l.badgeLabel ? l.badgeLabel : l.badge + ' open'} style={{ marginLeft: 8, fontSize: 13, verticalAlign: 'middle', background: 'var(--accent)', color: 'var(--btn-fg)', borderRadius: 999, padding: '2px 9px', whiteSpace: 'nowrap', display: 'inline-block' }}>
                  {'badgeLabel' in l && l.badgeLabel ? l.badgeLabel : l.badge + ' open'}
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

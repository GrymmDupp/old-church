import { getViewer, canUseCodex, getMyGigs, getMyGuilds, RANK_LABEL } from '@/lib/data/community'
import Gigs from '@/components/community/Gigs'
import { WEDDINGS_ENABLED } from '@/lib/features'
import EventCards from '@/components/community/EventCards'
import { upcomingCEvents } from '@/lib/community/events'
import { page, H1, H2, Card, grid, muted, link } from '@/components/community/ui'
import { COMMUNITY_INTRO, SECTIONS, CODEX_URL, SITE } from '@/lib/community/site'
import { peaceFor, treeFor, SNAPSHOT } from '@/lib/community/codex'
import { getSkySnapshot } from '@/lib/community/sky'
import { redirect } from 'next/navigation'
import SkyStrip from '@/components/community/SkyStrip'
import { listHearthPosts } from '@/lib/data/social'
import { memberLabel, relativeTime } from '@/lib/community/social'
import WordOfTheDayCard from '@/components/community/WordOfTheDayCard'
import QuickLaunchBar from '@/components/community/QuickLaunchBar'
import FeedbackButton from '@/components/community/FeedbackButton'
import { getPrivacySettings } from '@/lib/data/pagan-features'
import { getMemberPreferences } from '@/lib/data/bos'
import { FIRST_WEEK_STEPS, EXPERIENCE_MODES } from '@/lib/community/bos'
import { entry, guildName } from '@/lib/community/codex'
import { toggleFirstWeekAction } from './(codex)/bos-actions'

export const dynamic = 'force-dynamic'

const cards: { href: string; title: string; text: string }[] = [
  { href: '/community/soul-care-sunday', title: 'Soul Care Sunday', text: 'Weekly potluck gathering. Free.' },
  { href: '/community/wytchcraft-night', title: 'WytchCraft Night', text: 'Every Wednesday, 6:00 to 8:00 PM. Free, donations welcome.' },
  { href: '/community/wheel-of-the-year', title: 'Wheel of the Year', text: 'The eight festivals and our Ceremony Days.' },
  { href: '/community/guilds', title: 'The Guilds', text: 'Sixteen guilds. Join one to be taught.' },
  { href: '/community/resources', title: 'Resources', text: 'Plants, stones, trees, deities and the wheel, with photographs. Find by intention.' },
  { href: '/community/codex', title: 'The Compendium', text: 'Plants, minerals, tools, terms, moons and more.' },
  { href: '/community/chat', title: 'Chat', text: 'Soul Care Sundays and other channels, for members only.' },
  { href: '/community/start-here', title: 'Start Here & Ethics', text: 'New here? Safety, open & closed practices, and how the community fits together.' },
  { href: '/community/intentions', title: 'Search by Intention', text: '18 intentions across 905 Compendium entries — plants, stones, deities, moons, and more.' },
  { href: '/community/sanctuary', title: 'The Sanctuary', text: 'Your customizable calm room with 3 styles, 5 viewpoints, synthesized soundscape, and Sit a while.' },
  { href: '/community/sky', title: 'Today’s Sky & Wheel', text: 'Tonight’s moon, sun sign, next Sabbat countdown, and Wheel of the Week.' },
  { href: '/community/word-of-the-day', title: 'Word of the Day', text: '235 illustrated witchy words, Weekly Widdershins, Witchy Bingo, and moonTime Journal.' },
  { href: '/community/divination', title: 'Tarot & Rune Draw', text: 'Daily 1-card pull, 3-card spreads, Elder Futhark runes, journal copy, and gentle patterns.' },
  { href: '/community/foraging', title: 'Personal Foraging Log', text: 'Private field sightings, 70 toxic look-alike warnings, verification checklist, and EXIF-free photos.' },
  { href: '/community/altar', title: 'Community Altar', text: 'Light a candle for healing, gratitude, remembrance, or blessing.' },
  { href: '/community/planner', title: 'Daily Planner', text: 'Today’s moon, planetary day, Word of the Day, Weekly Wheel, wort, next Sabbat, and a private page saved to your Book of Shadows.' },
  { href: '/community/book-of-shadows', title: 'Book of Shadows', text: 'Customizable private grimoire with sections, themes, audio/image/PDF uploads, sharing, and .zip/PDF export.' },
  { href: '/community/showcase', title: 'Community Showcase', text: 'Artwork, study sheets, and recordings explicitly shared by community members.' },
  { href: '/community/audio', title: 'Audio Practices Library', text: 'Human-recorded guided meditations, chants, grounding breathwork, and Soul Care pieces.' },
  { href: '/community/settings/reminders', title: 'Moon & Sabbat Reminders', text: 'Gentle opt-in notifications with Southern Hemisphere toggle and discreet wording.' },
  { href: '/community/settings/practice', title: 'Practice Mode & Settings', text: 'New Witch / Practitioner / Elder mode, BoS themes, path tags, and optional private USDA zone.' },
  { href: '/community/settings/privacy', title: 'Broom-Closet Privacy', text: 'Neutral home-screen icon, Quick-Hide cover, and discreet notifications.' },
]

export default async function CommunityHome({ searchParams }: { searchParams?: { source?: string } }) {
  const v = await getViewer()
  const gigs = await getMyGigs()

  // A vendor-only account (hired by a couple, no community membership) sees only its gigs.
  if (!canUseCodex(v)) {
    if (!WEDDINGS_ENABLED) {
      return (
        <main style={page}>
          <H1>Not available right now</H1>
          <p style={muted}>This part of the app isn’t available at the moment. Please check back later or contact the church if you need anything.</p>
        </main>
      )
    }
    return (
      <main style={page}>
        <H1>Your vendor gigs</H1>
        <Gigs gigs={gigs} standalone />
      </main>
    )
  }

  const [guilds, prefs, privacy] = await Promise.all([getMyGuilds(), getMemberPreferences(), getPrivacySettings()])
  if (searchParams?.source === 'pwa') {
    if (privacy.launchTarget === 'today') redirect('/community/sky')
    if (privacy.launchTarget === 'book_of_shadows') redirect('/community/book-of-shadows')
  }
  const peace = peaceFor()
  const tree = treeFor()
  const next = upcomingCEvents(new Date(), 3)
  const latestHearth = await listHearthPosts({ limit: 3 })
  const sky = getSkySnapshot()
  const intro = SECTIONS.filter(s => s.slug !== 'guilds')
  const showMod = (key: import('@/lib/community/bos').HomeModuleKey) =>
    !prefs.homeLayoutCustom || prefs.homeLayout.includes(key)

  return (
    <main style={page}>
      <img src={COMMUNITY_INTRO.image} alt="An altar with a lit candle, incense, a feather and oracle cards" style={{ width: '100%', maxHeight: 340, objectFit: 'cover', borderRadius: 'var(--radius)' }} />
      <H1>{COMMUNITY_INTRO.heading}</H1>

      <Card style={{ borderColor: 'var(--accent)', background: 'var(--raised)' }}>
        <strong>New to The Old Church with the Purple Door?</strong>{' '}
        <span style={muted}>Walk through our 6-step welcome path covering plant safety, cultural care, and how the guilds work.</span>{' '}
        <a href="/community/start-here" style={{ ...link, fontWeight: 600 }}>Start Here →</a>{' '}
        <a href="/community/welcome?revisit=1" style={{ ...link, marginLeft: 8 }}>Revisit the welcome entrance →</a>
      </Card>

      {COMMUNITY_INTRO.paragraphs.map((p, i) => <p key={i}>{p}</p>)}

      {showMod('sky') && <SkyStrip initial={sky} />}

      <WordOfTheDayCard />

      {showMod('quick_launch') && <QuickLaunchBar experienceMode={prefs.experienceMode} neutralInApp={privacy.neutralInApp} />}

      {showMod('first_week') && prefs.experienceMode === 'new_witch' && !prefs.firstWeekDismissed && (
        <Card style={{ borderColor: 'var(--accent)', background: 'var(--raised)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <strong>First-Week Checklist ({EXPERIENCE_MODES.new_witch.title})</strong>
            <form action={toggleFirstWeekAction}>
              <input type="hidden" name="dismiss" value="true" />
              <button type="submit" style={{ background: 'none', border: 'none', color: 'var(--muted)', fontSize: 12, cursor: 'pointer' }}>Dismiss</button>
            </form>
          </div>
          <ul style={{ listStyle: 'none', padding: 0, margin: '10px 0 0', display: 'grid', gap: 6 }}>
            {FIRST_WEEK_STEPS.map(step => {
              const done = !!prefs.firstWeekProgress[step.key]
              return (
                <li key={step.key} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14 }}>
                  <form action={toggleFirstWeekAction} style={{ display: 'inline' }}>
                    <input type="hidden" name="step" value={step.key} />
                    <button type="submit" aria-label={'Toggle ' + step.label} style={{ background: 'none', border: '1px solid var(--line)', borderRadius: 4, width: 22, height: 22, cursor: 'pointer', color: 'var(--accent)' }}>
                      {done ? '✓' : ''}
                    </button>
                  </form>
                  <a href={step.href} style={{ ...link, textDecoration: done ? 'line-through' : 'none', opacity: done ? 0.7 : 1 }}>{step.label}</a>
                </li>
              )
            })}
          </ul>
        </Card>
      )}

      {prefs.pinnedGuilds.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, margin: '10px 0 14px', alignItems: 'center' }}>
          <span style={{ ...muted, fontSize: 13 }}>Pinned guilds:</span>
          {prefs.pinnedGuilds.map(gid => {
            const g = entry(gid)
            return (
              <a key={gid} href={'/community/guilds/' + gid} style={{ padding: '4px 10px', borderRadius: 999, border: '1px solid var(--line)', background: 'var(--raised)', color: 'var(--accent)', fontSize: 13, textDecoration: 'none' }}>
                {g ? guildName(g) : gid}
              </a>
            )
          })}
        </div>
      )}

      <Card style={{ borderColor: 'var(--accent)', background: 'var(--raised)', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div style={{ flex: '1 1 280px' }}>
          <strong style={{ color: 'var(--accent)', fontSize: 18 }}>Beta testing: your feedback shapes what we build next</strong>
          <p style={{ ...muted, margin: '6px 0 0' }}>Found a bug, a typo, or something missing? Tell Gussy &amp; Grymm in one tap. We read every note.</p>
        </div>
        <FeedbackButton label="Share Beta Feedback / Report a Bug" className="beta-feedback-card-btn" />
      </Card>

      <div style={grid}>
        <Card style={{ marginBottom: 0 }}>
          <strong>Today</strong>
          {peace ? <p style={{ margin: '8px 0 0' }}>Pause for Peace: <em><a href={'/community/codex/peace/' + peace.id} style={link}>{peace.title}</a></em></p> : null}
          {tree ? <p style={{ margin: '8px 0 0' }}>Tree month: <a href={'/community/codex/trees/' + tree.id} style={link}>{tree.title}</a> <span style={muted}>({tree.summary})</span></p> : null}
        </Card>
        <Card style={{ marginBottom: 0 }}>
          <strong>{guilds.length > 1 ? 'Your guilds' : 'Your guild'}</strong>
          {guilds.length
            ? <p style={{ margin: '8px 0 0' }}>{guilds.map((guild, i) => <span key={guild.guildId}>{i ? ' · ' : ''}<a href={'/community/guilds/' + guild.guildId} style={link}>{guild.guildName}</a> ({RANK_LABEL[guild.rank]})</span>)}</p>
            : <p style={{ margin: '8px 0 0' }}>You have not joined a guild. <a href="/community/guilds" style={link}>Browse the guilds</a>.</p>}
        </Card>
      </div>

      <H2>Latest at the Hearth</H2>
      {latestHearth.length === 0 ? (
        <Card style={{ background: '#2a1531', borderColor: 'rgba(212, 164, 150, 0.28)' }}>
          <p style={{ margin: 0 }}>The Hearth is warm and ready. <a href="/community/hearth" style={link}>Share the first post with your neighbors →</a></p>
        </Card>
      ) : (
        <div style={{ display: 'grid', gap: 10, marginBottom: 14 }}>
          {latestHearth.map(hp => (
            <a key={hp.id} href={'/community/hearth#' + hp.id} style={{ textDecoration: 'none', color: 'inherit' }}>
              <Card style={{ marginBottom: 0, padding: 14, background: '#2a1531', borderColor: 'rgba(212, 164, 150, 0.28)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 13, color: '#d4a496' }}>
                  <strong>{hp.author?.avatarSigil || '🕯️'} {memberLabel(hp.author)}</strong>
                  <span>{relativeTime(hp.createdAt)}</span>
                </div>
                <p style={{ margin: '6px 0 0', fontSize: 14, color: '#fcf4f3', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{hp.body}</p>
              </Card>
            </a>
          ))}
        </div>
      )}
      <p style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginTop: 6 }}>
        <a href="/community/hearth" style={link}>Open The Hearth →</a>
        <a href="/community/members" style={link}>Member Directory</a>
        <a href="/community/profile" style={link}>My Profile</a>
      </p>

      {showMod('events') && (<><H2>Coming up</H2><EventCards events={next} empty="No upcoming events listed." /><p><a href="/community/events" style={link}>All events and calendars</a></p></>)}

      <H2>Explore</H2>
      <div style={grid}>
        {cards.map(c => (
          <a key={c.href} href={c.href} style={{ textDecoration: 'none', color: 'inherit' }}>
            <Card style={{ marginBottom: 0, height: '100%' }}>
              <strong style={{ color: 'var(--accent)' }}>{c.title}</strong>
              <div style={muted}>{c.text}</div>
            </Card>
          </a>
        ))}
        {intro.filter(s => s.comingSoon).map(s => (
          <a key={s.slug} href={'/community/' + s.slug} style={{ textDecoration: 'none', color: 'inherit' }}>
            <Card style={{ marginBottom: 0, height: '100%' }}>
              <strong style={{ color: 'var(--accent)' }}>{s.title}</strong>
              <div style={muted}>Coming soon</div>
            </Card>
          </a>
        ))}
      </div>

      {WEDDINGS_ENABLED && <Gigs gigs={gigs} />}

      <p style={{ ...muted, marginTop: 32 }}>
        Also on the web: <a href={CODEX_URL} style={link} target="_blank" rel="noreferrer">the live Purple Door Compendium</a> ·{' '}
        <a href={SITE + '/community'} style={link} target="_blank" rel="noreferrer">the community pages on our main site</a>.
        Compendium content here is a snapshot taken {new Date(SNAPSHOT.fetchedAt).toLocaleDateString('en-US', { timeZone: 'America/Detroit' })}.
      </p>
    </main>
  )
}

import { getViewer, canUseCodex, getMyGigs, getMyGuilds, RANK_LABEL } from '@/lib/data/community'
import Gigs from '@/components/community/Gigs'
import { WEDDINGS_ENABLED } from '@/lib/features'
import { page, H1, muted } from '@/components/community/ui'
import { treeFor, photoFor, entry, guildName } from '@/lib/community/codex'
import { redirect } from 'next/navigation'
import { getMyProfile, countRecentHearthPosts } from '@/lib/data/social'
import { getPrivacySettings } from '@/lib/data/pagan-features'
import { getMemberPreferences } from '@/lib/data/bos'
import { FIRST_WEEK_STEPS, homeBlockVisible, type HomeBlockKey } from '@/lib/community/bos'
import { detroitToday, longDate, moonForDate, planetaryDayForDate } from '@/lib/planner-2027/daily'
import { CANVA_PLANT_PLATES, CANVA_WORT_CARDS, wordOfTheDayFor } from '@/lib/community/canva-assets'
import { getUpcomingCommunityEvents } from '@/lib/community/events-db'
import { displayTitle, displayArt } from '@/lib/community/gatherings'
import FloatingFeedback from '@/components/community/FloatingFeedback'
import './calm-home.css'

export const dynamic = 'force-dynamic'

const doors = [
  { href: '/community/codex', title: 'The Purple Door Compendium', text: 'Explore plants, stones, and magical traditions at your own pace.', image: '/canva/compendium/category_pics/altar.webp' },
  { href: '/community/guilds', title: 'Guilds', text: 'Learn alongside people who share your interests.', image: '/canva/guilds/door/guild-door-plain.webp' },
  { href: '/community/hearth', title: 'The Hearth', text: 'Pull up a chair and share a little of your day.', image: '/canva/compendium/category_pics/community.webp' },
  { href: '/community/events', title: 'Events', text: 'Find a gathering and spend some time with us.', image: '/canva/compendium/category_pics/craft-night.webp' },
]

function cleanName(value: string | null | undefined): string {
  const name = value?.trim() ?? ''
  return name.includes('@') ? '' : name
}

function naturalList(value: string): string {
  const parts = value.replace(/[.\s]+$/, '').toLowerCase().split(/,\s*/)
  if (parts.length < 2) return parts[0]
  if (/\band\b/.test(parts[parts.length - 1])) return parts.join(', ')
  return parts.slice(0, -1).join(', ') + (parts.length > 2 ? ', and ' : ' and ') + parts[parts.length - 1]
}

export default async function CommunityHome({ searchParams }: { searchParams?: { source?: string } }) {
  const v = await getViewer()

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
        <Gigs gigs={await getMyGigs()} standalone />
      </main>
    )
  }

  const [guilds, prefs, privacy, profile] = await Promise.all([getMyGuilds(), getMemberPreferences(), getPrivacySettings(), getMyProfile()])
  if (searchParams?.source === 'pwa') {
    if (privacy.launchTarget === 'today') redirect('/community/sky')
    if (privacy.launchTarget === 'book_of_shadows') redirect('/community/book-of-shadows')
  }

  const show = (key: HomeBlockKey) => homeBlockVisible(prefs, key)
  const now = new Date()
  const today = detroitToday(now)
  const [eventResult, hearthCount, gigs] = await Promise.all([
    show('events') ? getUpcomingCommunityEvents(now) : Promise.resolve({ events: [] }),
    show('explore_cards') ? countRecentHearthPosts(now) : Promise.resolve(null),
    WEDDINGS_ENABLED ? getMyGigs() : Promise.resolve([]),
  ])

  const name = cleanName(profile?.craftName) || cleanName(profile?.displayName) || cleanName(v.kind === 'member' ? v.name : null)
  const moon = moonForDate(today)
  const planet = planetaryDayForDate(today)
  const word = wordOfTheDayFor(now).entry
  const tree = treeFor(now)
  const treeName = tree?.title.trim().toLowerCase() ?? ''
  const treeImage = tree
    ? CANVA_PLANT_PLATES.find(p => p.name.trim().toLowerCase() === treeName)?.src
      ?? CANVA_WORT_CARDS.find(p => p.wort.trim().toLowerCase() === treeName)?.src
      ?? photoFor(tree)
      ?? '/canva/compendium/category_pics/spring-bundle.webp'
    : undefined

  const next = eventResult.events
    .filter(e => {
      if (e.status !== 'published' || e.visibility === 'office_only' || e.date < today) return false
      if (/\b(wedding|weddings|bridal|bride|groom)\b/i.test(e.title)) return false
      if (e.date === today && e.endAt) {
        const end = Date.parse(e.endAt)
        if (Number.isFinite(end) && end < now.getTime()) return false
      }
      return true
    })
    .slice(0, 2)

  const checklistFinished = prefs.firstWeekDismissed || FIRST_WEEK_STEPS.every(step => prefs.firstWeekProgress[step.key])
  // Practitioner and Elder modes previously opted out of extra onboarding prompts.
  // Beginners, members without guilds, and anyone midway through the checklist still get Start Here.
  const checklistStarted = FIRST_WEEK_STEPS.some(step => prefs.firstWeekProgress[step.key])
  const needsStart = !checklistFinished && (
    guilds.length === 0 || prefs.experienceMode === 'new_witch' || checklistStarted
  )

  const pinned = new Set(prefs.pinnedGuilds)
  const pathGuilds = [
    ...prefs.pinnedGuilds.map(gid => {
      const joined = guilds.find(g => g.guildId === gid)
      const g = entry(gid)
      return { id: gid, name: joined?.guildName ?? (g ? guildName(g) : gid), rank: joined?.rank ?? null, pinned: true }
    }),
    ...guilds.filter(g => !pinned.has(g.guildId)).map(g => ({ id: g.guildId, name: g.guildName, rank: g.rank as typeof g.rank | null, pinned: false })),
  ]

  const todayItems = [
    { label: 'Moon phase', title: moon.phase, text: 'The moon is ' + moon.illuminationPct + '% illuminated.', image: moon.imagePath, kind: 'symbol' },
    { label: 'Planetary day', title: planet.planet || planet.dayName, text: 'Today is ' + planet.dayName + ', ruled by ' + planet.planet + '.', image: planet.imagePath, kind: 'symbol' },
    { label: 'Word of the Day', title: word.word, text: word.definition, image: word.wordCard, kind: 'plate' },
    ...(tree ? [{
      label: 'Tree month',
      title: tree.title,
      text: tree.summary ? tree.title + ' is associated with ' + naturalList(tree.summary) + '.' : 'This is the tree we honor this month.',
      image: treeImage ?? '',
      kind: 'plate',
    }] : []),
  ]

  return (
    <main className="calm-home">
      <section className="calm-hero" aria-labelledby="calm-greeting">
        <div className="calm-hero-copy">
          <p className="calm-date">{longDate(today)}</p>
          <h1 id="calm-greeting">{name ? 'Welcome home, ' + name + '.' : 'Welcome home, friend.'}</h1>
          <p>Come in and make yourself comfortable.</p>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/events/chapel-purple-doors.jpg" alt="The garden path leading to the purple doors of our church in Horton" className="calm-hero-image" />
      </section>

      {show('sky') && (
        <section className="calm-section calm-today" aria-labelledby="calm-today-title">
          <h2 id="calm-today-title">Today at the Purple Door</h2>
          <div className="calm-today-grid">
            {todayItems.map(item => (
              <div className={'calm-today-item calm-today-' + item.kind} key={item.label}>
                {item.image && (
                  <div className="calm-today-art">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={item.image} alt="" loading="eager" />
                  </div>
                )}
                <div className="calm-today-copy">
                  <p className="calm-label">{item.label}</p>
                  <h3>{item.title}</h3>
                  <p className="calm-muted">{item.text}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="calm-actions">
            <a href="/community/planner" className="calm-secondary">See today</a>
          </div>
        </section>
      )}

      {show('events') && (
        <section className="calm-section" aria-labelledby="calm-events-title">
          <h2 id="calm-events-title">Next gathering</h2>
          {next.length > 0 ? (
            <div className="calm-events">
              {next.map(e => {
                const art = displayArt(e)
                return (
                  <a className="calm-event" key={e.id} href={'/community/events/' + encodeURIComponent(e.id)}>
                    {art && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={art} alt="" loading="lazy" />
                    )}
                    <div className="calm-event-copy">
                      <p className="calm-label">{longDate(e.date)}</p>
                      <h3>{displayTitle(e)}</h3>
                      <p>{e.startLabel ? (e.endLabel ? 'We meet from ' + e.startLabel + ' to ' + e.endLabel + ', Eastern time.' : 'We meet at ' + e.startLabel + ', Eastern time.') : 'We will share the time soon.'}</p>
                      {e.place && <p className="calm-muted">You’re welcome to join us at {e.place.replace(/[.\s]+$/, '')}.</p>}
                    </div>
                  </a>
                )
              })}
            </div>
          ) : (
            <p className="calm-empty">We haven’t announced another gathering yet. Please check back soon.</p>
          )}
          <div className="calm-actions">
            <a href="/community/events" className="calm-secondary">See the calendar</a>
          </div>
        </section>
      )}

      {show('my_guilds') && (
        <section className="calm-section calm-card" aria-labelledby="calm-path-title">
          <h2 id="calm-path-title">Your path</h2>
          {needsStart ? (
            <div className="calm-path-start">
              <p>Take your time getting to know us. We’ll guide you through your first steps.</p>
              <a href="/community/start-here" className="calm-primary">Start Here</a>
            </div>
          ) : !guilds.length ? (
            <div className="calm-path-start">
              <p>There’s a guild for almost every interest, and a warm welcome waiting for you.</p>
              <a href="/community/guilds" className="calm-primary">Find your guild</a>
            </div>
          ) : null}

          {!needsStart && pathGuilds.length > 0 && (
            <ul className="calm-guilds">
              {pathGuilds.map(g => (
                <li key={g.id}>
                  <a href={'/community/guilds/' + encodeURIComponent(g.id)}>
                    <span>
                      <strong>{g.name}</strong>
                      <span className="calm-guild-detail">
                        {g.rank ? 'Your rank is ' + RANK_LABEL[g.rank] + '.' : 'You haven’t joined this guild yet.'}
                        {g.pinned ? ' You pinned this guild.' : ''}
                      </span>
                    </span>
                    <span aria-hidden="true">›</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {show('explore_cards') && (
        <section className="calm-section" aria-labelledby="calm-doors-title">
          <h2 id="calm-doors-title">Where would you like to go?</h2>
          <div className="calm-doors">
            {doors.map(d => (
              <a key={d.href} href={d.href} className="calm-door">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={d.image} alt="" loading="lazy" />
                <div className="calm-door-copy">
                  <h3>{d.title}</h3>
                  <p>{d.text}</p>
                  {d.href === '/community/hearth' && hearthCount !== null && (
                    <p className="calm-new">
                      {hearthCount === 0
                        ? 'There are no new posts at the Hearth this week.'
                        : hearthCount + (hearthCount === 1 ? ' new post' : ' new posts') + ' at the Hearth this week'}
                    </p>
                  )}
                </div>
              </a>
            ))}
          </div>
        </section>
      )}

      {WEDDINGS_ENABLED && <Gigs gigs={gigs} />}
      <FloatingFeedback />
    </main>
  )
}

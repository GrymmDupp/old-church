import { redirect } from 'next/navigation'
import { getViewer, canUseCodex } from '@/lib/data/community'
import { getPlanner2027Entitlement } from '@/lib/data/planner-2027'
import { getDailyPage } from '@/lib/data/daily-pages'
import { listPublishedCommunityEvents } from '@/lib/community/events-db'
import {
  detroitToday,
  isIsoDate,
  longDate,
  moonForDate,
  nextSabbatForDate,
  planetaryDayForDate,
  shiftIso,
  weeklyWheelForDate,
  wordForDate,
  wortForDate,
} from '@/lib/planner-2027/daily'
import DailyPlannerForm from '@/components/community/planner/DailyPlannerForm'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Daily Planner · The Purple Door Compendium',
}

export default async function DailyPlannerPage({ searchParams }: { searchParams?: { date?: string } }) {
  const v = await getViewer()
  if (v.kind === 'signed_out') redirect('/login')
  if (!canUseCodex(v)) redirect('/community')

  const today = detroitToday()
  const date = searchParams?.date && isIsoDate(searchParams.date) ? searchParams.date : today
  const moon = moonForDate(date)
  const planet = planetaryDayForDate(date)
  const wheel = weeklyWheelForDate(date)
  const wort = wortForDate(date)
  const word = wordForDate(date)
  const sabbat = nextSabbatForDate(date)
  const [page, eventsRes, entitlement] = await Promise.all([
    getDailyPage(date),
    listPublishedCommunityEvents(),
    getPlanner2027Entitlement(v),
  ])
  const upcoming = eventsRes.events.filter(e => e.date >= date).slice(0, 6)
  const prev = shiftIso(date, -1)
  const next = shiftIso(date, 1)

  return (
    <div className="daily-planner">
      <p className="daily-planner-kicker">The Purple Door Compendium</p>
      <h1>Daily Planner</h1>
      <p className="daily-planner-date">{longDate(date)}</p>

      <nav className="daily-planner-nav" aria-label="Change day">
        <a href={'/community/planner?date=' + prev}>Previous day</a>
        <a href="/community/planner">Today</a>
        <a href={'/community/planner?date=' + next}>Next day</a>
      </nav>

      <div className="daily-planner-grid">
        <section className="daily-planner-card">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={moon.imagePath} alt="" width={72} height={72} />
          <h2>Moon phase</h2>
          <p>{moon.phase}</p>
          <p>{moon.illuminationPct}% lit</p>
        </section>
        <section className="daily-planner-card">
          {planet.imagePath && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={planet.imagePath} alt="" width={72} height={72} />
          )}
          <h2>Planetary day</h2>
          <p>{planet.dayName} · {planet.planet}</p>
        </section>
        <section className="daily-planner-card">
          <h2>Word of the Day</h2>
          <p><strong>{word.word}</strong></p>
          <p>{word.definition}</p>
        </section>
        <section className="daily-planner-card">
          <h2>Weekly Wheel</h2>
          <p>{wheel.theme}</p>
          <p>{wheel.summary}</p>
        </section>
        <section className="daily-planner-card">
          <h2>Wortcunning Wednesday wort</h2>
          <p><strong>{wort.wort}</strong>{wort.latinName ? ' · ' + wort.latinName : ''}</p>
          <p>{wort.correspondence}</p>
        </section>
        <section className="daily-planner-card">
          <h2>Next Sabbat</h2>
          {sabbat ? (
            <>
              <p>{sabbat.name}</p>
              <p>{sabbat.dateLabel}{sabbat.daysUntil === 0 ? ' · today' : ' · in ' + sabbat.daysUntil + (sabbat.daysUntil === 1 ? ' day' : ' days')}</p>
            </>
          ) : (
            <p>There isn’t another seasonal festival on your planner right now.</p>
          )}
        </section>
      </div>

      <section className="daily-planner-events">
        <h2>Upcoming events</h2>
        {upcoming.length === 0 ? (
          <p>There are no gatherings planned from this day onward.</p>
        ) : (
          <ul>
            {upcoming.map(e => (
              <li key={e.id}>
                <a href={'/community/events/' + encodeURIComponent(e.id)}>{e.title}</a>
                <span>{longDate(e.date)}{e.startLabel ? ' · ' + e.startLabel : ''}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <DailyPlannerForm
        date={date}
        initial={{ intention: page.intention, notes: page.notes, workings: page.workings, gratitude: page.gratitude }}
        bosHref={page.id ? '/community/book-of-shadows?section=daily' : null}
      />

      {entitlement.unlocked && (
        <p className="daily-planner-extras">
          <a href="/community/planner/extras">Founder Edition extras</a>
        </p>
      )}
    </div>
  )
}

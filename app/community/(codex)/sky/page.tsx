import { page, H1, H2, Card, muted, link } from '@/components/community/ui'
import { getSkySnapshot, WHEEL_OF_THE_WEEK, WEEKDAY_PLANET, SABBATS, DEFAULT_TZ } from '@/lib/community/sky'
import SkyStrip from '@/components/community/SkyStrip'
import SkyWheelShowcase from '@/components/community/SkyWheelShowcase'
import { canvaSkySet } from '@/lib/community/canva-assets'
import { listGuildPosts } from '@/lib/data/guild-posts'
import { LatestGuildPosts } from '@/components/community/GuildPosts'

export const dynamic = 'force-dynamic'

export default async function SkyPage() {
  const sky = getSkySnapshot(new Date(), DEFAULT_TZ)
  const guildPosts = await listGuildPosts({ limit: 3 })
  const upcomingSabbats = SABBATS.filter(s => s.date >= sky.localDate).slice(0, 8)
  const emblemSrc = canvaSkySet('PD Web Moon')?.items[0]?.src
  const weeklyWheelSet = canvaSkySet('Weekly Wheel')
  const grimoireSets = [
    canvaSkySet('Phases of Moon'),
    canvaSkySet('Ostara'),
    canvaSkySet('Samhain'),
    canvaSkySet('Yule'),
  ].filter((x): x is NonNullable<typeof x> => Boolean(x))

  return (
    <main style={page}>
      <p style={muted}><a href="/community" style={link}>Community Home</a> / Today’s Sky &amp; Wheel of the Week</p>
      <H1>Today’s Sky &amp; Wheel of the Week</H1>
      <p style={{ ...muted, fontSize: 14 }}>Want gentle moon &amp; Sabbat notifications (with Southern Hemisphere support)? <a href="/community/settings/reminders" style={link}>Manage Opt-In Reminders →</a></p>
      <p style={muted}>
        These sky details are for {sky.localDate} ({sky.timeZone.replaceAll('_', ' ')}), and we work them out without sharing your activity with anyone else.
        We show the moon as it is expected to appear at 9:00 PM local time tonight. Please use it as a guide for reflection, since the exact phase may differ slightly.
      </p>

      <SkyStrip initial={sky} />

      {sky.nextSabbat?.slug === 'yule' && sky.localDate <= '2026-12-21' ? (
        <Card style={{ borderColor: 'var(--accent)', background: 'var(--raised)' }}>
          <strong>Join us for the Solstice Gathering</strong>
          <p style={{ margin: '6px 0 0' }}>
            The astronomical Winter Solstice (Yule) is Monday, Dec 21, 2026. Our community gathering,{' '}
            <em>The Longest Night &amp; The Returning Light</em>, is Sunday, Dec 20, 2026.{' '}
            <a href="/community/events" style={link}>See Events &amp; RSVP →</a>
          </p>
        </Card>
      ) : null}

      <LatestGuildPosts posts={guildPosts.posts} demo={guildPosts.demo} />

      <H2>Wheel of the Week</H2>
      <p style={muted}>Each day of the week has its own traditional theme and host guilds.</p>
      <div style={{ display: 'grid', gap: 10 }}>
        {WHEEL_OF_THE_WEEK.map(day => {
          const isToday = day.dayIndex === sky.wheel.dayIndex
          const ruler = WEEKDAY_PLANET[day.dayIndex]
          return (
            <Card key={day.weekday} style={{ marginBottom: 0, borderColor: isToday ? 'var(--accent)' : 'var(--line)', borderWidth: isToday ? 2 : 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 9 }}>
                  {ruler ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={ruler.imagePath}
                      alt={ruler.planet}
                      title={'Ruled by ' + ruler.planet}
                      width={22}
                      height={22}
                      style={{ width: 22, height: 22, objectFit: 'contain', flexShrink: 0 }}
                    />
                  ) : null}
                  <span>
                    {day.weekday} — {day.theme}
                    {isToday ? <span style={{ marginLeft: 8, fontSize: 12, color: 'var(--accent)' }}>● Today</span> : null}
                  </span>
                </strong>
                <span style={{ fontSize: 13 }}>
                  {day.guilds.map((g, i) => (
                    <span key={g.id}>
                      {i ? ' · ' : ''}
                      <a href={'/community/guilds/' + g.id} style={link}>{g.name}</a>
                    </span>
                  ))}
                  {day.extraHref ? <> · <a href={day.extraHref} style={link}>{day.extraLabel}</a></> : null}
                </span>
              </div>
              <p style={{ ...muted, margin: '6px 0 0' }}>{day.summary}</p>
            </Card>
          )
        })}
      </div>

      <H2>Upcoming Wheel of the Year Sabbats</H2>
      <Card>
        <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 8 }}>
          {upcomingSabbats.map(s => (
            <li key={s.slug + s.date} style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, borderBottom: '1px solid var(--line)', paddingBottom: 6 }}>
              <a href={s.codexHref} style={{ ...link, fontWeight: 600 }}>{s.name}</a>
              <span style={muted}>{s.date}</span>
            </li>
          ))}
        </ul>
      </Card>

      <SkyWheelShowcase emblemSrc={emblemSrc} weeklyWheel={weeklyWheelSet} grimoireSets={grimoireSets} />
    </main>
  )
}

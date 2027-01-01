'use client'

import { useEffect, useMemo, useState } from 'react'
import { WEEKDAY_PLANET } from '@/lib/community/sky'
import {
  buildSkyPageModel,
  countdownLabel,
  nextSabbatLine,
  type SkyHemisphere,
  type SkyPageModel,
} from './model'
import './sky.css'

export interface GrimoireSet {
  id: string
  title: string
  items: { src: string; description: string; page: number }[]
}

const WEEK_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function polar(cx: number, cy: number, r: number, angleDeg: number) {
  const a = ((angleDeg - 90) * Math.PI) / 180
  return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) }
}

function segmentPath(index: number) {
  const start = index * (360 / 7) - 360 / 14
  const end = start + 360 / 7
  const outerStart = polar(160, 160, 148, start)
  const outerEnd = polar(160, 160, 148, end)
  const innerEnd = polar(160, 160, 78, end)
  const innerStart = polar(160, 160, 78, start)
  return [
    'M', outerStart.x, outerStart.y,
    'A', 148, 148, 0, 0, 1, outerEnd.x, outerEnd.y,
    'L', innerEnd.x, innerEnd.y,
    'A', 78, 78, 0, 0, 0, innerStart.x, innerStart.y,
    'Z',
  ].join(' ')
}

function seasonSetTitle(season: SkyPageModel['season']) {
  if (season === 'winter') return 'yule'
  if (season === 'spring') return 'ostara'
  if (season === 'autumn') return 'samhain'
  return 'phases'
}

export default function SkyExperience({
  initial,
  timeZone,
  hemisphere,
  grimoireSets,
  showSolstice,
}: {
  initial: SkyPageModel
  timeZone: string
  hemisphere: SkyHemisphere
  grimoireSets: GrimoireSet[]
  showSolstice: boolean
}) {
  const [model, setModel] = useState(initial)
  const [selected, setSelected] = useState(initial.wheel.dayIndex)
  const orderedSets = useMemo(() => {
    const key = seasonSetTitle(model.season)
    return [...grimoireSets].sort((a, b) => {
      const aHit = a.title.toLowerCase().includes(key) ? 0 : 1
      const bHit = b.title.toLowerCase().includes(key) ? 0 : 1
      return aHit - bHit
    })
  }, [grimoireSets, model.season])
  const [activeSet, setActiveSet] = useState(orderedSets[0]?.id ?? '')

  useEffect(() => {
    const refresh = () => {
      const next = buildSkyPageModel(new Date(), timeZone, hemisphere)
      setModel(next)
    }
    refresh()
    const now = new Date()
    const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 1, 0)
    const timer = window.setTimeout(refresh, Math.max(60000, nextMidnight.getTime() - now.getTime()))
    return () => window.clearTimeout(timer)
  }, [timeZone, hemisphere])

  useEffect(() => {
    setSelected(model.wheel.dayIndex)
  }, [model.wheel.dayIndex])

  useEffect(() => {
    if (orderedSets[0]) setActiveSet(orderedSets[0].id)
  }, [orderedSets])

  const chosen = model.week.find(d => d.dayIndex === selected) ?? model.wheel
  const chosenPlanet = WEEKDAY_PLANET[chosen.dayIndex]
  const host = model.wheel.guilds[0]

  // Sunday is at the top of the wheel, then the week runs clockwise.
  const wheelOrder = [6, 0, 1, 2, 3, 4, 5]

  function move(delta: number) {
    const i = wheelOrder.indexOf(selected)
    const next = wheelOrder[(i + delta + wheelOrder.length) % wheelOrder.length]
    setSelected(next)
    const el = document.getElementById('sky-day-' + next)
    el?.focus()
  }

  return (
    <div className="sky-page">
      <p className="sky-crumb"><a href="/community">Community Home</a> / Today’s Sky</p>

      <div className="sky-toolbar">
        <details className="sky-info">
          <summary className="sky-icon-btn" aria-label="How we figure this">ⓘ</summary>
          <div className="sky-info-pop">
            <strong>How we figure this</strong>
            <p>
              These sky details are for {model.dateLabel} in {model.timeZone.replaceAll('_', ' ')}.
              We show the moon as it is expected to appear at 9:00 PM local time tonight.
              Please use it as a guide for reflection, since the exact phase may differ slightly.
              The Wheel of the Year follows the {model.hemisphere === 'south' ? 'Southern' : 'Northern'} Hemisphere.
            </p>
          </div>
        </details>
        <a className="sky-icon-btn" href="/community/settings/reminders" aria-label="Moon reminders">
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M6 9a6 6 0 1 1 12 0c0 4 1.5 5.5 1.5 5.5H4.5S6 13 6 9Z" />
            <path d="M10 18a2 2 0 0 0 4 0" />
          </svg>
          Moon reminders
        </a>
      </div>

      <section className="sky-hero" aria-labelledby="sky-tonight-title">
        <div className="sky-stars" aria-hidden="true" />
        <div className="sky-stars-2" aria-hidden="true" />
        <p className="sky-kicker">Tonight’s moon</p>
        <h1 id="sky-tonight-title">Today’s Sky</h1>
        <p className="sky-date">{model.dateLabel}</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className={'sky-moon' + (model.hemisphere === 'south' ? ' is-south' : '')}
          src={model.moon.image}
          alt={model.moon.phase + ' tonight'}
          width={240}
          height={240}
        />
        <h2 className="sky-phase">{model.moon.phase}</h2>
        <p className="sky-meta">{model.moon.illuminationPct}% illuminated · Moon in {model.moon.sign}</p>
        <p className="sky-meaning">{model.moon.meaning}</p>
        <div className="sky-chips">
          {model.nextFull && (
            <a className="sky-chip" href="/community/codex/full-moons">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/planner-2027/moon-full.png" alt="" />
              {countdownLabel('full', model.nextFull.daysUntil, model.nextFull.name)}
            </a>
          )}
          {model.nextNew && (
            <a className="sky-chip" href="/community/codex/new-moons">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/planner-2027/moon-new.png" alt="" />
              {countdownLabel('new', model.nextNew.daysUntil, 'New Moon')}
            </a>
          )}
        </div>
      </section>

      {showSolstice ? (
        <section className="sky-solstice">
          <strong>Join us for the Solstice Gathering</strong>
          <p style={{ margin: '6px 0 0' }}>
            The astronomical Winter Solstice (Yule) is Monday, December 21, 2026. Our community gathering,{' '}
            <em>The Longest Night &amp; The Returning Light</em>, is Sunday, December 20, 2026.{' '}
            <a href="/community/events">See Events &amp; RSVP →</a>
          </p>
        </section>
      ) : null}

      <section className="sky-ribbon" aria-label="Today on the Wheel of the Week">
        <div className="sky-ribbon-main">
          {model.planetImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={model.planetImage} alt="" />
          ) : null}
          <div>
            <h2>{model.wheel.theme}</h2>
            <p>{model.weekday} is ruled by {model.planet}.</p>
          </div>
        </div>
        {host ? (
          <a className="sky-guild-link" href={'/community/guilds/' + host.id}>Visit {host.name}</a>
        ) : null}
      </section>

      <section className="sky-section" aria-labelledby="sky-week-title">
        <h2 id="sky-week-title">Wheel of the Week</h2>
        <p className="sky-lead">Tap a day to see its theme and the guilds who host it.</p>
        <div className="sky-wheel-wrap">
          <div
            className="sky-wheel"
            role="radiogroup"
            aria-label="Days of the week"
            onKeyDown={e => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); move(1) }
              if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); move(-1) }
            }}
          >
            <svg viewBox="0 0 320 320" aria-hidden="true">
              {wheelOrder.map((dayIndex, i) => {
                const isToday = dayIndex === model.wheel.dayIndex
                const isSelected = dayIndex === selected
                return (
                  <path
                    key={dayIndex}
                    className="sky-seg-shape"
                    d={segmentPath(i)}
                    fill={isToday ? '#8f5b52' : isSelected ? '#3a2044' : '#2a1531'}
                    stroke={isToday ? '#f0d2c8' : '#d4a496'}
                    strokeWidth={isToday ? 3 : 1.2}
                    opacity={isToday ? 1 : 0.95}
                  />
                )
              })}
              <circle cx="160" cy="160" r="70" fill="#1e0c23" stroke="#d4a496" strokeWidth="1" />
              <image href={model.moon.image} x="112" y="112" width="96" height="96" preserveAspectRatio="xMidYMid meet" />
            </svg>
            {wheelOrder.map((dayIndex, i) => {
              const day = model.week.find(d => d.dayIndex === dayIndex)
              const planet = WEEKDAY_PLANET[dayIndex]
              const pos = polar(50, 50, 34, i * (360 / 7))
              if (!day) return null
              return (
                <button
                  key={dayIndex}
                  id={'sky-day-' + dayIndex}
                  type="button"
                  role="radio"
                  aria-checked={selected === dayIndex}
                  aria-label={day.weekday + ', ' + day.theme + (dayIndex === model.wheel.dayIndex ? ', today' : '')}
                  className="sky-day-btn"
                  style={{ left: pos.x + '%', top: pos.y + '%' }}
                  onClick={() => setSelected(dayIndex)}
                >
                  {planet ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={planet.imagePath.replace(".png", "-ivory.png")} alt="" />
                  ) : null}
                  {day.weekday.slice(0, 3)}
                </button>
              )
            })}
          </div>
          <div className="sky-panel" aria-live="polite">
            <h3>{chosen.weekday} · {chosen.theme}</h3>
            <p>
              {chosen.weekday} is ruled by {chosenPlanet?.planet ?? 'its planet'}.
              {chosen.dayIndex === model.wheel.dayIndex ? ' This is today.' : ''}
            </p>
            <p>{chosen.summary}</p>
            <div className="sky-guilds">
              {chosen.guilds.map(g => (
                <a key={g.id} href={'/community/guilds/' + g.id}>{g.name}</a>
              ))}
              {chosen.extraHref ? <a href={chosen.extraHref}>{chosen.extraLabel}</a> : null}
            </div>
          </div>
        </div>
      </section>

      <section className="sky-section" aria-labelledby="sky-year-title">
        <h2 id="sky-year-title">Wheel of the Year</h2>
        <p className="sky-lead">The eight Sabbats, with today marked along the way.</p>
        <div className="sky-year">
          {model.year.map(s => (
            <a
              key={s.key + s.date}
              className={'sky-year-item is-' + s.state}
              href={s.href}
            >
              {s.state === 'past' && model.year.some(x => x.state === 'next' || x.state === 'today') && s.date === model.year.find(x => x.state === 'past')?.date ? (
                <span className="sky-now">Now</span>
              ) : null}
              {s.state === 'today' ? <span className="sky-now">Now</span> : null}
              <strong style={{ color: "#fcf4f3" }}>{s.name}</strong>
              <span>{s.dateLabel}</span>
            </a>
          ))}
        </div>
        {model.nextSabbat ? (
          <a className="sky-next-card" href={model.nextSabbat.href}>
            <h3>{nextSabbatLine(model.nextSabbat)}</h3>
            <p style={{ margin: 0 }}>Open this Sabbat in The Purple Door Compendium.</p>
          </a>
        ) : null}
      </section>

      <section className="sky-section" aria-labelledby="sky-month-title">
        <h2 id="sky-month-title">This month’s moons</h2>
        <p className="sky-lead">{model.monthLabel}</p>
        <div className="sky-cal" role="grid" aria-label={'Moon calendar for ' + model.monthLabel}>
          {WEEK_LABELS.map(d => <div key={d} className="sky-cal-head">{d}</div>)}
          {Array.from({ length: model.leadingBlanks }).map((_, i) => <div key={'b' + i} />)}
          {model.monthDays.map(d => (
            <div
              key={d.date}
              className={
                'sky-cal-day' +
                (d.isToday ? ' is-today' : '') +
                (d.mark ? ' is-' + d.mark : '')
              }
              title={d.phase}
            >
              <div>{d.day}</div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={d.image} alt={d.phase} />
            </div>
          ))}
        </div>
        <div className="sky-legend">
          <span>Outlined days are full, new, or quarter moons.</span>
          <span>Today has a rose copper outline.</span>
        </div>
      </section>

      <details className="sky-lore">
        <summary>Moon lore &amp; grimoire pages</summary>
        <p className="sky-lead">Swipe through the illustrated pages. This season’s pages are shown first.</p>
        <div className="sky-lore-tabs">
          {orderedSets.map(s => (
            <button
              key={s.id}
              type="button"
              aria-pressed={activeSet === s.id}
              onClick={() => setActiveSet(s.id)}
            >
              {s.title}
            </button>
          ))}
        </div>
        {orderedSets.filter(s => s.id === activeSet).map(s => (
          <div key={s.id} className="sky-gallery" tabIndex={0} aria-label={s.title + ' pages'}>
            {s.items.map(it => (
              <figure key={it.src}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={it.src} alt={it.description || s.title + ' page ' + it.page} loading="lazy" />
                <figcaption>{it.description || 'Page ' + it.page}</figcaption>
              </figure>
            ))}
          </div>
        ))}
      </details>
    </div>
  )
}

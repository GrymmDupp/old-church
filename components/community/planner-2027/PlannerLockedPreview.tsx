'use client'

import { useState } from 'react'
import { PLANNER_2027_DATA } from '@/lib/planner-2027/data'
import { DropInImage, MoonPhaseMedallion, WaxSealEmblem } from './PlannerArtwork'

const FEATURES = [
  {
    title: 'Day 1 → Day 366 Letter to Self',
    text: 'Write a letter on January 1, 2027, seal it with a Hearth Copper wax seal, and reopen it on Day 366 alongside a reflection page.',
  },
  {
    title: '2027 Year-at-a-Glance & Monthly Views',
    text: 'Monthly mantras, birth flowers, birthstones, zodiac notes, appointments, goals, important dates, all 8 Sabbats, 25 moon events, and retrogrades.',
  },
  {
    title: 'Daily & Weekly Majickal Spreads',
    text: 'All 365 + 1 days with Soul Care Sunday, Majickal Monday, Tarot Tuesday, Wortcunning Wednesday + weekly Wort of the Week, Deep Dive prompts, reminders, and wishlists.',
  },
  {
    title: 'Built-In Correspondence & Moon Guides',
    text: 'Sunday–Saturday Daily Majick tables, Working with the Majick of the Moon phase guide, Birth Flowers, and Birth Stones always one tap away.',
  },
]

export default function PlannerLockedPreview() {
  const [peekTab, setPeekTab] = useState<'month' | 'daily' | 'moon'>('month')
  const jan = PLANNER_2027_DATA.months[0]
  const janMoons = PLANNER_2027_DATA.moons.filter(m => m.date.startsWith('2027-01'))
  const sampleSun = PLANNER_2027_DATA.dailyMajick[0]
  const sampleWort = PLANNER_2027_DATA.wortsOfWeek[0]

  return (
    <main style={{ maxWidth: 960, margin: '0 auto', padding: '28px 18px 64px', color: '#fcf4f3' }}>
      <div
        style={{
          position: 'relative',
          overflow: 'hidden',
          borderRadius: 20,
          border: '1px solid rgba(212, 164, 150, 0.42)',
          background:
            'radial-gradient(ellipse at 18% 12%, rgba(143, 91, 82, 0.34), transparent 55%), linear-gradient(155deg, rgba(42, 21, 49, 0.94), rgba(30, 12, 35, 0.96))',
          padding: '32px 26px',
          boxShadow: '0 22px 54px rgba(12, 3, 16, 0.5)',
          marginBottom: 24,
        }}
      >

          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={PLANNER_2027_DATA.assets.borders?.cornerTopLeft}
            alt=""
            aria-hidden="true"
            style={{ position: 'absolute', top: 0, left: 0, width: 112, height: 'auto', opacity: 0.2, pointerEvents: 'none', userSelect: 'none' }}
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={PLANNER_2027_DATA.assets.borders?.cornerBottomRight}
            alt=""
            aria-hidden="true"
            style={{ position: 'absolute', bottom: 0, right: 0, width: 116, height: 'auto', opacity: 0.2, pointerEvents: 'none', userSelect: 'none' }}
          />
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 22, alignItems: 'center', justifyContent: 'space-between', position: 'relative' }}>
          <div style={{ flex: '1 1 320px' }}>
            <span
              style={{
                display: 'inline-block',
                padding: '4px 12px',
                borderRadius: 999,
                background: 'rgba(143, 91, 82, 0.28)',
                border: '1px solid rgba(212, 164, 150, 0.45)',
                color: '#d4a496',
                fontSize: 12,
                letterSpacing: '0.09em',
                textTransform: 'uppercase',
                marginBottom: 12,
              }}
            >
              Paid Community Add-On • 2027 Edition
            </span>
            <h1 style={{ margin: '0 0 6px', fontSize: 34, lineHeight: 1.15, color: '#fcf4f3' }}>
              The Purple Door 2027 Daily Majickal Planner
            </h1>
            {PLANNER_2027_DATA.assets.divider && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={PLANNER_2027_DATA.assets.divider}
                alt=""
                aria-hidden="true"
                style={{ width: 190, height: 'auto', opacity: 0.5, margin: '4px 0 10px', display: 'block', pointerEvents: 'none' }}
              />
            )}
            <p style={{ margin: '0 0 18px', color: '#cbbdd0', fontSize: 16, lineHeight: 1.6 }}>
              A living digital companion inspired by our 142-page seasonal planner — woven with 2027 moon phases,
              Sabbats, retrogrades, daily correspondences, weekly Worts, and a sealed Day 1 → Day 366 Letter to Self.
            </p>
            <div
              style={{
                display: 'inline-flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: 10,
                padding: '12px 18px',
                borderRadius: 12,
                background: '#8f5b52',
                border: '1px solid rgba(212, 164, 150, 0.55)',
                color: '#fcf4f3',
                fontSize: 15,
              }}
            >
              <span>🔒</span>
              <span>Paid Community Add-On • Ask Gussy &amp; Grymm to unlock</span>
            </div>
            <p style={{ margin: '10px 0 0', fontSize: 13, color: '#cbbdd0' }}>
              Once unlocked on your member profile, every spread saves privately to your account.
            </p>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
            <WaxSealEmblem size={108} imagePath={PLANNER_2027_DATA.assets.waxSeal} />
            <span style={{ fontSize: 12, color: '#d4a496', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
              Day 1 → Day 366
            </span>
          </div>
        </div>
      </div>

      <h2 style={{ color: '#d4a496', fontSize: 24, margin: '0 0 14px' }}>What’s Inside</h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14, marginBottom: 28 }}>
        {FEATURES.map(f => (
          <div
            key={f.title}
            style={{
              background: 'rgba(42, 21, 49, 0.8)',
              border: '1px solid rgba(212, 164, 150, 0.28)',
              borderRadius: 14,
              padding: 18,
            }}
          >
            <strong style={{ display: 'block', color: '#d4a496', fontSize: 17, marginBottom: 6 }}>{f.title}</strong>
            <p style={{ margin: 0, color: '#cbbdd0', fontSize: 14, lineHeight: 1.55 }}>{f.text}</p>
          </div>
        ))}
      </div>

      <div
        style={{
          background: 'rgba(38, 17, 48, 0.85)',
          border: '1px solid rgba(212, 164, 150, 0.34)',
          borderRadius: 16,
          padding: 20,
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 14 }}>
          <h2 style={{ margin: 0, fontSize: 22, color: '#fcf4f3' }}>Sample Peek Inside</h2>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {([
              ['month', 'January 2027'],
              ['daily', 'Soul Care Sunday'],
              ['moon', 'Moon Guide'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setPeekTab(key)}
                style={{
                  padding: '6px 12px',
                  borderRadius: 999,
                  border: peekTab === key ? '1px solid #d4a496' : '1px solid rgba(212, 164, 150, 0.24)',
                  background: peekTab === key ? '#8f5b52' : 'rgba(19, 6, 24, 0.5)',
                  color: '#fcf4f3',
                  fontFamily: 'inherit',
                  fontSize: 13,
                  cursor: 'pointer',
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {peekTab === 'month' && (
          <div style={{ display: 'grid', gap: 12 }}>
            <div style={{ padding: 14, borderRadius: 12, background: 'rgba(54, 32, 62, 0.65)', border: '1px solid rgba(212, 164, 150, 0.22)' }}>
              <div style={{ fontSize: 12, color: '#d4a496', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
                January 2027 Mantra
              </div>
              <p style={{ margin: '6px 0 0', fontSize: 18, fontStyle: 'italic', color: '#fcf4f3' }}>“{jan.mantra}”</p>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10 }}>
              <div style={{ padding: 12, borderRadius: 10, background: 'rgba(19, 6, 24, 0.45)', border: '1px solid rgba(212, 164, 150, 0.16)', display: 'flex', alignItems: 'center', gap: 10 }}>
                {jan.birthFlowerImage && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={jan.birthFlowerImage} alt={jan.birthFlower} style={{ width: 46, height: 46, objectFit: 'contain', flexShrink: 0 }} />
                )}
                <div>
                  <div style={{ fontSize: 12, color: '#d4a496' }}>Birth Flower</div>
                  <div>{jan.birthFlower}</div>
                </div>
              </div>
              <div style={{ padding: 12, borderRadius: 10, background: 'rgba(19, 6, 24, 0.45)', border: '1px solid rgba(212, 164, 150, 0.16)', display: 'flex', alignItems: 'center', gap: 10 }}>
                {jan.birthStoneImage && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={jan.birthStoneImage} alt={jan.birthStone} style={{ width: 46, height: 46, objectFit: 'contain', flexShrink: 0 }} />
                )}
                <div>
                  <div style={{ fontSize: 12, color: '#d4a496' }}>Birthstone</div>
                  <div>{jan.birthStone}</div>
                </div>
              </div>
              <div style={{ padding: 12, borderRadius: 10, background: 'rgba(19, 6, 24, 0.45)', border: '1px solid rgba(212, 164, 150, 0.16)', display: 'flex', alignItems: 'center', gap: 10 }}>
                <MoonPhaseMedallion phase="full" size={44} imagePath={PLANNER_2027_DATA.assets.wolfFullMoon ?? PLANNER_2027_DATA.assets.moonPhases.full} />
                <div>
                  <div style={{ fontSize: 12, color: '#d4a496' }}>Moons</div>
                  {janMoons.map(m => (
                    <div key={m.date} style={{ fontSize: 13, color: '#cbbdd0' }}>
                      {m.name} ({m.date.slice(5)})
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {peekTab === 'daily' && (
          <div style={{ display: 'grid', gap: 10 }}>
            <div style={{ padding: 14, borderRadius: 12, background: 'rgba(54, 32, 62, 0.65)', border: '1px solid rgba(212, 164, 150, 0.22)' }}>
              <strong style={{ color: '#d4a496', fontSize: 18, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <DropInImage
                  src={sampleSun.imagePath}
                  alt={sampleSun.planet}
                  style={{ width: 24, height: 24, objectFit: 'contain' }}
                  fallback={<span>{sampleSun.planetSymbol}</span>}
                />
                <span>{sampleSun.themeTitle}</span>
              </strong>
              <p style={{ margin: '6px 0 0', color: '#cbbdd0', fontSize: 14 }}>{sampleSun.promptHint}</p>
              <div style={{ marginTop: 10, fontSize: 13, color: '#fcf4f3' }}>
                Wort of the Week: <span style={{ color: '#d4a496' }}>{sampleWort.wort}</span> — {sampleWort.correspondence}
              </div>
            </div>
          </div>
        )}

        {peekTab === 'moon' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
            {PLANNER_2027_DATA.moonGuide.slice(0, 4).map(m => (
              <div
                key={m.key}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  padding: 12,
                  borderRadius: 12,
                  background: 'rgba(54, 32, 62, 0.6)',
                  border: '1px solid rgba(212, 164, 150, 0.2)',
                }}
              >
                <MoonPhaseMedallion phase={m.key} size={46} imagePath={m.imagePath} />
                <div>
                  <strong style={{ fontSize: 14, color: '#d4a496' }}>{m.name}</strong>
                  <div style={{ fontSize: 12, color: '#cbbdd0' }}>{m.energy}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <p style={{ marginTop: 22, fontSize: 14, color: '#cbbdd0', textAlign: 'center' }}>
        Want access for your account? Reach out to Gussy &amp; Grymm at Soul Care Sunday or in{' '}
        <a href="/community/chat" style={{ color: '#d4a496' }}>community chat</a>.
      </p>
    </main>
  )
}

'use client'

import { useState } from 'react'
import { PLANNER_2027_DATA } from '@/lib/planner-2027/data'
import { DropInImage, MoonPhaseMedallion } from './PlannerArtwork'

type RefSubTab = 'daily' | 'moon' | 'flowers' | 'stones'

export default function ReferenceView() {
  const [sub, setSub] = useState<RefSubTab>('daily')

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {([
          ['daily', 'Daily Majick (Sun–Sat)'],
          ['moon', 'Majick of the Moon'],
          ['flowers', 'Birth Flowers'],
          ['stones', 'Birth Stones'],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setSub(key)}
            style={{
              padding: '7px 14px',
              borderRadius: 999,
              border: sub === key ? '1px solid #d4a496' : '1px solid rgba(212, 164, 150, 0.24)',
              background: sub === key ? '#8f5b52' : 'rgba(42, 21, 49, 0.72)',
              color: '#fcf4f3',
              fontFamily: 'inherit',
              fontSize: 14,
              cursor: 'pointer',
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {sub === 'daily' && (
        <div
          style={{
            background: 'rgba(38, 17, 48, 0.84)',
            border: '1px solid rgba(212, 164, 150, 0.28)',
            borderRadius: 16,
            padding: 18,
            overflowX: 'auto',
          }}
        >
          <h2 style={{ margin: '0 0 6px', fontSize: 24, color: '#d4a496' }}>Daily Majick Correspondences</h2>
          <p style={{ margin: '0 0 14px', color: '#cbbdd0', fontSize: 14 }}>
            Planetary rulers, elements, colors, metals, herbs, and stones for each day of the week.
          </p>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14, minWidth: 660 }}>
            <thead>
              <tr style={{ borderBottom: '1px solid rgba(212, 164, 150, 0.35)', textAlign: 'left', color: '#d4a496' }}>
                <th style={{ padding: '10px 8px' }}>Day &amp; Theme</th>
                <th style={{ padding: '10px 8px' }}>Planet / Element</th>
                <th style={{ padding: '10px 8px' }}>Colors &amp; Metals</th>
                <th style={{ padding: '10px 8px' }}>Herbs</th>
                <th style={{ padding: '10px 8px' }}>Stones</th>
                <th style={{ padding: '10px 8px' }}>Intentions</th>
              </tr>
            </thead>
            <tbody>
              {PLANNER_2027_DATA.dailyMajick.map(day => (
                <tr key={day.weekday} style={{ borderBottom: '1px solid rgba(212, 164, 150, 0.14)', verticalAlign: 'top' }}>
                  <td style={{ padding: '12px 8px' }}>
                    <strong style={{ color: '#fcf4f3', display: 'block' }}>{day.dayName}</strong>
                    <span style={{ color: '#d4a496', fontSize: 13 }}>{day.themeTitle}</span>
                  </td>
                  <td style={{ padding: '12px 8px', color: '#cbbdd0' }}>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                      <DropInImage
                        src={day.imagePath}
                        alt={day.planet}
                        style={{ width: 22, height: 22, objectFit: 'contain', flexShrink: 0 }}
                        fallback={<span style={{ fontSize: 16, color: '#d4a496' }}>{day.planetSymbol}</span>}
                      />
                      <span>{day.planet}</span>
                    </div>
                    <div style={{ fontSize: 12, opacity: 0.85, marginTop: 2 }}>{day.element}</div>
                  </td>
                  <td style={{ padding: '12px 8px', color: '#cbbdd0' }}>
                    {day.colors.join(', ')}
                    <div style={{ fontSize: 12, color: '#d4a496', marginTop: 2 }}>{day.metals.join(', ')}</div>
                  </td>
                  <td style={{ padding: '12px 8px', color: '#cbbdd0' }}>{day.herbs.join(', ')}</td>
                  <td style={{ padding: '12px 8px', color: '#cbbdd0' }}>{day.stones.join(', ')}</td>
                  <td style={{ padding: '12px 8px', color: '#fcf4f3' }}>{day.intentions.join(', ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {sub === 'moon' && (
        <div style={{ display: 'grid', gap: 14 }}>
          <div style={{ padding: '0 2px' }}>
            <h2 style={{ margin: '0 0 4px', fontSize: 24, color: '#d4a496' }}>Working with the Majick of the Moon</h2>
            <p style={{ margin: 0, color: '#cbbdd0', fontSize: 14 }}>
              Align intentions, altar tending, and rest across the eight lunar phases with Gussy’s lunar artwork.
            </p>
            {PLANNER_2027_DATA.assets.moonCycleStrip && (
              <div style={{ marginTop: 12, padding: '10px 14px', borderRadius: 14, background: 'rgba(19, 6, 24, 0.55)', border: '1px solid rgba(212, 164, 150, 0.22)' }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={PLANNER_2027_DATA.assets.moonCycleStrip}
                  alt="Full lunar cycle strip from New Moon through Waning Crescent"
                  style={{ width: '100%', height: 'auto', display: 'block', borderRadius: 6 }}
                />
              </div>
            )}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14 }}>
            {PLANNER_2027_DATA.moonGuide.map(m => (
              <div
                key={m.key}
                style={{
                  background: 'rgba(38, 17, 48, 0.84)',
                  border: '1px solid rgba(212, 164, 150, 0.26)',
                  borderRadius: 16,
                  padding: 16,
                  display: 'grid',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <MoonPhaseMedallion phase={m.key} size={56} imagePath={m.imagePath} />
                  <div>
                    <strong style={{ color: '#fcf4f3', fontSize: 18, display: 'block' }}>{m.name}</strong>
                    <span style={{ color: '#d4a496', fontSize: 13 }}>{m.energy}</span>
                  </div>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {m.bestFor.map(tag => (
                    <span
                      key={tag}
                      style={{
                        fontSize: 12,
                        padding: '3px 9px',
                        borderRadius: 999,
                        background: 'rgba(143, 91, 82, 0.24)',
                        border: '1px solid rgba(212, 164, 150, 0.3)',
                        color: '#fcf4f3',
                      }}
                    >
                      {tag}
                    </span>
                  ))}
                </div>
                <p style={{ margin: 0, fontSize: 13, color: '#cbbdd0' }}>
                  <strong style={{ color: '#d4a496' }}>Altar note:</strong> {m.altarNote}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {sub === 'flowers' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 12 }}>
          {PLANNER_2027_DATA.birthFlowers.map(f => (
            <div
              key={f.month}
              style={{
                background: 'rgba(38, 17, 48, 0.84)',
                border: '1px solid rgba(212, 164, 150, 0.26)',
                borderRadius: 14,
                padding: 15,
                display: 'grid',
                gap: 6,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontSize: 12, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#d4a496' }}>
                  {f.monthName}
                </span>
                <DropInImage
                  src={f.imagePath}
                  alt={f.primary}
                  style={{ width: 48, height: 48, objectFit: 'contain', borderRadius: 6 }}
                  fallback={<span style={{ fontSize: 18, color: '#d4a496' }} aria-hidden="true">✿</span>}
                />
              </div>
              <strong style={{ color: '#fcf4f3', fontSize: 18 }}>
                {f.primary}
                {f.secondary ? <span style={{ color: '#cbbdd0', fontWeight: 400, fontSize: 14 }}> &amp; {f.secondary}</span> : null}
              </strong>
              <div style={{ fontSize: 13, color: '#d4a496' }}>{f.meaning}</div>
              <p style={{ margin: 0, fontSize: 13, color: '#cbbdd0' }}>{f.folkloreNote}</p>
            </div>
          ))}
        </div>
      )}

      {sub === 'stones' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 12 }}>
          {PLANNER_2027_DATA.birthStones.map(s => (
            <div
              key={s.month}
              style={{
                background: 'rgba(38, 17, 48, 0.84)',
                border: '1px solid rgba(212, 164, 150, 0.26)',
                borderRadius: 14,
                padding: 15,
                display: 'grid',
                gap: 6,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontSize: 12, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#d4a496' }}>
                  {s.monthName}
                </span>
                <DropInImage
                  src={s.imagePath}
                  alt={s.primary}
                  style={{ width: 48, height: 48, objectFit: 'contain', borderRadius: 6 }}
                  fallback={<span style={{ fontSize: 18, color: '#d4a496' }} aria-hidden="true">◈</span>}
                />
              </div>
              <strong style={{ color: '#fcf4f3', fontSize: 18 }}>
                {s.primary}
                {s.secondary ? <span style={{ color: '#cbbdd0', fontWeight: 400, fontSize: 14 }}> · {s.secondary}</span> : null}
              </strong>
              <div style={{ fontSize: 13, color: '#d4a496' }}>{s.meaning}</div>
              <p style={{ margin: 0, fontSize: 13, color: '#cbbdd0' }}>{s.correspondenceNote}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

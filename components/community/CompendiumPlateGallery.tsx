'use client'
import { useMemo, useState } from 'react'
import type { PlantPlate, WortCard, StonePlate } from '@/lib/community/canva-assets'
import { card as cardStyle, btn, input, muted } from './ui'

type PlateTab = 'plants' | 'worts' | 'stones'

export default function CompendiumPlateGallery({
  plants,
  worts,
  stones,
  initialTab = 'plants',
}: {
  plants: PlantPlate[]
  worts: WortCard[]
  stones: StonePlate[]
  initialTab?: PlateTab
}) {
  const [tab, setTab] = useState<PlateTab>(initialTab)
  const [query, setQuery] = useState('')
  const [lightbox, setLightbox] = useState<{ src: string; title: string; body?: string } | null>(null)

  const q = query.trim().toLowerCase()
  const filteredPlants = useMemo(() => q ? plants.filter(p => p.name.toLowerCase().includes(q) || p.text.toLowerCase().includes(q)) : plants, [plants, q])
  const filteredWorts = useMemo(() => q ? worts.filter(w => w.wort.toLowerCase().includes(q) || w.keywords.toLowerCase().includes(q)) : worts, [worts, q])
  const filteredStones = useMemo(() => q ? stones.filter(s => s.stone.toLowerCase().includes(q) || s.text.toLowerCase().includes(q)) : stones, [stones, q])

  const countText = tab === 'plants'
    ? filteredPlants.length + ' of ' + plants.length + ' plant plates'
    : tab === 'worts'
    ? filteredWorts.length + ' of ' + worts.length + ' Wortcunning Wednesday plates'
    : filteredStones.length + ' of ' + stones.length + ' stone plates'

  return (
    <div>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
        <button
          type="button"
          onClick={() => setTab('plants')}
          style={{
            ...btn,
            background: tab === 'plants' ? '#8f5b52' : 'var(--surface)',
            color: tab === 'plants' ? '#fcf4f3' : '#d4a496',
            border: '1px solid ' + (tab === 'plants' ? '#d4a496' : 'var(--line)'),
            fontWeight: 600,
          }}
        >
          Plants A–C ({plants.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('worts')}
          style={{
            ...btn,
            background: tab === 'worts' ? '#8f5b52' : 'var(--surface)',
            color: tab === 'worts' ? '#fcf4f3' : '#d4a496',
            border: '1px solid ' + (tab === 'worts' ? '#d4a496' : 'var(--line)'),
            fontWeight: 600,
          }}
        >
          Wortcunning Wednesday ({worts.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('stones')}
          style={{
            ...btn,
            background: tab === 'stones' ? '#8f5b52' : 'var(--surface)',
            color: tab === 'stones' ? '#fcf4f3' : '#d4a496',
            border: '1px solid ' + (tab === 'stones' ? '#d4a496' : 'var(--line)'),
            fontWeight: 600,
          }}
        >
          Alchemist Stones ({stones.length})
        </button>
      </div>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 16 }}>
        <input
          type="search"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search plates by name or correspondence…"
          aria-label="Search illustrated plates"
          style={{ ...input, maxWidth: 360 }}
        />
        <span style={muted}>Showing {countText}</span>
      </div>

      {tab === 'plants' ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 14 }}>
          {filteredPlants.map(p => {
            const toxic = /poison|toxic|do not consume|baneful/i.test(p.text)
            return (
              <button
                key={p.page}
                type="button"
                onClick={() => setLightbox({ src: p.src, title: p.name, body: p.text })}
                style={{
                  ...cardStyle,
                  padding: 10,
                  marginBottom: 0,
                  textAlign: 'left',
                  cursor: 'pointer',
                  color: 'inherit',
                  fontFamily: 'inherit',
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.src} alt={p.name} loading="lazy" style={{ display: 'block', width: '100%', height: 'auto', borderRadius: 6, marginBottom: 8 }} />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <strong style={{ color: '#d4a496', fontSize: 15 }}>{p.name}</strong>
                  {toxic ? <span style={{ fontSize: 11, color: '#fcf4f3', background: '#7a2f3a', padding: '1px 6px', borderRadius: 999 }}>Caution</span> : null}
                </div>
                <div style={{ ...muted, fontSize: 12, marginTop: 4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                  {p.text.split('\n').slice(1).join(' ')}
                </div>
              </button>
            )
          })}
        </div>
      ) : null}

      {tab === 'worts' ? (
        <>
        <h2 id="wortcunning-archive" style={{ color: '#d4a496', fontSize: 22, margin: '6px 0 12px' }}>All {worts.length} Wortcunning Wednesday plates</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 14 }}>
          {filteredWorts.map(w => (
            <button
              key={w.page}
              type="button"
              onClick={() => setLightbox({ src: w.src, title: w.wort, body: [w.keywords ? 'Keywords: ' + w.keywords : ''].filter(Boolean).join('\n') })}
              style={{
                ...cardStyle,
                padding: 10,
                marginBottom: 0,
                textAlign: 'left',
                cursor: 'pointer',
                color: 'inherit',
                fontFamily: 'inherit',
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={w.src} alt={w.wort} loading="lazy" style={{ display: 'block', width: '100%', height: 'auto', borderRadius: 6, marginBottom: 8 }} />
              <strong style={{ color: '#d4a496', fontSize: 15 }}>{w.wort}</strong>
              {w.keywords ? <div style={{ ...muted, fontSize: 12, marginTop: 3 }}>{w.keywords}</div> : null}
            </button>
          ))}
        </div>
        </>
      ) : null}

      {tab === 'stones' ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 14 }}>
          {filteredStones.map(s => (
            <button
              key={s.page}
              type="button"
              onClick={() => setLightbox({ src: s.src, title: s.stone, body: s.text })}
              style={{
                ...cardStyle,
                padding: 10,
                marginBottom: 0,
                textAlign: 'left',
                cursor: 'pointer',
                color: 'inherit',
                fontFamily: 'inherit',
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.src} alt={s.stone} loading="lazy" style={{ display: 'block', width: '100%', height: 'auto', borderRadius: 6, marginBottom: 8 }} />
              <strong style={{ color: '#d4a496', fontSize: 15 }}>{s.stone}</strong>
              <div style={{ ...muted, fontSize: 12, marginTop: 4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                {s.text.split('\n').slice(1).join(' ')}
              </div>
            </button>
          ))}
        </div>
      ) : null}

      {lightbox ? (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightbox(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(16, 6, 20, 0.92)',
            zIndex: 1000,
            overflowY: 'auto',
            padding: 24,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div onClick={e => e.stopPropagation()} style={{ maxWidth: 760, width: '100%', background: '#2a1531', border: '1px solid #d4a496', borderRadius: 12, padding: 20 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={lightbox.src} alt={lightbox.title} style={{ display: 'block', width: '100%', maxHeight: '62vh', objectFit: 'contain', borderRadius: 8 }} />
            <h3 style={{ color: '#d4a496', margin: '12px 0 6px' }}>{lightbox.title}</h3>
            {lightbox.body ? <p style={{ color: '#fcf4f3', whiteSpace: 'pre-wrap', fontSize: 14, lineHeight: 1.5, margin: 0 }}>{lightbox.body}</p> : null}
            <div style={{ textAlign: 'center', marginTop: 14 }}>
              <button type="button" onClick={() => setLightbox(null)} style={{ ...btn, background: '#8f5b52', color: '#fcf4f3' }}>Close</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}

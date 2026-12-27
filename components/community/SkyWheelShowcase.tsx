'use client'
import { useState } from 'react'
import type { CanvaMediaSet } from '@/lib/community/canva-assets'
import { card as cardStyle, btn, muted } from './ui'

export default function SkyWheelShowcase({
  emblemSrc,
  weeklyWheel,
  grimoireSets,
}: {
  emblemSrc?: string
  weeklyWheel?: CanvaMediaSet
  grimoireSets: CanvaMediaSet[]
}) {
  const [darkWheel, setDarkWheel] = useState(true)
  const [activeGrimoire, setActiveGrimoire] = useState<string>(grimoireSets[0]?.id ?? '')
  const [lightbox, setLightbox] = useState<{ src: string; caption: string } | null>(null)

  const wheelItem = weeklyWheel
    ? (darkWheel ? weeklyWheel.items[1] ?? weeklyWheel.items[0] : weeklyWheel.items[0])
    : undefined

  return (
    <section style={{ marginTop: 32 }}>
      <h2 style={{ color: '#d4a496', fontSize: 24, marginBottom: 8 }}>Illustrated Weekly Wheel &amp; Grimoire Pages</h2>
      <p style={{ ...muted, marginTop: 0 }}>
        Visual Weekly Wheel chart alongside illustrated Moon, Ostara, Samhain, and Yule grimoire booklets from The Purple Door archives. Tonight’s live moon &amp; planetary icons remain powered by Gussy’s 2027 planner art above.
      </p>

      {wheelItem ? (
        <div style={{ ...cardStyle, borderColor: '#d4a496', background: 'linear-gradient(135deg, #2a1531 0%, #36203e 100%)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              {emblemSrc ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={emblemSrc} alt="The Purple Door moon emblem" width={54} height={54} style={{ width: 54, height: 54, borderRadius: '50%', border: '1px solid #d4a49680', objectFit: 'cover' }} />
              ) : null}
              <div>
                <strong style={{ color: '#fcf4f3', fontSize: 18 }}>The Weekly Wheel</strong>
                <div style={{ ...muted, fontSize: 13 }}>Soul-Care Sunday through Supernatural Saturday</div>
              </div>
            </div>
            {weeklyWheel && weeklyWheel.items.length > 1 ? (
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  onClick={() => setDarkWheel(true)}
                  style={{ ...btn, padding: '5px 12px', fontSize: 13, background: darkWheel ? '#8f5b52' : 'var(--surface)', color: darkWheel ? '#fcf4f3' : '#d4a496', border: '1px solid #d4a496' }}
                >
                  Starry Night
                </button>
                <button
                  type="button"
                  onClick={() => setDarkWheel(false)}
                  style={{ ...btn, padding: '5px 12px', fontSize: 13, background: !darkWheel ? '#8f5b52' : 'var(--surface)', color: !darkWheel ? '#fcf4f3' : '#d4a496', border: '1px solid #d4a496' }}
                >
                  Parchment Light
                </button>
              </div>
            ) : null}
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={wheelItem.src}
            alt={wheelItem.description || 'Weekly Wheel chart'}
            onClick={() => setLightbox({ src: wheelItem.src, caption: wheelItem.description || 'The Weekly Wheel' })}
            style={{ display: 'block', width: '100%', maxWidth: 820, margin: '0 auto', height: 'auto', borderRadius: 10, border: '1px solid #d4a49655', cursor: 'zoom-in' }}
          />
        </div>
      ) : null}

      {grimoireSets.length > 0 ? (
        <div style={{ marginTop: 20 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
            {grimoireSets.map(s => {
              const active = s.id === activeGrimoire
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setActiveGrimoire(s.id)}
                  style={{
                    ...btn,
                    padding: '6px 13px',
                    fontSize: 14,
                    background: active ? '#8f5b52' : 'var(--surface)',
                    color: active ? '#fcf4f3' : '#d4a496',
                    border: '1px solid ' + (active ? '#d4a496' : 'var(--line)'),
                    fontWeight: 600,
                  }}
                >
                  {s.title} ({s.items.length})
                </button>
              )
            })}
          </div>
          {grimoireSets
            .filter(s => s.id === activeGrimoire)
            .map(s => (
              <div key={s.id} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: 12 }}>
                {s.items.map(it => (
                  <div key={it.src} style={{ ...cardStyle, padding: 8, marginBottom: 0 }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={it.src}
                      alt={it.description || s.title + ' page ' + it.page}
                      loading="lazy"
                      onClick={() => setLightbox({ src: it.src, caption: it.description || s.title + ' — Page ' + it.page })}
                      style={{ display: 'block', width: '100%', height: 'auto', borderRadius: 6, cursor: 'zoom-in' }}
                    />
                    <div style={{ ...muted, fontSize: 11, marginTop: 5 }}>{it.description || 'Page ' + it.page}</div>
                  </div>
                ))}
              </div>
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
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
            cursor: 'zoom-out',
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={lightbox.src} alt={lightbox.caption} style={{ maxWidth: '92vw', maxHeight: '82vh', objectFit: 'contain', borderRadius: 10, border: '1px solid #d4a496' }} />
          <div style={{ color: '#fcf4f3', marginTop: 10, textAlign: 'center', maxWidth: 680, fontSize: 14 }}>{lightbox.caption}</div>
          <button type="button" onClick={() => setLightbox(null)} style={{ ...btn, marginTop: 10, background: '#8f5b52', color: '#fcf4f3' }}>Close</button>
        </div>
      ) : null}
    </section>
  )
}

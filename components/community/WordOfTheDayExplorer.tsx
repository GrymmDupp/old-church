'use client'
import { useMemo, useState } from 'react'
import type { WordOfTheDayEntry, CanvaMediaSet } from '@/lib/community/canva-assets'
import { card as cardStyle, muted, input, btn } from './ui'

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')

export default function WordOfTheDayExplorer({
  words,
  todaySlug,
  dailySets,
}: {
  words: WordOfTheDayEntry[]
  todaySlug: string
  dailySets: CanvaMediaSet[]
}) {
  const [query, setQuery] = useState('')
  const [letter, setLetter] = useState<string>('ALL')
  const [selected, setSelected] = useState<WordOfTheDayEntry | null>(() => {
    return words.find(w => w.slug === todaySlug) ?? null
  })
  const [showDef, setShowDef] = useState(false)
  const [activeSet, setActiveSet] = useState<string | null>(null)
  const [lightbox, setLightbox] = useState<{ src: string; caption: string } | null>(null)

  const lettersPresent = useMemo(() => new Set(words.map(w => w.letter.toUpperCase())), [words])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return words.filter(w => {
      if (letter !== 'ALL' && w.letter.toUpperCase() !== letter) return false
      if (!q) return true
      return w.word.toLowerCase().includes(q) || w.definition.toLowerCase().includes(q)
    })
  }, [words, query, letter])

  const pickRandom = () => {
    const pool = filtered.length ? filtered : words
    const choice = pool[Math.floor(Math.random() * pool.length)]
    setSelected(choice)
    setShowDef(false)
  }

  return (
    <div>
      {selected ? (
        <div
          style={{
            ...cardStyle,
            borderColor: '#d4a496',
            background: 'linear-gradient(135deg, #2a1531 0%, #36203e 100%)',
          }}
        >
          <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', alignItems: 'center' }}>
            <div style={{ flex: '0 0 320px', maxWidth: '100%' }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={showDef ? selected.definitionCard : selected.wordCard}
                alt={selected.word + (showDef ? ' definition card' : ' word card')}
                onClick={() => setLightbox({ src: showDef ? selected.definitionCard : selected.wordCard, caption: selected.word + ' — ' + selected.definition })}
                style={{
                  display: 'block',
                  width: '100%',
                  height: 'auto',
                  borderRadius: 'var(--radius)',
                  border: '1px solid #d4a49680',
                  cursor: 'zoom-in',
                }}
              />
            </div>
            <div style={{ flex: '1 1 260px' }}>
              <div style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: 1.2, color: '#d4a496', fontWeight: 600 }}>
                #{selected.index} of {words.length} · Letter {selected.letter}
                {selected.slug === todaySlug ? ' · Today’s Word' : ''}
              </div>
              <h2 style={{ margin: '6px 0 8px', fontSize: 30, color: '#fcf4f3' }}>{selected.word}</h2>
              <p style={{ margin: '0 0 14px', fontSize: 16, color: '#e8dde9', lineHeight: 1.55 }}>{selected.definition}</p>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => setShowDef(d => !d)}
                  style={{ ...btn, background: '#8f5b52', color: '#fcf4f3', fontWeight: 600 }}
                >
                  {showDef ? 'Show Word Card' : 'Flip to Definition Card'}
                </button>
                <button
                  type="button"
                  onClick={pickRandom}
                  style={{ ...btn, background: '#2a1531', color: '#d4a496', border: '1px solid #d4a496' }}
                >
                  Draw Random Word
                </button>
              </div>
              <p style={{ ...muted, fontSize: 12, marginTop: 10 }}>
                Tip: click the card artwork to zoom. Long titles are displayed in clean type beside the card art.
              </p>
            </div>
          </div>
        </div>
      ) : null}

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
        <input
          type="search"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search words or definitions…"
          aria-label="Search Word of the Day"
          style={{ ...input, maxWidth: 340 }}
        />
        <span style={muted}>Showing {filtered.length} of {words.length} entries</span>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 18 }}>
        <button
          type="button"
          onClick={() => setLetter('ALL')}
          style={{
            padding: '4px 10px',
            borderRadius: 999,
            border: '1px solid ' + (letter === 'ALL' ? '#d4a496' : 'var(--line)'),
            background: letter === 'ALL' ? '#8f5b52' : 'var(--surface)',
            color: letter === 'ALL' ? '#fcf4f3' : 'var(--muted)',
            cursor: 'pointer',
            fontSize: 12,
            fontWeight: 600,
          }}
        >
          All
        </button>
        {LETTERS.filter(l => lettersPresent.has(l)).map(l => (
          <button
            key={l}
            type="button"
            onClick={() => setLetter(l)}
            style={{
              padding: '4px 9px',
              borderRadius: 999,
              border: '1px solid ' + (letter === l ? '#d4a496' : 'var(--line)'),
              background: letter === l ? '#8f5b52' : 'var(--surface)',
              color: letter === l ? '#fcf4f3' : 'var(--muted)',
              cursor: 'pointer',
              fontSize: 12,
              fontWeight: 600,
            }}
          >
            {l}
          </button>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 14 }}>
        {filtered.map(w => {
          const active = selected?.slug === w.slug
          return (
            <button
              key={w.slug}
              type="button"
              onClick={() => {
                setSelected(w)
                setShowDef(false)
                window.scrollTo({ top: 0, behavior: 'smooth' })
              }}
              style={{
                textAlign: 'left',
                padding: 10,
                background: active ? '#36203e' : 'var(--surface)',
                border: '1px solid ' + (active ? '#d4a496' : 'var(--line)'),
                borderRadius: 'var(--radius)',
                cursor: 'pointer',
                color: 'inherit',
                fontFamily: 'inherit',
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={w.wordCard}
                alt={w.word}
                width={300}
                height={252}
                loading="lazy"
                style={{ display: 'block', width: '100%', height: 'auto', borderRadius: 6, marginBottom: 8 }}
              />
              <div style={{ fontWeight: 700, color: '#d4a496', fontSize: 15 }}>{w.word}</div>
              <div style={{ ...muted, fontSize: 12, marginTop: 3, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                {w.definition}
              </div>
            </button>
          )
        })}
      </div>

      {dailySets.length > 0 ? (
        <section style={{ marginTop: 40 }}>
          <h2 style={{ color: '#d4a496', fontSize: 24, marginBottom: 6 }}>Weekly Widdershins, Witchy Bingo &amp; moonTime</h2>
          <p style={{ ...muted, marginTop: 0 }}>
            Explore the illustrated booklets and weekly pages that Gussy &amp; Grymm have shared with our community. Tap or click any page to see it at full size.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
            {dailySets.map(s => {
              const isOpen = (activeSet ?? dailySets[0].id) === s.id
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setActiveSet(s.id)}
                  style={{
                    ...btn,
                    padding: '7px 14px',
                    fontSize: 14,
                    background: isOpen ? '#8f5b52' : 'var(--surface)',
                    color: isOpen ? '#fcf4f3' : '#d4a496',
                    border: '1px solid ' + (isOpen ? '#d4a496' : 'var(--line)'),
                  }}
                >
                  {s.title} ({s.items.length})
                </button>
              )
            })}
          </div>
          {dailySets
            .filter(s => s.id === (activeSet ?? dailySets[0].id))
            .map(s => (
              <div key={s.id} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14 }}>
                {s.items.map(it => (
                  <div key={it.src} style={{ ...cardStyle, padding: 10, marginBottom: 0 }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={it.src}
                      alt={it.description || s.title + ' page ' + it.page}
                      loading="lazy"
                      onClick={() => setLightbox({ src: it.src, caption: it.description || s.title + ' — Page ' + it.page })}
                      style={{ display: 'block', width: '100%', height: 'auto', borderRadius: 6, cursor: 'zoom-in' }}
                    />
                    <div style={{ ...muted, fontSize: 12, marginTop: 6 }}>{it.description || s.title + ' — Page ' + it.page}</div>
                  </div>
                ))}
              </div>
            ))}
        </section>
      ) : null}

      {lightbox ? (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightbox(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(16, 6, 20, 0.9)',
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
          <img
            src={lightbox.src}
            alt={lightbox.caption}
            style={{ maxWidth: '92vw', maxHeight: '82vh', objectFit: 'contain', borderRadius: 10, border: '1px solid #d4a496' }}
          />
          <div style={{ color: '#fcf4f3', marginTop: 12, textAlign: 'center', maxWidth: 680, fontSize: 14 }}>{lightbox.caption}</div>
          <button type="button" onClick={() => setLightbox(null)} style={{ ...btn, marginTop: 12, background: '#8f5b52', color: '#fcf4f3' }}>
            Close
          </button>
        </div>
      ) : null}
    </div>
  )
}

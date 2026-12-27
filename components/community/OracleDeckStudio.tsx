'use client'
import { useMemo, useState } from 'react'
import { card as cardStyle, btn, input, muted } from './ui'
import ShareToHearthButton from '@/components/community/social/ShareToHearthButton'

export type OracleDeckMode = 'gussy' | 'grymm'

export interface GussyDeckData {
  name: string
  creator: string
  cover: string
  back: string
  cards: { number: number; title: string; src: string }[]
}

export interface GrymmDeckData {
  name: string
  creator: string
  cover: string
  welcome: string
  cards: {
    number: number
    title: string
    front: string
    back: string | null
    meaningText: string | null
    meaningImages: string[]
  }[]
}

interface PulledCard {
  label: string
  title: string
  front: string
  back: string
  revealed: boolean
  number: number
  meaningText?: string | null
  meaningImages?: string[]
}

const POS_1 = ['Message for Today']
const POS_3 = ['Past / Shadow', 'Present / Mirror', 'Path Forward']

function sampleCards<T>(arr: T[], count: number): T[] {
  const pool = [...arr]
  const out: T[] = []
  for (let i = 0; i < count && pool.length; i++) {
    const idx = Math.floor(Math.random() * pool.length)
    out.push(pool.splice(idx, 1)[0])
  }
  return out
}

export default function OracleDeckStudio({
  gussy,
  grymm,
}: {
  gussy: GussyDeckData
  grymm: GrymmDeckData
}) {
  const [deck, setDeck] = useState<OracleDeckMode>('gussy')
  const [spread, setSpread] = useState<PulledCard[]>([])
  const [filter, setFilter] = useState('')
  const [lightbox, setLightbox] = useState<{ src: string; caption: string; text?: string | null; extra?: string[] } | null>(null)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [saveMsg, setSaveMsg] = useState<string | null>(null)

  // Save this oracle spread to the private Recent Draws log (same log as Tarot and Rune draws).
  const saveSpread = async () => {
    if (!spread.length || saving || saved) return
    setSaving(true)
    setSaveMsg(null)
    try {
      const res = await fetch('/api/community/divination', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          oracle: deck === 'gussy' ? 'oracle-light' : 'shadow-oracle',
          cards: spread.map((c, i) => ({ positionIndex: i, positionLabel: c.label, number: c.number })),
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.ok) setSaveMsg(data.message ?? 'Could not save this draw.')
      else {
        setSaved(true)
        setSaveMsg('Saved privately to Recent Draws.')
        window.dispatchEvent(new CustomEvent('pd-divination-draw-saved', { detail: data.draw }))
      }
    } catch {
      setSaveMsg('Could not save this draw. Please check your connection and try again.')
    } finally {
      setSaving(false)
    }
  }

  const pull = (count: 1 | 3) => {
    setSaved(false)
    setSaveMsg(null)
    const labels = count === 1 ? POS_1 : POS_3
    if (deck === 'gussy') {
      const picks = sampleCards(gussy.cards, count)
      setSpread(
        picks.map((c, i) => ({
          label: labels[i],
          title: c.title,
          front: c.src,
          back: gussy.back,
          revealed: false,
          number: c.number,
        }))
      )
    } else {
      const picks = sampleCards(grymm.cards, count)
      setSpread(
        picks.map((c, i) => ({
          label: labels[i],
          title: c.title,
          front: c.front,
          back: c.back ?? grymm.cover,
          revealed: false,
          number: c.number,
          meaningText: c.meaningText,
          meaningImages: c.meaningImages,
        }))
      )
    }
  }

  const reveal = (idx: number) => {
    setSpread(prev => prev.map((c, i) => (i === idx ? { ...c, revealed: true } : c)))
  }

  const revealAll = () => {
    setSpread(prev => prev.map(c => ({ ...c, revealed: true })))
  }

  const activeGussy = useMemo(() => {
    const q = filter.trim().toLowerCase()
    return q ? gussy.cards.filter(c => c.title.toLowerCase().includes(q)) : gussy.cards
  }, [gussy.cards, filter])

  const activeGrymm = useMemo(() => {
    const q = filter.trim().toLowerCase()
    return q ? grymm.cards.filter(c => c.title.toLowerCase().includes(q)) : grymm.cards
  }, [grymm.cards, filter])

  const activeInfo = deck === 'gussy'
    ? { title: gussy.name, creator: gussy.creator, cover: gussy.cover, count: gussy.cards.length }
    : { title: grymm.name, creator: grymm.creator, cover: grymm.cover, count: grymm.cards.length }

  return (
    <section style={{ marginTop: 36 }}>
      <h2 style={{ color: '#d4a496', fontSize: 26, marginBottom: 6 }}>Purple Door Visual Oracle Decks</h2>
      <p style={{ ...muted, marginTop: 0 }}>
        Pull a single card or 3-card spread from Gussy’s <strong>Oracle of Light</strong> ({gussy.cards.length} cards) or Grymm’s <strong>Shadow Oracle</strong> ({grymm.cards.length} cards), or browse every card in the gallery below.
      </p>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}>
        <button
          type="button"
          onClick={() => { setDeck('gussy'); setSpread([]); setFilter(''); setSaved(false); setSaveMsg(null) }}
          style={{
            ...btn,
            background: deck === 'gussy' ? '#8f5b52' : 'var(--surface)',
            color: deck === 'gussy' ? '#fcf4f3' : '#d4a496',
            border: '1px solid ' + (deck === 'gussy' ? '#d4a496' : 'var(--line)'),
            fontWeight: 600,
          }}
        >
          Oracle of Light ({gussy.cards.length})
        </button>
        <button
          type="button"
          onClick={() => { setDeck('grymm'); setSpread([]); setFilter(''); setSaved(false); setSaveMsg(null) }}
          style={{
            ...btn,
            background: deck === 'grymm' ? '#8f5b52' : 'var(--surface)',
            color: deck === 'grymm' ? '#fcf4f3' : '#d4a496',
            border: '1px solid ' + (deck === 'grymm' ? '#d4a496' : 'var(--line)'),
            fontWeight: 600,
          }}
        >
          Grymm’s Shadow Oracle ({grymm.cards.length})
        </button>
      </div>

      <div style={{ ...cardStyle, borderColor: '#d4a496', background: 'linear-gradient(135deg, #2a1531 0%, #36203e 100%)' }}>
        <div style={{ display: 'flex', gap: 18, alignItems: 'center', flexWrap: 'wrap' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={activeInfo.cover}
            alt={activeInfo.title + ' cover'}
            width={110}
            height={156}
            style={{ width: 110, height: 'auto', borderRadius: 8, border: '1px solid #d4a49680', flex: '0 0 auto' }}
          />
          <div style={{ flex: '1 1 260px' }}>
            <div style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: 1.2, color: '#d4a496', fontWeight: 600 }}>
              {activeInfo.creator} · {activeInfo.count} cards
            </div>
            <h3 style={{ margin: '4px 0 8px', fontSize: 22, color: '#fcf4f3' }}>{activeInfo.title}</h3>
            <p style={{ ...muted, margin: '0 0 12px' }}>
              {deck === 'gussy'
                ? 'Original illustrated affirmation & archetype tarot deck created by Gussy Dupp.'
                : 'Shadow-work trait deck created by Grymm Dupp for honest self-reflection and story insight.'}
            </p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button type="button" onClick={() => pull(1)} style={{ ...btn, background: '#8f5b52', color: '#fcf4f3', fontWeight: 600 }}>
                Draw 1 Card
              </button>
              <button type="button" onClick={() => pull(3)} style={{ ...btn, background: '#2a1531', color: '#d4a496', border: '1px solid #d4a496', fontWeight: 600 }}>
                Draw 3-Card Spread
              </button>
              {spread.some(c => !c.revealed) ? (
                <button type="button" onClick={revealAll} style={{ ...btn, background: 'transparent', color: '#fcf4f3', border: '1px solid var(--line)' }}>
                  Reveal All
                </button>
              ) : null}
            </div>
          </div>
        </div>

        {spread.length > 0 ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 18, marginTop: 20, justifyItems: 'center' }}>
            {spread.map((c, idx) => (
              <div key={c.label + c.number} style={{ width: '100%', maxWidth: 260, textAlign: 'center' }}>
                <div style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: 1, color: '#d4a496', fontWeight: 600, marginBottom: 6 }}>
                  {c.label}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!c.revealed) reveal(idx)
                    else setLightbox({ src: c.front, caption: '#' + c.number + ' — ' + c.title, text: c.meaningText, extra: c.meaningImages })
                  }}
                  style={{ padding: 0, border: 'none', background: 'transparent', cursor: 'pointer', width: '100%' }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={c.revealed ? c.front : c.back}
                    alt={c.revealed ? c.title : 'Card back — click to reveal'}
                    style={{
                      display: 'block',
                      width: '100%',
                      height: 'auto',
                      borderRadius: 10,
                      border: '1px solid ' + (c.revealed ? '#d4a496' : '#d4a49666'),
                      boxShadow: c.revealed ? '0 10px 28px rgba(0,0,0,0.45)' : '0 4px 12px rgba(0,0,0,0.35)',
                    }}
                  />
                </button>
                <div style={{ marginTop: 8, fontWeight: 600, color: c.revealed ? '#fcf4f3' : '#d4a496' }}>
                  {c.revealed ? '#' + c.number + ' · ' + c.title : 'Tap card to reveal'}
                </div>
                {c.revealed && c.meaningText ? (
                  <button
                    type="button"
                    onClick={() => setLightbox({ src: c.front, caption: '#' + c.number + ' — ' + c.title, text: c.meaningText, extra: c.meaningImages })}
                    style={{ ...btn, marginTop: 6, padding: '4px 10px', fontSize: 12, background: '#2a1531', color: '#d4a496', border: '1px solid #d4a496' }}
                  >
                    Read meaning
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        ) : null}
        {spread.length > 0 ? (
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginTop: 16 }}>
            <button
              type="button"
              onClick={saveSpread}
              disabled={saving || saved}
              style={{ ...btn, background: '#8f5b52', color: '#fcf4f3', border: '1px solid #d4a496', fontWeight: 600 }}
            >
              {saved ? 'Saved to Recent Draws' : saving ? 'Saving…' : 'Save to Recent Draws'}
            </button>
            <ShareToHearthButton
              compact
              sourceKind="divination"
              defaultGuildSlug="guilds-oracle-guild"
              sourceMeta={{
                label: spread.map(s => s.title).join(' · '),
                detail: deck === 'gussy' ? gussy.name : grymm.name,
              }}
              defaultBody={'Pulled from ' + (deck === 'gussy' ? gussy.name : grymm.name) + ': ' + spread.map(s => s.label + ' — ' + s.title).join(' · ')}
              privacyNote="Opt-in share: your draw history stays private unless you share it to the Hearth."
            />
            {saveMsg ? <span role="status" style={{ color: '#f6e3dc', fontSize: 14 }}>{saveMsg}</span> : null}
          </div>
        ) : null}
      </div>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', margin: '18px 0 12px' }}>
        <h3 style={{ margin: 0, color: '#d4a496', fontSize: 20 }}>Full Deck Gallery</h3>
        <input
          type="search"
          value={filter}
          onChange={e => setFilter(e.target.value)}
          placeholder="Filter cards by title…"
          aria-label="Filter oracle cards"
          style={{ ...input, maxWidth: 260 }}
        />
        <span style={muted}>
          {deck === 'gussy'
            ? activeGussy.length + ' of ' + gussy.cards.length + ' cards'
            : activeGrymm.length + ' of ' + grymm.cards.length + ' cards'}
        </span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 12 }}>
        {deck === 'gussy'
          ? activeGussy.map(c => (
              <button
                key={c.number}
                type="button"
                onClick={() => setLightbox({ src: c.src, caption: 'Oracle of Light #' + c.number + ' — ' + c.title })}
                style={{
                  textAlign: 'center',
                  padding: 8,
                  background: 'var(--surface)',
                  border: '1px solid var(--line)',
                  borderRadius: 'var(--radius)',
                  cursor: 'pointer',
                  color: 'inherit',
                  fontFamily: 'inherit',
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={c.src} alt={c.title} loading="lazy" style={{ display: 'block', width: '100%', height: 'auto', borderRadius: 6, marginBottom: 6 }} />
                <div style={{ fontSize: 13, fontWeight: 600, color: '#d4a496' }}>{c.title}</div>
                <div style={{ ...muted, fontSize: 11 }}>#{c.number}</div>
              </button>
            ))
          : activeGrymm.map(c => (
              <button
                key={c.number}
                type="button"
                onClick={() => setLightbox({ src: c.front, caption: 'Shadow Oracle #' + c.number + ' — ' + c.title, text: c.meaningText, extra: c.meaningImages })}
                style={{
                  textAlign: 'center',
                  padding: 8,
                  background: 'var(--surface)',
                  border: '1px solid var(--line)',
                  borderRadius: 'var(--radius)',
                  cursor: 'pointer',
                  color: 'inherit',
                  fontFamily: 'inherit',
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={c.front} alt={c.title} loading="lazy" style={{ display: 'block', width: '100%', height: 'auto', borderRadius: 6, marginBottom: 6 }} />
                <div style={{ fontSize: 13, fontWeight: 600, color: '#d4a496' }}>{c.title}</div>
                <div style={{ ...muted, fontSize: 11 }}>#{c.number}{c.meaningText ? ' · Meaning' : ''}</div>
              </button>
            ))}
      </div>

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
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div onClick={e => e.stopPropagation()} style={{ maxWidth: 820, width: '100%', background: '#2a1531', border: '1px solid #d4a496', borderRadius: 12, padding: 20 }}>
            <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'center' }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={lightbox.src} alt={lightbox.caption} style={{ maxWidth: 320, width: '100%', height: 'auto', borderRadius: 8, border: '1px solid #d4a49680' }} />
              {lightbox.text ? (
                <div style={{ flex: '1 1 280px', maxHeight: '60vh', overflowY: 'auto', whiteSpace: 'pre-wrap', fontSize: 13, lineHeight: 1.5, color: '#fcf4f3' }}>
                  <strong style={{ color: '#d4a496', fontSize: 16, display: 'block', marginBottom: 8 }}>{lightbox.caption}</strong>
                  {lightbox.text}
                </div>
              ) : null}
            </div>
            {!lightbox.text ? <div style={{ color: '#fcf4f3', textAlign: 'center', marginTop: 12, fontWeight: 600 }}>{lightbox.caption}</div> : null}
            {lightbox.extra && lightbox.extra.length > 0 ? (
              <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap', marginTop: 14 }}>
                {lightbox.extra.map(src => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={src} src={src} alt="Card meaning page" style={{ maxWidth: 260, width: '100%', height: 'auto', borderRadius: 6, border: '1px solid var(--line)' }} />
                ))}
              </div>
            ) : null}
            <div style={{ textAlign: 'center', marginTop: 14 }}>
              <button type="button" onClick={() => setLightbox(null)} style={{ ...btn, background: '#8f5b52', color: '#fcf4f3' }}>Close</button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  )
}

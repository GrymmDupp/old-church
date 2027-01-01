'use client'
import { useEffect, useMemo, useState } from 'react'
import { isOracleVariant, oracleCard, oracleDeckName } from '@/lib/community/oracle-history'
import {
  SPREAD_DEFINITIONS,
  drawFromDeck,
  computeDivinationStats,
  getCardById,
  findSpread,
  type DivinationCard,
  type DivinationDeck,
  type DivinationSpread,
  type SavedDraw,
} from '@/lib/community/divination'
import type { DivinationPrefs } from '@/lib/data/divination'
import ShareToHearthButton from '@/components/community/social/ShareToHearthButton'
import type { ExperienceMode } from '@/lib/community/bos'
import { card as cardStyle, btn, input, muted, link } from './ui'

interface ActiveCard {
  positionIndex: number
  positionLabel: string
  hint: string
  card: DivinationCard
  reversed: boolean
  revealed: boolean
}

export default function DivinationTable({
  initialPrefs,
  initialDraws,
  experienceMode,
  todayIso,
  moonSummary,
}: {
  initialPrefs: DivinationPrefs
  initialDraws: SavedDraw[]
  experienceMode: ExperienceMode
  todayIso: string
  moonSummary: string
}) {
  const [tab, setTab] = useState<'table' | 'history' | 'patterns'>('table')
  const [prefs, setPrefs] = useState<DivinationPrefs>(initialPrefs)
  const [draws, setDraws] = useState<SavedDraw[]>(initialDraws)
  // Visual Oracle deck draws (saved below) join the same Recent Draws list.
  useEffect(() => {
    const onSaved = (ev: Event) => {
      const draw = (ev as CustomEvent<SavedDraw>).detail
      if (draw?.id) setDraws(prev => (prev.some(d => d.id === draw.id) ? prev : [draw, ...prev]))
    }
    window.addEventListener('pd-divination-draw-saved', onSaved)
    return () => window.removeEventListener('pd-divination-draw-saved', onSaved)
  }, [])

  const [deck, setDeck] = useState<DivinationDeck>(initialPrefs.defaultDeck)
  const [spreadKey, setSpreadKey] = useState<string>('daily_one::')
  const [question, setQuestion] = useState('')
  const [activeCards, setActiveCards] = useState<ActiveCard[]>([])
  const [firstImpression, setFirstImpression] = useState('')
  const [announcement, setAnnouncement] = useState('')
  const [saving, setSaving] = useState(false)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [savedDrawId, setSavedDrawId] = useState<string | null>(null)

  // Editing reflections in history
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editFirst, setEditFirst] = useState('')
  const [editEvening, setEditEvening] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)

  const reversalsEnabled = deck === 'elder_futhark' ? prefs.reversalsRunes : prefs.reversalsTarot

  const availableSpreads = useMemo(() => {
    return SPREAD_DEFINITIONS.filter(s => {
      if (s.deck !== 'any' && s.deck !== deck) return false
      if (experienceMode === 'new_witch' && !s.beginnerFriendly) return false
      return true
    })
  }, [deck, experienceMode])

  const selectedSpread = useMemo(() => {
    const [id, variant] = spreadKey.split('::')
    const found = availableSpreads.find(s => s.id === id && (s.variant ?? '') === (variant ?? ''))
    return found ?? availableSpreads[0]
  }, [availableSpreads, spreadKey])

  const alreadyDrewDailyToday = useMemo(() => {
    return draws.some(d => d.isDaily && d.deck === deck && d.drawnOn === todayIso)
  }, [draws, deck, todayIso])

  const stats = useMemo(() => computeDivinationStats(draws), [draws])

  async function toggleReversals() {
    const nextVal = !reversalsEnabled
    const patch = deck === 'elder_futhark'
      ? { reversalsRunes: nextVal }
      : { reversalsTarot: nextVal }
    setPrefs(p => ({ ...p, ...patch }))
    await fetch('/api/community/divination', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    }).catch(() => null)
  }

  function handleDeckChange(nextDeck: DivinationDeck) {
    setDeck(nextDeck)
    setSpreadKey('daily_one::')
    setActiveCards([])
    setSavedDrawId(null)
    setStatusMsg(null)
    setPrefs(p => ({ ...p, defaultDeck: nextDeck }))
    fetch('/api/community/divination', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ defaultDeck: nextDeck }),
    }).catch(() => null)
  }

  function handleDraw() {
    const drawn = drawFromDeck(deck, selectedSpread.positions, reversalsEnabled)
    const reducedMotion = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const next: ActiveCard[] = drawn.map((d, i) => ({
      positionIndex: d.positionIndex,
      positionLabel: d.positionLabel,
      hint: selectedSpread.positions[i]?.hint ?? '',
      card: d.card,
      reversed: d.reversed,
      revealed: reducedMotion || drawn.length === 1,
    }))
    setActiveCards(next)
    if (next.length === 3 && typeof window !== 'undefined') {
      window.requestAnimationFrame(() => {
        document.getElementById('div-drawn-cards')?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' })
      })
    }
    setFirstImpression('')
    setSavedDrawId(null)
    setStatusMsg(null)
    if (next.length === 1) {
      const c = next[0]
      setAnnouncement(`Drew ${c.card.name}${c.reversed ? ', reversed' : ', upright'}.`)
    } else {
      setAnnouncement(`Dealt ${next.length} ${deck === 'elder_futhark' ? 'runes' : 'cards'} face down. Tap any card to reveal.`)
    }
  }

  function revealCard(idx: number) {
    setActiveCards(prev => prev.map((c, i) => {
      if (i !== idx || c.revealed) return c
      setAnnouncement(`${c.positionLabel}: ${c.card.name}${c.reversed ? ', reversed' : ', upright'}.`)
      return { ...c, revealed: true }
    }))
  }

  function revealAll() {
    setActiveCards(prev => prev.map(c => ({ ...c, revealed: true })))
    setAnnouncement('All cards revealed.')
  }

  async function handleSaveDraw(alsoSaveToBos = false) {
    if (!activeCards.length) return
    setSaving(true)
    setStatusMsg(null)
    try {
      let drawId = savedDrawId
      if (!drawId) {
        const res = await fetch('/api/community/divination', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            deck,
            spread: selectedSpread.id,
            spreadVariant: selectedSpread.variant,
            reversalsEnabled,
            question,
            firstImpression,
            cards: activeCards.map(c => ({
              positionIndex: c.positionIndex,
              positionLabel: c.positionLabel,
              codexEntryId: c.card.id,
              reversed: c.reversed,
            })),
          }),
        })
        const data = await res.json()
        if (!res.ok || !data.ok) {
          setStatusMsg(data.message ?? 'Could not save draw.')
          return
        }
        drawId = data.draw.id
        setSavedDrawId(drawId)
        setDraws(prev => [data.draw, ...prev])
      }

      if (alsoSaveToBos && drawId) {
        const bosRes = await fetch('/api/community/divination/' + drawId, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'save_to_bos' }),
        })
        const bosData = await bosRes.json()
        if (!bosRes.ok || !bosData.ok) {
          setStatusMsg(bosData.message ?? 'Draw saved, but Book of Shadows copy failed.')
          return
        }
        setDraws(prev => prev.map(d => d.id === drawId ? { ...d, journalEntryId: bosData.journalEntryId } : d))
        setStatusMsg('Saved to your draw log and copied to your Book of Shadows.')
      } else {
        setStatusMsg('Draw saved privately to your draw log.')
      }
    } finally {
      setSaving(false)
    }
  }

  async function handleSaveReflection(drawId: string) {
    setBusyId(drawId)
    try {
      const res = await fetch('/api/community/divination/' + drawId, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ firstImpression: editFirst, eveningReflection: editEvening }),
      })
      if (res.ok) {
        setDraws(prev => prev.map(d => d.id === drawId
          ? { ...d, firstImpression: editFirst.trim() || null, eveningReflection: editEvening.trim() || null }
          : d))
        setEditingId(null)
      }
    } finally {
      setBusyId(null)
    }
  }

  async function handleCopyToBos(drawId: string) {
    setBusyId(drawId)
    try {
      const res = await fetch('/api/community/divination/' + drawId, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save_to_bos' }),
      })
      const data = await res.json()
      if (res.ok && data.ok) {
        setDraws(prev => prev.map(d => d.id === drawId ? { ...d, journalEntryId: data.journalEntryId } : d))
      }
    } finally {
      setBusyId(null)
    }
  }

  async function handleDeleteDraw(drawId: string) {
    setBusyId(drawId)
    try {
      const res = await fetch('/api/community/divination/' + drawId, { method: 'DELETE' })
      if (res.ok) setDraws(prev => prev.filter(d => d.id !== drawId))
    } finally {
      setBusyId(null)
    }
  }

  async function handleClearAll() {
    if (!window.confirm('Clear all saved draws from your private draw history? Book of Shadows copies will remain intact.')) return
    const res = await fetch('/api/community/divination', { method: 'DELETE' })
    if (res.ok) {
      setDraws([])
      setSavedDrawId(null)
    }
  }

  const tabBtn = (active: boolean): React.CSSProperties => ({
    padding: '8px 14px',
    borderRadius: 'var(--radius)',
    border: '1px solid ' + (active ? 'var(--accent)' : 'var(--line)'),
    background: active ? 'var(--raised)' : 'var(--surface)',
    color: active ? 'var(--accent)' : 'var(--fg)',
    cursor: 'pointer',
    fontFamily: 'inherit',
    fontSize: 14,
    fontWeight: active ? 600 : 400,
  })

  return (
    <div>
      <div role="status" aria-live="polite" className="sr-only">{announcement}</div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 20 }}>
        <button type="button" style={tabBtn(tab === 'table')} onClick={() => setTab('table')}>Drawing Table</button>
        <button type="button" style={tabBtn(tab === 'history')} onClick={() => setTab('history')}>Recent Draws ({draws.length})</button>
        <button type="button" style={tabBtn(tab === 'patterns')} onClick={() => setTab('patterns')}>Gentle Patterns</button>
      </div>

      {tab === 'table' && (
        <div>
          <div style={cardStyle}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-end', justifyContent: 'space-between' }}>
              <div style={{ flex: '1 1 200px' }}>
                <label htmlFor="div-deck" style={{ display: 'block', fontSize: 13, color: 'var(--muted)', marginBottom: 6 }}>Deck</label>
                <select
                  id="div-deck"
                  value={deck}
                  onChange={e => handleDeckChange(e.target.value as DivinationDeck)}
                  style={input}
                >
                  <option value="tarot_rws">Tarot — 78 Cards (Major &amp; Minor Arcana)</option>
                  <option value="elder_futhark">Elder Futhark — 24 Runes</option>
                </select>
              </div>

              <div style={{ flex: '1 1 260px' }}>
                <label htmlFor="div-spread" style={{ display: 'block', fontSize: 13, color: 'var(--muted)', marginBottom: 6 }}>Spread</label>
                <div className="div-spread-choices" role="group" aria-label="Choose a spread" style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                  {availableSpreads.map(s => {
                    const key = s.id + '::' + (s.variant ?? '')
                    const active = key === selectedSpread.id + '::' + (selectedSpread.variant ?? '')
                    return (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={active}
                        onClick={() => { setSpreadKey(key); setActiveCards([]); setSavedDrawId(null) }}
                        style={{
                          padding: '7px 12px',
                          borderRadius: 999,
                          border: active ? '2px solid var(--accent)' : '1px solid var(--line)',
                          background: active ? 'rgba(212, 164, 150, 0.22)' : 'var(--surface)',
                          color: active ? 'var(--accent)' : 'var(--fg)',
                          fontWeight: active ? 700 : 400,
                          fontSize: 13,
                          cursor: 'pointer',
                          whiteSpace: 'normal',
                        }}
                      >
                        {s.label}
                      </button>
                    )
                  })}
                </div>
                <select
                  id="div-spread"
                  value={selectedSpread.id + '::' + (selectedSpread.variant ?? '')}
                  onChange={e => { setSpreadKey(e.target.value); setActiveCards([]); setSavedDrawId(null) }}
                  style={input}
                >
                  {availableSpreads.map(s => (
                    <option key={s.id + '::' + (s.variant ?? '')} value={s.id + '::' + (s.variant ?? '')}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>

              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 14, paddingBottom: 8, cursor: 'pointer' }}>
                <input type="checkbox" checked={reversalsEnabled} onChange={toggleReversals} />
                Include reversals{deck === 'elder_futhark' ? ' (asymmetric runes only)' : ''}
              </label>
            </div>

            <p style={{ ...muted, margin: '12px 0 10px' }}>
              {selectedSpread.description} <span style={{ color: 'var(--fg)' }}>{moonSummary}</span>
            </p>

            {selectedSpread.id === 'daily_one' && alreadyDrewDailyToday && (
              <p style={{ fontSize: 13, color: 'var(--accent)', margin: '0 0 10px' }}>
                You already logged today’s daily {deck === 'elder_futhark' ? 'rune' : 'card'} pull. You’re welcome to draw again — extra draws are labelled as another pull so your daily log stays honest.
              </p>
            )}

            <div style={{ marginTop: 10 }}>
              <label htmlFor="div-question" style={{ display: 'block', fontSize: 13, color: 'var(--muted)', marginBottom: 6 }}>
                Intention or question (optional, private)
              </label>
              <input
                id="div-question"
                type="text"
                value={question}
                onChange={e => setQuestion(e.target.value)}
                maxLength={500}
                placeholder="What would help me stay grounded today?"
                style={input}
              />
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 16, alignItems: 'center' }}>
              <button type="button" onClick={handleDraw} style={btn}>
                {activeCards.length ? 'Shuffle & Draw Again' : (deck === 'elder_futhark' ? 'Draw from the Rune Pouch' : 'Shuffle & Draw')}
              </button>
              {activeCards.some(c => !c.revealed) && (
                <button
                  type="button"
                  onClick={revealAll}
                  style={{ ...btn, background: 'var(--surface)', color: 'var(--accent)', border: '1px solid var(--accent)' }}
                >
                  Reveal All
                </button>
              )}
            </div>
          </div>

          {activeCards.length > 0 && (
            <div>
              {activeCards.length === 3 && (
                <p className="div-three-note" style={{ margin: '0 0 10px', fontSize: 14, color: 'var(--accent)' }}>
                  Here are your three cards. You can read them in order, from the first card to the third.
                </p>
              )}
              <div
                id="div-drawn-cards"
                className={activeCards.length === 3 ? 'div-spread-cards div-spread-cards-three' : 'div-spread-cards'}
                style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 16, marginBottom: 20 }}
              >
                {activeCards.map((item, idx) => (
                  <div
                    key={item.positionIndex}
                    style={{
                      ...cardStyle,
                      marginBottom: 0,
                      borderColor: item.revealed ? 'var(--accent)' : 'var(--line)',
                      background: item.revealed ? 'var(--surface)' : 'var(--raised)',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <span style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--accent)', fontWeight: 600 }}>
                          {idx + 1}. {item.positionLabel}
                        </span>
                        {item.revealed && (
                          <span style={{ fontSize: 12, padding: '2px 8px', borderRadius: 999, border: '1px solid var(--line)', color: item.reversed ? '#e8a87c' : 'var(--muted)' }}>
                            {item.reversed ? 'Reversed' : 'Upright'}
                          </span>
                        )}
                      </div>

                      {!item.revealed ? (
                        <button
                          type="button"
                          onClick={() => revealCard(idx)}
                          style={{
                            width: '100%',
                            minHeight: 170,
                            borderRadius: 'var(--radius)',
                            border: '1px dashed var(--accent)',
                            background: 'var(--bg)',
                            color: 'var(--accent)',
                            cursor: 'pointer',
                            fontFamily: 'inherit',
                            fontSize: 15,
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 8,
                            padding: 16,
                          }}
                        >
                          <span style={{ fontSize: 32 }} aria-hidden="true">{deck === 'elder_futhark' ? 'ᛟ' : '✦'}</span>
                          <span>Tap to reveal</span>
                          <span style={{ fontSize: 12, color: 'var(--muted)' }}>{item.hint}</span>
                        </button>
                      ) : (
                        <div>
                          <div style={{
                            textAlign: 'center',
                            padding: '14px 10px',
                            marginBottom: 12,
                            borderRadius: 'var(--radius)',
                            border: '1px solid var(--line)',
                            background: 'var(--bg)',
                          }}>
                            <div
                              style={{
                                fontSize: 36,
                                lineHeight: 1.1,
                                color: 'var(--accent)',
                                transform: item.reversed ? 'rotate(180deg)' : 'none',
                                display: 'inline-block',
                              }}
                              aria-hidden="true"
                            >
                              {item.card.glyph}
                            </div>
                            <div style={{ fontWeight: 700, fontSize: 18, marginTop: 6 }}>{item.card.name}</div>
                            <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                              {item.card.numberLabel}{item.card.element ? ' · ' + item.card.element : ''}
                            </div>
                          </div>

                          <p style={{ fontSize: 14, margin: '0 0 8px' }}>
                            <strong style={{ color: 'var(--accent)' }}>{item.reversed ? 'Reversed:' : 'Upright:'}</strong>{' '}
                            {item.reversed ? item.card.reversed : item.card.upright}
                          </p>
                          {item.card.prompt && (
                            <p style={{ fontSize: 13, color: 'var(--muted)', fontStyle: 'italic', margin: '0 0 10px' }}>
                              Prompt: {item.card.prompt}
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    {item.revealed && (
                      <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--line)', fontSize: 13 }}>
                        <a href={item.card.codexHref} style={link}>Read full Compendium entry →</a>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div style={cardStyle}>
                <label htmlFor="div-first-impression" style={{ display: 'block', fontSize: 14, fontWeight: 600, marginBottom: 6 }}>
                  First impression / personal reflection (private)
                </label>
                <textarea
                  id="div-first-impression"
                  rows={3}
                  value={firstImpression}
                  onChange={e => setFirstImpression(e.target.value)}
                  placeholder="What stands out right away? You can add an evening reflection later."
                  style={{ ...input, resize: 'vertical' }}
                />
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 12, alignItems: 'center' }}>
                  <button type="button" disabled={saving} onClick={() => handleSaveDraw(false)} style={btn}>
                    {savedDrawId ? 'Saved to Draw Log' : (saving ? 'Saving…' : 'Save Draw')}
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSaveDraw(true)}
                    style={{ ...btn, background: 'var(--surface)', color: 'var(--accent)', border: '1px solid var(--accent)' }}
                  >
                    Save &amp; Copy to Book of Shadows
                  </button>
                  <ShareToHearthButton
                    compact
                    sourceKind="divination"
                    defaultGuildSlug="guilds-divination-guild"
                    sourceMeta={{
                      label: activeCards.map(ac => ac.card.name + (ac.reversed ? ' (Reversed)' : '')).join(' · '),
                      detail: selectedSpread.label,
                    }}
                    defaultBody={'Just drew ' + activeCards.map(ac => ac.positionLabel + ': ' + ac.card.name + (ac.reversed ? ' (Reversed)' : '')).join(' · ') + (firstImpression ? '\n\n' + firstImpression : '')}
                    privacyNote="Opt-in share: your private draw log and reflections stay private unless you post them here."
                  />
                  {statusMsg && <span style={{ fontSize: 13, color: 'var(--accent)' }}>{statusMsg}</span>}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'history' && (
        <div>
          {draws.length === 0 ? (
            <div style={cardStyle}>
              <p style={{ margin: 0, color: 'var(--muted)' }}>
                No saved draws yet. Draw a card or rune on the Drawing Table and save it when you’d like to keep a record.
              </p>
            </div>
          ) : (
            draws.map(d => {
              const spreadDef = findSpread(d.spread, d.spreadVariant)
              const oracleVariant = isOracleVariant(d.spreadVariant) ? d.spreadVariant : null
              const historyLabel = oracleVariant
                ? oracleDeckName(oracleVariant) + (d.cards.length === 1 ? ' · One card' : ' · ' + d.cards.length + '-card spread')
                : spreadDef.label
              const isEditing = editingId === d.id
              return (
                <div key={d.id} style={cardStyle}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 8 }}>
                    <div>
                      <strong style={{ color: 'var(--accent)' }}>{historyLabel}</strong>
                      <span style={{ ...muted, marginLeft: 10 }}>{d.drawnOn}</span>
                      {d.isDaily && (
                        <span style={{ marginLeft: 8, fontSize: 11, padding: '2px 7px', borderRadius: 999, border: '1px solid var(--accent)', color: 'var(--accent)' }}>
                          Daily Pull
                        </span>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      {d.journalEntryId ? (
                        <a href="/community/book-of-shadows" style={{ ...link, fontSize: 13 }}>In Book of Shadows →</a>
                      ) : (
                        <button
                          type="button"
                          disabled={busyId === d.id}
                          onClick={() => handleCopyToBos(d.id)}
                          style={{ background: 'none', border: '1px solid var(--line)', borderRadius: 4, padding: '4px 10px', color: 'var(--accent)', fontSize: 12, cursor: 'pointer' }}
                        >
                          Copy to Book of Shadows
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(isEditing ? null : d.id)
                          setEditFirst(d.firstImpression ?? '')
                          setEditEvening(d.eveningReflection ?? '')
                        }}
                        style={{ background: 'none', border: '1px solid var(--line)', borderRadius: 4, padding: '4px 10px', color: 'var(--fg)', fontSize: 12, cursor: 'pointer' }}
                      >
                        {isEditing ? 'Cancel' : 'Edit Notes'}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === d.id}
                        onClick={() => handleDeleteDraw(d.id)}
                        style={{ background: 'none', border: 'none', color: 'var(--muted)', fontSize: 12, cursor: 'pointer' }}
                      >
                        Delete
                      </button>
                    </div>
                  </div>

                  {d.question && <p style={{ margin: '8px 0 6px', fontSize: 14 }}><em>“{d.question}”</em></p>}

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, margin: '10px 0' }}>
                    {d.cards.map(c => {
                      const oracle = oracleCard(c.codexEntryId)
                      if (oracle) {
                        return (
                          <span
                            key={c.positionIndex}
                            style={{
                              padding: '6px 10px',
                              borderRadius: 'var(--radius)',
                              border: '1px solid var(--line)',
                              background: 'var(--bg)',
                              color: 'var(--fg)',
                              fontSize: 13,
                            }}
                          >
                            <span style={{ color: 'var(--muted)' }}>{c.positionLabel}: </span>
                            <strong style={{ color: 'var(--accent)' }}>✦ {oracle.name}</strong>
                          </span>
                        )
                      }
                      const card = getCardById(c.codexEntryId)
                      return (
                        <a
                          key={c.positionIndex}
                          href={card?.codexHref ?? '/community/resources/divination/' + c.codexEntryId}
                          style={{
                            padding: '6px 10px',
                            borderRadius: 'var(--radius)',
                            border: '1px solid var(--line)',
                            background: 'var(--bg)',
                            textDecoration: 'none',
                            color: 'var(--fg)',
                            fontSize: 13,
                          }}
                        >
                          <span style={{ color: 'var(--muted)' }}>{c.positionLabel}: </span>
                          <strong style={{ color: 'var(--accent)' }}>{card?.glyph ?? '✦'} {card?.name ?? c.codexEntryId}</strong>
                          {c.reversed && <span style={{ color: '#e8a87c' }}> (rev.)</span>}
                        </a>
                      )
                    })}
                  </div>

                  {!isEditing ? (
                    <>
                      {d.firstImpression && <p style={{ margin: '6px 0 0', fontSize: 14 }}><strong>First impression:</strong> {d.firstImpression}</p>}
                      {d.eveningReflection && <p style={{ margin: '6px 0 0', fontSize: 14 }}><strong>Evening reflection:</strong> {d.eveningReflection}</p>}
                    </>
                  ) : (
                    <div style={{ marginTop: 10, display: 'grid', gap: 10 }}>
                      <div>
                        <label style={{ display: 'block', fontSize: 12, color: 'var(--muted)', marginBottom: 4 }}>First impression</label>
                        <textarea rows={2} value={editFirst} onChange={e => setEditFirst(e.target.value)} style={input} />
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: 12, color: 'var(--muted)', marginBottom: 4 }}>Evening reflection</label>
                        <textarea rows={2} value={editEvening} onChange={e => setEditEvening(e.target.value)} style={input} />
                      </div>
                      <div>
                        <button type="button" disabled={busyId === d.id} onClick={() => handleSaveReflection(d.id)} style={btn}>
                          Save Reflections
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )
            })
          )}
        </div>
      )}

      {tab === 'patterns' && (
        <div>
          <div style={cardStyle}>
            <strong style={{ color: 'var(--accent)', fontSize: 18 }}>Patterns in your draws</strong>
            <p style={{ ...muted, margin: '6px 0 0' }}>
              These numbers are strictly private and offered for quiet reflection — never prediction, and never streaks or pressure.
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 12, marginTop: 16 }}>
              <div style={{ padding: 12, borderRadius: 'var(--radius)', border: '1px solid var(--line)', background: 'var(--bg)' }}>
                <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--accent)' }}>{stats.totalDraws}</div>
                <div style={{ fontSize: 12, color: 'var(--muted)' }}>Saved draws</div>
              </div>
              <div style={{ padding: 12, borderRadius: 'var(--radius)', border: '1px solid var(--line)', background: 'var(--bg)' }}>
                <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--accent)' }}>{stats.totalCards}</div>
                <div style={{ fontSize: 12, color: 'var(--muted)' }}>Cards &amp; runes drawn</div>
              </div>
              <div style={{ padding: 12, borderRadius: 'var(--radius)', border: '1px solid var(--line)', background: 'var(--bg)' }}>
                <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--accent)' }}>{stats.dailyDraws}</div>
                <div style={{ fontSize: 12, color: 'var(--muted)' }}>Daily pulls logged</div>
              </div>
              <div style={{ padding: 12, borderRadius: 'var(--radius)', border: '1px solid var(--line)', background: 'var(--bg)' }}>
                <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--accent)' }}>{stats.reversedPct}%</div>
                <div style={{ fontSize: 12, color: 'var(--muted)' }}>Reversed ({stats.reversedCount})</div>
              </div>
            </div>
          </div>

          {!stats.readyForPatterns ? (
            <div style={cardStyle}>
              <p style={{ margin: 0, color: 'var(--muted)' }}>
                Detailed patterns (most-drawn cards, suit balance, and element balance) appear gently once you have logged at least 7 draws ({Math.max(0, 7 - stats.totalDraws)} more to go, at your own pace).
              </p>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16 }}>
              <div style={cardStyle}>
                <strong style={{ color: 'var(--accent)' }}>Most-drawn cards &amp; runes</strong>
                <ul style={{ listStyle: 'none', padding: 0, margin: '10px 0 0', display: 'grid', gap: 8 }}>
                  {stats.topCards.map(c => (
                    <li key={c.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 14 }}>
                      <a href={c.codexHref} style={link}>{c.glyph} {c.name}</a>
                      <span style={{ color: 'var(--muted)' }}>{c.count}×</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div style={cardStyle}>
                <strong style={{ color: 'var(--accent)' }}>Suit &amp; deck balance</strong>
                <ul style={{ listStyle: 'none', padding: 0, margin: '10px 0 0', display: 'grid', gap: 8 }}>
                  {stats.suits.map(s => (
                    <li key={s.suit} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
                      <span>{s.label}</span>
                      <span style={{ color: 'var(--muted)' }}>{s.count}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div style={cardStyle}>
                <strong style={{ color: 'var(--accent)' }}>Element balance</strong>
                <ul style={{ listStyle: 'none', padding: 0, margin: '10px 0 0', display: 'grid', gap: 8 }}>
                  {stats.elements.map(el => (
                    <li key={el.element} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
                      <span>{el.label}</span>
                      <span style={{ color: 'var(--muted)' }}>{el.count}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {draws.length > 0 && (
            <div style={{ marginTop: 12 }}>
              <button
                type="button"
                onClick={handleClearAll}
                style={{ background: 'none', border: '1px solid var(--line)', borderRadius: 'var(--radius)', padding: '7px 12px', color: 'var(--muted)', fontSize: 13, cursor: 'pointer' }}
              >
                Clear my draw history
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

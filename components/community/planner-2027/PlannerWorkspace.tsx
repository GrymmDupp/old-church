'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  PLANNER_2027_DATA,
  dayNumberForDate,
  formatPlannerDate,
  getAstroNotesForMonth,
  getDaysInRange,
  getEventsForDate,
  getMonthMeta,
  getMoonsForMonth,
  getSabbatsForMonth,
  getWeekdayCorrespondence,
  getWortForDate,
  monthNumberForDate,
  shiftPlannerDate,
} from '@/lib/planner-2027/data'
import {
  PLANNER_2027_END_DATE,
  PLANNER_2027_START_DATE,
  type PlannerDailyEntry,
  type PlannerEntitlement,
  type PlannerLetter,
  type PlannerMonthRecord,
} from '@/lib/planner-2027/types'
import ChecklistEditor from './ChecklistEditor'
import LetterToSelfView from './LetterToSelfView'
import ReferenceView from './ReferenceView'
import { DropInImage, MoonPhaseMedallion } from './PlannerArtwork'

type PlannerTab = 'daily' | 'weekly' | 'year' | 'letter' | 'reference'

const MOOD_CHIPS = ['Grounded', 'Hopeful', 'Restful', 'Creative', 'Tender', 'Energized', 'Reflective', 'Protective']

function blankEntry(entryDate: string): PlannerDailyEntry {
  return {
    entryDate,
    checkIn: '',
    notes: '',
    soulCareNote: '',
    tarotCard: '',
    tarotReflection: '',
    wortOfWeekNote: '',
    deepDiveNote: '',
    reminders: [],
    wishlist: [],
    mood: '',
    updatedAt: null,
  }
}

export default function PlannerWorkspace({
  entitlement,
  initialDate,
  initialLetter,
  initialMonths,
  initialEntry,
}: {
  entitlement: PlannerEntitlement
  initialDate: string
  initialLetter: PlannerLetter
  initialMonths: PlannerMonthRecord[]
  initialEntry: PlannerDailyEntry
}) {
  const [tab, setTab] = useState<PlannerTab>('daily')
  const [selectedDate, setSelectedDate] = useState(initialDate)
  const [entry, setEntry] = useState<PlannerDailyEntry>(initialEntry)
  const [entryCache, setEntryCache] = useState<Record<string, PlannerDailyEntry>>({
    [initialEntry.entryDate]: initialEntry,
  })
  const [entryLoading, setEntryLoading] = useState(false)
  const [entrySaving, setEntrySaving] = useState(false)
  const [entryStatus, setEntryStatus] = useState<string | null>(null)
  const [entryError, setEntryError] = useState<string | null>(null)

  const [months, setMonths] = useState<PlannerMonthRecord[]>(initialMonths)
  const [yearViewMode, setYearViewMode] = useState<'grid' | 'month'>('month')
  const [yaagOpen, setYaagOpen] = useState(false)
  const [selectedMonth, setSelectedMonth] = useState(monthNumberForDate(initialDate))
  const [monthSaving, setMonthSaving] = useState(false)
  const [monthStatus, setMonthStatus] = useState<string | null>(null)
  const [monthError, setMonthError] = useState<string | null>(null)

  const [letter, setLetter] = useState<PlannerLetter>(initialLetter)

  const [weekEntries, setWeekEntries] = useState<Record<string, PlannerDailyEntry>>({
    [initialEntry.entryDate]: initialEntry,
  })
  const [weekLoading, setWeekLoading] = useState(false)

  const activeDayNumber = useMemo(() => dayNumberForDate(selectedDate), [selectedDate])
  const activeWeekday = useMemo(() => getWeekdayCorrespondence(selectedDate), [selectedDate])
  const activeWort = useMemo(() => getWortForDate(selectedDate), [selectedDate])
  const activeEvents = useMemo(() => getEventsForDate(selectedDate), [selectedDate])
  const activeMonthMeta = useMemo(() => getMonthMeta(selectedMonth), [selectedMonth])
  const activeMonthRecord = months[selectedMonth - 1]
  const activeWeekIndex = useMemo(() => {
    const idx = PLANNER_2027_DATA.wortsOfWeek.findIndex(w => selectedDate >= w.startDate && selectedDate <= w.endDate)
    return idx >= 0 ? idx : 0
  }, [selectedDate])
  const activeWeek = PLANNER_2027_DATA.wortsOfWeek[activeWeekIndex]
  const activeWeekDays = useMemo(() => getDaysInRange(activeWeek.startDate, activeWeek.endDate), [activeWeek])

  const loadDay = useCallback(
    async (iso: string) => {
      setSelectedDate(iso)
      setSelectedMonth(monthNumberForDate(iso))
      setEntryStatus(null)
      setEntryError(null)
      if (entryCache[iso]) {
        setEntry(entryCache[iso])
        return
      }
      setEntryLoading(true)
      try {
        const res = await fetch('/api/community/planner-2027/entry?date=' + encodeURIComponent(iso))
        const json = await res.json().catch(() => null)
        const loaded: PlannerDailyEntry = res.ok && json?.ok && json.entry ? json.entry : blankEntry(iso)
        setEntry(loaded)
        setEntryCache(prev => ({ ...prev, [iso]: loaded }))
      } catch {
        setEntry(blankEntry(iso))
      } finally {
        setEntryLoading(false)
      }
    },
    [entryCache],
  )

  const saveEntry = useCallback(async () => {
    setEntrySaving(true)
    setEntryError(null)
    setEntryStatus(null)
    try {
      const res = await fetch('/api/community/planner-2027/entry', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(entry),
      })
      const json = await res.json().catch(() => null)
      if (!res.ok || !json?.ok) {
        setEntryError(json?.message ?? 'Could not save this day.')
        return
      }
      const saved: PlannerDailyEntry = json.entry
      setEntry(saved)
      setEntryCache(prev => ({ ...prev, [saved.entryDate]: saved }))
      setWeekEntries(prev => ({ ...prev, [saved.entryDate]: saved }))
      setEntryStatus('Saved privately.')
    } catch {
      setEntryError('The connection was interrupted while saving. Please check your internet connection and try again.')
    } finally {
      setEntrySaving(false)
    }
  }, [entry])

  // Ctrl/Cmd+S shortcut on Daily Spread
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's' && tab === 'daily') {
        e.preventDefault()
        void saveEntry()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [tab, saveEntry])

  // Load entries for active week when switching to Weekly tab or changing week
  useEffect(() => {
    if (tab !== 'weekly') return
    let cancelled = false
    setWeekLoading(true)
    fetch(
      '/api/community/planner-2027/entry?start=' +
        encodeURIComponent(activeWeek.startDate) +
        '&end=' +
        encodeURIComponent(activeWeek.endDate),
    )
      .then(r => r.json())
      .then(json => {
        if (cancelled || !json?.ok || !Array.isArray(json.entries)) return
        setWeekEntries(prev => {
          const next = { ...prev }
          for (const e of json.entries as PlannerDailyEntry[]) next[e.entryDate] = e
          return next
        })
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setWeekLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [tab, activeWeek.startDate, activeWeek.endDate])

  function updateMonthLocal(patch: Partial<PlannerMonthRecord>) {
    setMonths(prev => prev.map(m => (m.month === selectedMonth ? { ...m, ...patch } : m)))
  }

  async function saveMonth() {
    setMonthSaving(true)
    setMonthStatus(null)
    setMonthError(null)
    try {
      const res = await fetch('/api/community/planner-2027/month', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(activeMonthRecord),
      })
      const json = await res.json().catch(() => null)
      if (!res.ok || !json?.ok) {
        setMonthError(json?.message ?? 'Could not save month spread.')
        return
      }
      setMonths(prev => prev.map(m => (m.month === selectedMonth ? json.month : m)))
      setMonthStatus(activeMonthMeta.name + ' saved privately.')
    } catch {
      setMonthError('The connection was interrupted while saving. Please check your internet connection and try again.')
    } finally {
      setMonthSaving(false)
    }
  }

  const weekEvents = useMemo(() => {
    const moons = PLANNER_2027_DATA.moons.filter(m => m.date >= activeWeek.startDate && m.date <= activeWeek.endDate)
    const sabbats = PLANNER_2027_DATA.sabbats.filter(s => s.date >= activeWeek.startDate && s.date <= activeWeek.endDate)
    const astro = PLANNER_2027_DATA.astroNotes.filter(
      a => a.date <= activeWeek.endDate && (a.endDate ?? a.date) >= activeWeek.startDate,
    )
    return { moons, sabbats, astro }
  }, [activeWeek])

  const cardStyle: React.CSSProperties = {
    background: 'rgba(38, 17, 48, 0.84)',
    border: '1px solid rgba(212, 164, 150, 0.28)',
    borderRadius: 16,
    padding: 18,
  }

  const fieldStyle: React.CSSProperties = {
    width: '100%',
    padding: '10px 12px',
    borderRadius: 10,
    border: '1px solid rgba(212, 164, 150, 0.28)',
    background: 'rgba(19, 6, 24, 0.6)',
    color: '#fcf4f3',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: 1.55,
  }

  const labelStyle: React.CSSProperties = {
    display: 'block',
    fontSize: 12,
    letterSpacing: '0.07em',
    textTransform: 'uppercase',
    color: '#d4a496',
    marginBottom: 5,
  }

  return (
    <main style={{ maxWidth: 1040, margin: '0 auto', padding: '24px 16px 72px', color: '#fcf4f3' }}>
      {/* Hero Header */}
      <div
        style={{
          borderRadius: 20,
          border: '1px solid rgba(212, 164, 150, 0.36)',
          background:
            'radial-gradient(ellipse at 15% 15%, rgba(143, 91, 82, 0.3), transparent 55%), linear-gradient(155deg, rgba(42, 21, 49, 0.94), rgba(30, 12, 35, 0.96))',
          padding: '22px 22px 18px',
          marginBottom: 18,
          position: 'relative',
          overflow: 'hidden',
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
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', justifyContent: 'space-between', position: 'relative' }}>
          <div>
            <div style={{ fontSize: 12, letterSpacing: '0.09em', textTransform: 'uppercase', color: '#d4a496' }}>
              The Old Church with the Purple Door • {entitlement.source === 'founder_gift' ? 'Founder Edition' : 'Unlocked Add-On'}
            </div>
            <h1 style={{ margin: '4px 0 2px', fontSize: 30, color: '#fcf4f3' }}>
              2027 Daily Majickal Planner
            </h1>
            {PLANNER_2027_DATA.assets.divider && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={PLANNER_2027_DATA.assets.divider}
                alt=""
                aria-hidden="true"
                style={{ width: 170, height: 'auto', opacity: 0.45, margin: '2px 0 4px', display: 'block', pointerEvents: 'none' }}
              />
            )}
            <p style={{ margin: 0, fontSize: 14, color: '#cbbdd0' }}>
              Welcome to a year of magical days. All dates and moon details use Eastern Time, and your planner is saved privately to your account.
            </p>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <span
              style={{
                padding: '5px 12px',
                borderRadius: 999,
                background: 'rgba(143, 91, 82, 0.25)',
                border: '1px solid rgba(212, 164, 150, 0.42)',
                color: '#d4a496',
                fontSize: 12,
              }}
            >
              Day {activeDayNumber} of 366
            </span>
            {letter.sealedAt && !letter.reopenedAt && (
              <span
                style={{
                  padding: '5px 12px',
                  borderRadius: 999,
                  background: 'rgba(54, 32, 62, 0.8)',
                  border: '1px solid rgba(212, 164, 150, 0.35)',
                  color: '#fcf4f3',
                  fontSize: 12,
                }}
              >
                Letter Sealed
              </span>
            )}
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav aria-label="Planner sections" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 16 }}>
          {([
            ['daily', 'Daily Spread'],
            ['weekly', 'Weekly Spread'],
            ['year', '2027 Year & Months'],
            ['letter', 'Letter to Self'],
            ['reference', 'Reference Pages'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              style={{
                padding: '8px 14px',
                borderRadius: 12,
                border: tab === key ? '1px solid #d4a496' : '1px solid rgba(212, 164, 150, 0.24)',
                background: tab === key ? '#8f5b52' : 'rgba(19, 6, 24, 0.5)',
                color: '#fcf4f3',
                fontFamily: 'inherit',
                fontSize: 14,
                cursor: 'pointer',
              }}
            >
              {label}
            </button>
          ))}
        </nav>
      </div>

      {/* DAILY SPREAD */}
      {tab === 'daily' && (
        <div style={{ display: 'grid', gap: 16 }}>
          {/* Date Controls */}
          <div style={{ ...cardStyle, padding: 14, display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                disabled={selectedDate <= PLANNER_2027_START_DATE}
                onClick={() => void loadDay(shiftPlannerDate(selectedDate, -1))}
                style={{ padding: '7px 12px', borderRadius: 10, border: '1px solid rgba(212, 164, 150, 0.35)', background: 'rgba(54, 32, 62, 0.8)', color: '#fcf4f3', cursor: 'pointer', fontFamily: 'inherit' }}
              >
                ← Prev
              </button>
              <input
                type="date"
                min={PLANNER_2027_START_DATE}
                max={PLANNER_2027_END_DATE}
                value={selectedDate}
                onChange={e => {
                  if (e.target.value >= PLANNER_2027_START_DATE && e.target.value <= PLANNER_2027_END_DATE) {
                    void loadDay(e.target.value)
                  }
                }}
                style={{ ...fieldStyle, width: 'auto', padding: '7px 10px' }}
              />
              <button
                type="button"
                disabled={selectedDate >= PLANNER_2027_END_DATE}
                onClick={() => void loadDay(shiftPlannerDate(selectedDate, 1))}
                style={{ padding: '7px 12px', borderRadius: 10, border: '1px solid rgba(212, 164, 150, 0.35)', background: 'rgba(54, 32, 62, 0.8)', color: '#fcf4f3', cursor: 'pointer', fontFamily: 'inherit' }}
              >
                Next →
              </button>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" onClick={() => void loadDay('2027-01-01')} style={{ padding: '6px 10px', borderRadius: 999, border: '1px solid rgba(212, 164, 150, 0.28)', background: 'transparent', color: '#d4a496', fontSize: 12, cursor: 'pointer', fontFamily: 'inherit' }}>Day 1</button>
              <button type="button" onClick={() => void loadDay('2028-01-01')} style={{ padding: '6px 10px', borderRadius: 999, border: '1px solid rgba(212, 164, 150, 0.28)', background: 'transparent', color: '#d4a496', fontSize: 12, cursor: 'pointer', fontFamily: 'inherit' }}>Day 366</button>
            </div>
          </div>

          {/* Weekday Theme & Sky Banner */}
          <div
            style={{
              ...cardStyle,
              background: 'radial-gradient(ellipse at 90% 10%, rgba(143, 91, 82, 0.28), transparent 55%), rgba(42, 21, 49, 0.88)',
              borderColor: 'rgba(212, 164, 150, 0.4)',
              display: 'grid',
              gap: 12,
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <DropInImage
                  src={activeWeekday.imagePath}
                  alt={activeWeekday.planet}
                  style={{ width: 46, height: 46, objectFit: 'contain' }}
                  fallback={
                    <div
                      style={{
                        width: 48,
                        height: 48,
                        borderRadius: '50%',
                        background: 'rgba(143, 91, 82, 0.28)',
                        border: '1px solid rgba(212, 164, 150, 0.5)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 22,
                        color: '#d4a496',
                      }}
                    >
                      {activeWeekday.planetSymbol}
                    </div>
                  }
                />
                <div>
                  <div style={{ fontSize: 12, color: '#d4a496', letterSpacing: '0.07em', textTransform: 'uppercase' }}>
                    Day {activeDayNumber} of 366 • {activeWeekday.planet} • {activeWeekday.element}
                  </div>
                  <h2 style={{ margin: '2px 0', fontSize: 24, color: '#fcf4f3' }}>{formatPlannerDate(selectedDate)}</h2>
                  <div style={{ color: '#d4a496', fontSize: 15 }}>{activeWeekday.themeTitle}</div>
                </div>
              </div>
              <div style={{ textAlign: 'right', maxWidth: 280 }}>
                <div style={{ fontSize: 11, color: '#cbbdd0', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                  Wort of the Week (W{activeWort.weekNumber})
                </div>
                <div style={{ fontSize: 17, color: '#d4a496' }}>{activeWort.wort}</div>
                <div style={{ fontSize: 12, color: '#cbbdd0' }}>{activeWort.correspondence}</div>
              </div>
            </div>

            {(activeEvents.moons.length > 0 || activeEvents.sabbats.length > 0 || activeEvents.astro.length > 0) && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {activeEvents.sabbats.map(s => (
                  <span key={s.name} style={{ padding: '4px 10px', borderRadius: 999, background: '#8f5b52', color: '#fcf4f3', fontSize: 12 }}>
                    Sabbat: {s.name}
                  </span>
                ))}
                {activeEvents.moons.map(m => (
                  <span key={m.name} style={{ padding: '4px 10px', borderRadius: 999, background: 'rgba(212, 164, 150, 0.2)', border: '1px solid rgba(212, 164, 150, 0.45)', color: '#fcf4f3', fontSize: 12 }}>
                    {m.name} • {m.timeLabel}
                  </span>
                ))}
                {activeEvents.astro.slice(0, 3).map(a => (
                  <span key={a.title} style={{ padding: '4px 10px', borderRadius: 999, background: 'rgba(54, 32, 62, 0.85)', border: '1px solid rgba(212, 164, 150, 0.25)', color: '#cbbdd0', fontSize: 12 }}>
                    {a.title}
                  </span>
                ))}
              </div>
            )}
          </div>

          {entryLoading ? (
            <div style={{ ...cardStyle, color: '#cbbdd0' }}>Loading spread...</div>
          ) : (
            <div style={{ display: 'grid', gap: 16 }}>
              {/* Mood & Check-in */}
              <div style={{ ...cardStyle, display: 'grid', gap: 14 }}>
                <div>
                  <span style={labelStyle}>Energy &amp; Mood</span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {MOOD_CHIPS.map(m => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setEntry(prev => ({ ...prev, mood: prev.mood === m ? '' : m }))}
                        style={{
                          padding: '5px 11px',
                          borderRadius: 999,
                          border: entry.mood === m ? '1px solid #d4a496' : '1px solid rgba(212, 164, 150, 0.22)',
                          background: entry.mood === m ? '#8f5b52' : 'rgba(19, 6, 24, 0.5)',
                          color: '#fcf4f3',
                          fontSize: 13,
                          cursor: 'pointer',
                          fontFamily: 'inherit',
                        }}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label style={labelStyle}>Daily Check-In</label>
                  <textarea
                    rows={2}
                    value={entry.checkIn}
                    onChange={e => setEntry(prev => ({ ...prev, checkIn: e.target.value }))}
                    placeholder="How are body, mind, and hearth feeling today?"
                    style={fieldStyle}
                  />
                </div>

                <div>
                  <label style={labelStyle}>Daily Notes &amp; Intentions</label>
                  <textarea
                    rows={4}
                    value={entry.notes}
                    onChange={e => setEntry(prev => ({ ...prev, notes: e.target.value }))}
                    placeholder="Plans, synchronicities, dreams, gratitude, or kitchen-table spells..."
                    style={fieldStyle}
                  />
                </div>
              </div>

              {/* Weekly Rhythm Prompts */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 14 }}>
                <div style={cardStyle}>
                  <label style={labelStyle}>Soul Care Sunday Note</label>
                  <textarea
                    rows={3}
                    value={entry.soulCareNote}
                    onChange={e => setEntry(prev => ({ ...prev, soulCareNote: e.target.value }))}
                    placeholder="Rest, nourishment, bath, tea, or community warmth..."
                    style={fieldStyle}
                  />
                </div>

                <div style={{ ...cardStyle, display: 'grid', gap: 8 }}>
                  <label style={labelStyle}>Tarot Tuesday / Daily Pull</label>
                  <input
                    value={entry.tarotCard}
                    onChange={e => setEntry(prev => ({ ...prev, tarotCard: e.target.value }))}
                    placeholder="Card or rune name (e.g., The Star)"
                    style={fieldStyle}
                  />
                  <textarea
                    rows={2}
                    value={entry.tarotReflection}
                    onChange={e => setEntry(prev => ({ ...prev, tarotReflection: e.target.value }))}
                    placeholder="What is it asking you to notice today?"
                    style={fieldStyle}
                  />
                </div>

                <div style={cardStyle}>
                  <label style={labelStyle}>Wortcunning Wednesday • {activeWort.wort}</label>
                  <p style={{ margin: '0 0 8px', fontSize: 12, color: '#cbbdd0' }}>{activeWort.prompt}</p>
                  <textarea
                    rows={3}
                    value={entry.wortOfWeekNote}
                    onChange={e => setEntry(prev => ({ ...prev, wortOfWeekNote: e.target.value }))}
                    placeholder="Herbal notes, folklore, tea recipe, or garden observation..."
                    style={fieldStyle}
                  />
                </div>

                <div style={cardStyle}>
                  <label style={labelStyle}>Deep Dive Prompt</label>
                  <p style={{ margin: '0 0 8px', fontSize: 12, color: '#cbbdd0' }}>{activeWeekday.promptHint}</p>
                  <textarea
                    rows={3}
                    value={entry.deepDiveNote}
                    onChange={e => setEntry(prev => ({ ...prev, deepDiveNote: e.target.value }))}
                    placeholder="Write freely..."
                    style={fieldStyle}
                  />
                </div>
              </div>

              {/* Reminders & Wishlist */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 14 }}>
                <div style={cardStyle}>
                  <ChecklistEditor
                    label="Reminders"
                    placeholder="Add a reminder for today..."
                    items={entry.reminders}
                    onChange={reminders => setEntry(prev => ({ ...prev, reminders }))}
                  />
                </div>
                <div style={cardStyle}>
                  <ChecklistEditor
                    label="Wishlist & Altar Notes"
                    placeholder="Book, herb, crystal, or cozy wish..."
                    items={entry.wishlist}
                    onChange={wishlist => setEntry(prev => ({ ...prev, wishlist }))}
                  />
                </div>
              </div>

              {/* Save Bar */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
                <button
                  type="button"
                  disabled={entrySaving}
                  onClick={() => void saveEntry()}
                  style={{
                    background: '#8f5b52',
                    color: '#fcf4f3',
                    border: '1px solid rgba(212, 164, 150, 0.6)',
                    borderRadius: 12,
                    padding: '10px 22px',
                    fontFamily: 'inherit',
                    fontSize: 15,
                    cursor: 'pointer',
                  }}
                >
                  {entrySaving ? 'Saving...' : 'Save Day ' + activeDayNumber}
                </button>
                <span style={{ fontSize: 12, color: '#cbbdd0' }}>You can also save by pressing Ctrl + S on a computer, or Command + S on a Mac.</span>
                {entryStatus && <span style={{ fontSize: 13, color: '#d4a496' }}>{entryStatus}</span>}
                {entryError && <span style={{ fontSize: 13, color: '#f0a3a3' }}>{entryError}</span>}
              </div>
            </div>
          )}
        </div>
      )}

      {/* WEEKLY SPREAD */}
      {tab === 'weekly' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <div style={{ ...cardStyle, display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between' }}>
            <button
              type="button"
              disabled={activeWeekIndex === 0}
              onClick={() => {
                const prev = PLANNER_2027_DATA.wortsOfWeek[Math.max(0, activeWeekIndex - 1)]
                void loadDay(prev.startDate)
              }}
              style={{ padding: '7px 12px', borderRadius: 10, border: '1px solid rgba(212, 164, 150, 0.35)', background: 'rgba(54, 32, 62, 0.8)', color: '#fcf4f3', cursor: 'pointer', fontFamily: 'inherit' }}
            >
              ← Prev Week
            </button>
            <div style={{ textAlign: 'center' }}>
              <strong style={{ fontSize: 20, color: '#fcf4f3' }}>Week {activeWeek.weekNumber} of {PLANNER_2027_DATA.wortsOfWeek.length}</strong>
              <div style={{ fontSize: 13, color: '#d4a496' }}>
                {formatPlannerDate(activeWeek.startDate, { month: 'short', day: 'numeric' })} – {formatPlannerDate(activeWeek.endDate, { month: 'short', day: 'numeric', year: 'numeric' })}
              </div>
            </div>
            <button
              type="button"
              disabled={activeWeekIndex >= PLANNER_2027_DATA.wortsOfWeek.length - 1}
              onClick={() => {
                const next = PLANNER_2027_DATA.wortsOfWeek[Math.min(PLANNER_2027_DATA.wortsOfWeek.length - 1, activeWeekIndex + 1)]
                void loadDay(next.startDate)
              }}
              style={{ padding: '7px 12px', borderRadius: 10, border: '1px solid rgba(212, 164, 150, 0.35)', background: 'rgba(54, 32, 62, 0.8)', color: '#fcf4f3', cursor: 'pointer', fontFamily: 'inherit' }}
            >
              Next Week →
            </button>
          </div>

          <div style={{ ...cardStyle, borderColor: 'rgba(212, 164, 150, 0.42)', display: 'grid', gap: 8 }}>
            <div style={{ fontSize: 12, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#d4a496' }}>
              Wort of the Week
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: 10 }}>
              <strong style={{ fontSize: 26, color: '#fcf4f3' }}>{activeWort.wort}</strong>
              {activeWort.latinName && <span style={{ color: '#cbbdd0', fontStyle: 'italic', fontSize: 14 }}>{activeWort.latinName}</span>}
            </div>
            <div style={{ color: '#d4a496', fontSize: 14 }}>{activeWort.correspondence}</div>
            <p style={{ margin: 0, color: '#cbbdd0', fontSize: 14 }}>{activeWort.prompt}</p>
            {(weekEvents.sabbats.length > 0 || weekEvents.moons.length > 0) && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                {weekEvents.sabbats.map(s => (
                  <span key={s.date} style={{ fontSize: 12, padding: '3px 10px', borderRadius: 999, background: '#8f5b52', color: '#fcf4f3' }}>
                    {s.name} ({s.date.slice(5)})
                  </span>
                ))}
                {weekEvents.moons.map(m => (
                  <span key={m.date} style={{ fontSize: 12, padding: '3px 10px', borderRadius: 999, background: 'rgba(212, 164, 150, 0.2)', border: '1px solid rgba(212, 164, 150, 0.4)', color: '#fcf4f3' }}>
                    {m.name} ({m.date.slice(5)} • {m.timeLabel})
                  </span>
                ))}
              </div>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}>
            {activeWeekDays.map(iso => {
              const wd = getWeekdayCorrespondence(iso)
              const ev = getEventsForDate(iso)
              const saved = weekEntries[iso] ?? entryCache[iso]
              const hasContent = Boolean(saved && (saved.checkIn || saved.notes || saved.tarotCard || saved.reminders.length))
              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => {
                    void loadDay(iso)
                    setTab('daily')
                  }}
                  style={{
                    ...cardStyle,
                    textAlign: 'left',
                    cursor: 'pointer',
                    display: 'grid',
                    gap: 6,
                    fontFamily: 'inherit',
                    borderColor: iso === selectedDate ? '#d4a496' : 'rgba(212, 164, 150, 0.26)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <strong style={{ color: '#fcf4f3', fontSize: 17 }}>{wd.dayName}</strong>
                    <span style={{ fontSize: 12, color: '#d4a496' }}>Day {dayNumberForDate(iso)}</span>
                  </div>
                  <div style={{ fontSize: 13, color: '#d4a496' }}>
                    {formatPlannerDate(iso, { month: 'short', day: 'numeric' })} • {wd.themeTitle}
                  </div>
                  {ev.sabbats.map(s => (
                    <span key={s.name} style={{ fontSize: 12, color: '#fcf4f3', background: 'rgba(143, 91, 82, 0.45)', padding: '2px 8px', borderRadius: 999, width: 'fit-content' }}>
                      {s.name}
                    </span>
                  ))}
                  {ev.moons.map(m => (
                    <span key={m.name} style={{ fontSize: 12, color: '#cbbdd0' }}>
                      ◐ {m.name}
                    </span>
                  ))}
                  <p style={{ margin: '4px 0 0', fontSize: 13, color: hasContent ? '#fcf4f3' : '#cbbdd0', opacity: hasContent ? 0.95 : 0.7 }}>
                    {weekLoading
                      ? 'Loading...'
                      : saved?.checkIn
                        ? saved.checkIn.slice(0, 90)
                        : saved?.notes
                          ? saved.notes.slice(0, 90)
                          : saved?.tarotCard
                            ? 'Card: ' + saved.tarotCard
                            : 'Tap to open daily spread →'}
                  </p>
                  {saved?.mood && (
                    <span style={{ fontSize: 11, color: '#d4a496' }}>Mood: {saved.mood}</span>
                  )}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* YEAR & MONTHLY VIEWS */}
      {tab === 'year' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => setYearViewMode('grid')}
                style={{
                  padding: '7px 14px',
                  borderRadius: 999,
                  border: yearViewMode === 'grid' ? '1px solid #d4a496' : '1px solid rgba(212, 164, 150, 0.24)',
                  background: yearViewMode === 'grid' ? '#8f5b52' : 'rgba(42, 21, 49, 0.72)',
                  color: '#fcf4f3',
                  fontFamily: 'inherit',
                  fontSize: 13,
                  cursor: 'pointer',
                }}
              >
                Year-at-a-Glance
              </button>
              <button
                type="button"
                onClick={() => setYearViewMode('month')}
                style={{
                  padding: '7px 14px',
                  borderRadius: 999,
                  border: yearViewMode === 'month' ? '1px solid #d4a496' : '1px solid rgba(212, 164, 150, 0.24)',
                  background: yearViewMode === 'month' ? '#8f5b52' : 'rgba(42, 21, 49, 0.72)',
                  color: '#fcf4f3',
                  fontFamily: 'inherit',
                  fontSize: 13,
                  cursor: 'pointer',
                }}
              >
                Monthly Spread
              </button>
            </div>
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
              {PLANNER_2027_DATA.months.map(m => (
                <button
                  key={m.month}
                  type="button"
                  onClick={() => {
                    setSelectedMonth(m.month)
                    setMonthStatus(null)
                    setMonthError(null)
                    setYearViewMode('month')
                  }}
                  style={{
                    padding: '4px 9px',
                    borderRadius: 8,
                    border: selectedMonth === m.month ? '1px solid #d4a496' : '1px solid rgba(212, 164, 150, 0.18)',
                    background: selectedMonth === m.month ? '#8f5b52' : 'rgba(19, 6, 24, 0.45)',
                    color: '#fcf4f3',
                    fontSize: 12,
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                  }}
                >
                  {m.shortName}
                </button>
              ))}
            </div>
          </div>

          {yearViewMode === 'grid' ? (
            <div style={{ display: 'grid', gap: 18 }}>
              {PLANNER_2027_DATA.assets.yaagImage && (
                <div
                  style={{
                    ...cardStyle,
                    borderColor: 'rgba(212, 164, 150, 0.36)',
                    display: 'grid',
                    gap: 12,
                  }}
                >
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                    <div>
                      <div style={{ fontSize: 12, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#d4a496' }}>
                        Printable 2027 Reference Grid
                      </div>
                      <h3 style={{ margin: '2px 0 0', fontSize: 20, color: '#fcf4f3' }}>
                        2027 Year-at-a-Glance Calendar
                      </h3>
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                      <button
                        type="button"
                        onClick={() => setYaagOpen(true)}
                        style={{
                          padding: '7px 14px',
                          borderRadius: 10,
                          border: '1px solid rgba(212, 164, 150, 0.42)',
                          background: 'rgba(54, 32, 62, 0.85)',
                          color: '#fcf4f3',
                          fontSize: 13,
                          cursor: 'pointer',
                          fontFamily: 'inherit',
                        }}
                      >
                        View Full Size
                      </button>
                      {PLANNER_2027_DATA.assets.yaagDownload && (
                        <a
                          href={PLANNER_2027_DATA.assets.yaagDownload}
                          download="purple-door-2027-year-at-a-glance.png"
                          style={{
                            padding: '7px 14px',
                            borderRadius: 10,
                            border: '1px solid rgba(212, 164, 150, 0.5)',
                            background: '#8f5b52',
                            color: '#fcf4f3',
                            fontSize: 13,
                            textDecoration: 'none',
                          }}
                        >
                          Download Print PNG
                        </a>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setYaagOpen(true)}
                    aria-label="Open 2027 Year-at-a-Glance calendar full size"
                    style={{
                      padding: 10,
                      borderRadius: 12,
                      background: '#fcf4f3',
                      border: '1px solid rgba(212, 164, 150, 0.45)',
                      cursor: 'zoom-in',
                      display: 'block',
                      width: '100%',
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={PLANNER_2027_DATA.assets.yaagImage}
                      alt="2027 Year-at-a-Glance calendar showing all 12 months with Sabbats and 12 Full Moons marked"
                      style={{ width: '100%', maxWidth: 820, height: 'auto', margin: '0 auto', display: 'block', borderRadius: 6 }}
                    />
                  </button>
                </div>
              )}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 14 }}>
              {PLANNER_2027_DATA.months.map(m => {
                const sabbats = getSabbatsForMonth(m.month)
                const moons = getMoonsForMonth(m.month)
                const rec = months[m.month - 1]
                const count = rec.appointments.length + rec.goals.length + rec.importantDates.length
                return (
                  <button
                    key={m.month}
                    type="button"
                    onClick={() => {
                      setSelectedMonth(m.month)
                      setYearViewMode('month')
                    }}
                    style={{
                      ...cardStyle,
                      textAlign: 'left',
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                      display: 'grid',
                      gap: 6,
                      borderColor: selectedMonth === m.month ? '#d4a496' : 'rgba(212, 164, 150, 0.26)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ fontSize: 20, color: '#fcf4f3' }}>{m.name}</strong>
                      <span style={{ fontSize: 12, color: '#d4a496' }}>{m.fullMoonName}</span>
                    </div>
                    <p style={{ margin: 0, fontSize: 13, fontStyle: 'italic', color: '#cbbdd0' }}>“{m.mantra}”</p>
                    <div style={{ fontSize: 12, color: '#d4a496' }}>
                      {m.birthFlower} · {m.birthStone}
                    </div>
                    {sabbats.length > 0 && (
                      <div style={{ fontSize: 12, color: '#fcf4f3', background: 'rgba(143, 91, 82, 0.42)', padding: '2px 8px', borderRadius: 999, width: 'fit-content' }}>
                        {sabbats.map(s => s.name).join(' · ')}
                      </div>
                    )}
                    <div style={{ fontSize: 12, color: '#cbbdd0' }}>
                      {moons.length} moon events · {count} saved items
                    </div>
                  </button>
                )
              })}
              </div>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 16 }}>
              <div style={{ ...cardStyle, borderColor: 'rgba(212, 164, 150, 0.4)', display: 'grid', gap: 12 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10 }}>
                  <div>
                    <div style={{ fontSize: 12, letterSpacing: '0.09em', textTransform: 'uppercase', color: '#d4a496' }}>
                      {String(activeMonthMeta.month).padStart(2, '0')} • 2027 Monthly Spread
                    </div>
                    <h2 style={{ margin: '2px 0 4px', fontSize: 30, color: '#fcf4f3' }}>{activeMonthMeta.name} 2027</h2>
                    <p style={{ margin: 0, fontSize: 16, fontStyle: 'italic', color: '#fcf4f3' }}>“{activeMonthMeta.mantra}”</p>
                  </div>
                  <MoonPhaseMedallion
                    phase="full"
                    size={62}
                    imagePath={selectedMonth === 1 ? (PLANNER_2027_DATA.assets.wolfFullMoon ?? PLANNER_2027_DATA.assets.moonPhases.full) : PLANNER_2027_DATA.assets.moonPhases.full}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10 }}>
                  <div style={{ padding: 12, borderRadius: 12, background: 'rgba(19, 6, 24, 0.5)', border: '1px solid rgba(212, 164, 150, 0.2)', display: 'flex', gap: 10, alignItems: 'center' }}>
                    {activeMonthMeta.birthFlowerImage && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={activeMonthMeta.birthFlowerImage} alt={activeMonthMeta.birthFlower} style={{ width: 52, height: 52, objectFit: 'contain', flexShrink: 0 }} />
                    )}
                    <div>
                      <div style={{ fontSize: 11, color: '#d4a496', textTransform: 'uppercase' }}>Birth Flower</div>
                      <strong style={{ fontSize: 15 }}>{activeMonthMeta.birthFlower}</strong>
                      <div style={{ fontSize: 12, color: '#cbbdd0' }}>{activeMonthMeta.birthFlowerMeaning}</div>
                    </div>
                  </div>
                  <div style={{ padding: 12, borderRadius: 12, background: 'rgba(19, 6, 24, 0.5)', border: '1px solid rgba(212, 164, 150, 0.2)', display: 'flex', gap: 10, alignItems: 'center' }}>
                    {activeMonthMeta.birthStoneImage && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={activeMonthMeta.birthStoneImage} alt={activeMonthMeta.birthStone} style={{ width: 50, height: 50, objectFit: 'contain', flexShrink: 0 }} />
                    )}
                    <div>
                      <div style={{ fontSize: 11, color: '#d4a496', textTransform: 'uppercase' }}>Birthstone</div>
                      <strong style={{ fontSize: 15 }}>{activeMonthMeta.birthStone}</strong>
                      <div style={{ fontSize: 12, color: '#cbbdd0' }}>{activeMonthMeta.birthStoneMeaning}</div>
                    </div>
                  </div>
                  <div style={{ padding: 12, borderRadius: 12, background: 'rgba(19, 6, 24, 0.5)', border: '1px solid rgba(212, 164, 150, 0.2)' }}>
                    <div style={{ fontSize: 11, color: '#d4a496', textTransform: 'uppercase' }}>Zodiac &amp; Theme</div>
                    <div style={{ fontSize: 12, color: '#cbbdd0' }}>{activeMonthMeta.zodiacNotes}</div>
                  </div>
                </div>
              </div>

              {/* Astronomy & Sabbats for the Month */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 14 }}>
                <div style={cardStyle}>
                  <h3 style={{ margin: '0 0 10px', fontSize: 19, color: '#d4a496' }}>2027 Moon Phases &amp; Eclipses</h3>
                  <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 }}>
                    {getMoonsForMonth(selectedMonth).map(m => (
                      <li key={m.date} style={{ fontSize: 13, borderBottom: '1px solid rgba(212, 164, 150, 0.14)', paddingBottom: 6 }}>
                        <strong style={{ color: '#fcf4f3' }}>
                          {m.date.slice(5)}: {m.name}
                          {m.isSupermoon && (
                            <span style={{ marginLeft: 8, fontSize: 10, letterSpacing: '0.06em', textTransform: 'uppercase', padding: '2px 7px', borderRadius: 999, background: 'rgba(143, 91, 82, 0.45)', border: '1px solid rgba(212, 164, 150, 0.45)', color: '#fcf4f3' }}>
                              Supermoon
                            </span>
                          )}
                        </strong>
                        <div style={{ color: '#d4a496' }}>{m.timeLabel}{m.zodiac ? ' • ' + m.zodiac : ''}</div>
                        {m.note && <div style={{ color: '#cbbdd0', fontSize: 12 }}>{m.note}</div>}
                      </li>
                    ))}
                  </ul>
                </div>

                <div style={cardStyle}>
                  <h3 style={{ margin: '0 0 10px', fontSize: 19, color: '#d4a496' }}>Sabbats, Retrogrades &amp; Sky Notes</h3>
                  {getSabbatsForMonth(selectedMonth).map(s => (
                    <div key={s.name} style={{ marginBottom: 10, padding: 10, borderRadius: 10, background: 'rgba(143, 91, 82, 0.25)', border: '1px solid rgba(212, 164, 150, 0.35)' }}>
                      <strong style={{ color: '#fcf4f3' }}>{s.date.slice(5)} — {s.name}</strong>
                      {s.altName && <div style={{ fontSize: 12, color: '#d4a496' }}>{s.altName}</div>}
                      <div style={{ fontSize: 12, color: '#cbbdd0', marginTop: 2 }}>{s.ritualPrompt}</div>
                    </div>
                  ))}
                  <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 7 }}>
                    {getAstroNotesForMonth(selectedMonth).map(n => (
                      <li key={n.date + n.title} style={{ fontSize: 13, color: '#cbbdd0' }}>
                        <strong style={{ color: '#fcf4f3' }}>{n.title}</strong>{' '}
                        <span style={{ color: '#d4a496' }}>({n.date.slice(5)}{n.endDate ? ' → ' + n.endDate.slice(5) : ''})</span>
                        <div style={{ fontSize: 12 }}>{n.note}</div>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Editable Monthly Spread */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 14 }}>
                <div style={cardStyle}>
                  <ChecklistEditor
                    label="Appointments"
                    placeholder="Add appointment..."
                    showDateInput
                    items={activeMonthRecord.appointments}
                    onChange={appointments => updateMonthLocal({ appointments })}
                  />
                </div>
                <div style={cardStyle}>
                  <ChecklistEditor
                    label="Monthly Goals"
                    placeholder="Add a goal for this month..."
                    items={activeMonthRecord.goals}
                    onChange={goals => updateMonthLocal({ goals })}
                  />
                </div>
                <div style={cardStyle}>
                  <ChecklistEditor
                    label="Important Dates"
                    placeholder="Birthday, ceremony, gathering..."
                    showDateInput
                    items={activeMonthRecord.importantDates}
                    onChange={importantDates => updateMonthLocal({ importantDates })}
                  />
                </div>
              </div>

              <div style={{ ...cardStyle, display: 'grid', gap: 10 }}>
                <label style={labelStyle}>Monthly Notes</label>
                <textarea
                  rows={4}
                  value={activeMonthRecord.notes}
                  onChange={e => updateMonthLocal({ notes: e.target.value })}
                  placeholder={'Notes, intentions, or reflections for ' + activeMonthMeta.name + ' 2027...'}
                  style={fieldStyle}
                />
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
                  <button
                    type="button"
                    disabled={monthSaving}
                    onClick={() => void saveMonth()}
                    style={{
                      background: '#8f5b52',
                      color: '#fcf4f3',
                      border: '1px solid rgba(212, 164, 150, 0.6)',
                      borderRadius: 12,
                      padding: '9px 20px',
                      fontFamily: 'inherit',
                      fontSize: 14,
                      cursor: 'pointer',
                    }}
                  >
                    {monthSaving ? 'Saving...' : 'Save ' + activeMonthMeta.name}
                  </button>
                  {monthStatus && <span style={{ fontSize: 13, color: '#d4a496' }}>{monthStatus}</span>}
                  {monthError && <span style={{ fontSize: 13, color: '#f0a3a3' }}>{monthError}</span>}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* LETTER TO SELF */}
      {tab === 'letter' && <LetterToSelfView letter={letter} onSaved={setLetter} />}

      {/* REFERENCE PAGES */}
      {tab === 'reference' && <ReferenceView />}

      {yaagOpen && PLANNER_2027_DATA.assets.yaagImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="2027 Year-at-a-Glance full size"
          onClick={() => setYaagOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 80,
            background: 'rgba(18, 6, 24, 0.88)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 18,
          }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{
              maxWidth: 960,
              maxHeight: '92vh',
              overflow: 'auto',
              background: '#fcf4f3',
              borderRadius: 16,
              padding: 16,
              border: '2px solid #d4a496',
              boxShadow: '0 24px 70px rgba(0, 0, 0, 0.6)',
              display: 'grid',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <strong style={{ color: '#2a1531', fontSize: 16 }}>2027 Year-at-a-Glance Calendar</strong>
              <div style={{ display: 'flex', gap: 8 }}>
                {PLANNER_2027_DATA.assets.yaagDownload && (
                  <a
                    href={PLANNER_2027_DATA.assets.yaagDownload}
                    download="purple-door-2027-year-at-a-glance.png"
                    style={{
                      padding: '6px 12px',
                      borderRadius: 8,
                      background: '#8f5b52',
                      color: '#fcf4f3',
                      fontSize: 13,
                      textDecoration: 'none',
                    }}
                  >
                    Download PNG
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setYaagOpen(false)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 8,
                    border: '1px solid #8f5b52',
                    background: '#2a1531',
                    color: '#fcf4f3',
                    fontSize: 13,
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                  }}
                >
                  Close
                </button>
              </div>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={PLANNER_2027_DATA.assets.yaagDownload ?? PLANNER_2027_DATA.assets.yaagImage}
              alt="2027 Year-at-a-Glance calendar printable view"
              style={{ width: '100%', height: 'auto', display: 'block', borderRadius: 6 }}
            />
          </div>
        </div>
      )}
    </main>
  )
}

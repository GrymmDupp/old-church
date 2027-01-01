'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AUDIO_KIND_LABELS,
  NARRATOR_ROLE_LABELS,
  SABBAT_LABELS,
  formatDuration,
  type AudioPracticeItem,
  type AudioPracticeKind,
} from '@/lib/community/audio-practices'

function dispatchVoiceAudioEvent(playing: boolean, track: AudioPracticeItem | null) {
  if (typeof window === 'undefined') return
  window.dispatchEvent(
    new CustomEvent('pd:voice-audio', {
      detail: {
        playing,
        voicePrimary: track?.voicePrimary ?? true,
        practiceId: track?.id ?? null,
      },
    })
  )
}

export default function AudioPracticesClient({ initialItems }: { initialItems: AudioPracticeItem[] }) {
  const [kindFilter, setKindFilter] = useState<string>('')
  const [lengthFilter, setLengthFilter] = useState<string>('')
  const [guildFilter, setGuildFilter] = useState<string>('')
  const [activeId, setActiveId] = useState<string | null>(initialItems[0]?.id ?? null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [playbackRate, setPlaybackRate] = useState(1)
  const [showTranscript, setShowTranscript] = useState(true)
  const [audioError, setAudioError] = useState('')
  const [progressMap, setProgressMap] = useState<Record<string, { pos: number; completed: boolean }>>(() => {
    const m: Record<string, { pos: number; completed: boolean }> = {}
    for (const item of initialItems) {
      m[item.id] = { pos: item.progressSec ?? 0, completed: !!item.completed }
    }
    return m
  })

  const audioRef = useRef<HTMLAudioElement | null>(null)
  const lastSavedRef = useRef<number>(0)

  const filtered = useMemo(() => {
    return initialItems.filter(item => {
      if (kindFilter && item.kind !== kindFilter) return false
      if (guildFilter && item.guildId !== guildFilter) return false
      if (lengthFilter) {
        const mins = (item.durationSec ?? 0) / 60
        if (lengthFilter === 'short' && mins >= 10) return false
        if (lengthFilter === 'medium' && (mins < 10 || mins > 20)) return false
        if (lengthFilter === 'long' && mins <= 20) return false
      }
      return true
    })
  }, [initialItems, kindFilter, lengthFilter, guildFilter])

  const activeTrack = useMemo(
    () => initialItems.find(i => i.id === activeId) ?? null,
    [initialItems, activeId]
  )

  useEffect(() => {
    return () => {
      dispatchVoiceAudioEvent(false, null)
    }
  }, [])

  useEffect(() => {
    const el = audioRef.current
    if (!el || !activeTrack) return
    setAudioError('')
    setIsPlaying(false)
    const savedPos = progressMap[activeTrack.id]?.pos ?? 0
    setCurrentTime(savedPos)
    setDuration(activeTrack.durationSec ?? 0)
    el.playbackRate = playbackRate
  }, [activeTrack?.id])

  async function persistProgress(trackId: string, pos: number, completed: boolean) {
    setProgressMap(prev => ({ ...prev, [trackId]: { pos: Math.floor(pos), completed } }))
    await fetch('/api/community/audio/' + encodeURIComponent(trackId) + '/progress', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ positionSec: Math.floor(pos), completed }),
    }).catch(() => {})
  }

  function togglePlay() {
    const el = audioRef.current
    if (!el || !activeTrack) return
    setAudioError('')
    if (el.paused) {
      el.play().catch(() => {
        setAudioError(
          activeTrack.id.startsWith('demo-')
            ? 'This recording isn’t ready to play yet. Please check back later or choose another practice.'
            : 'We couldn’t start audio playback in this browser. Please try again.'
        )
      })
    } else {
      el.pause()
    }
  }

  function seekBy(delta: number) {
    const el = audioRef.current
    if (!el) return
    const next = Math.max(0, Math.min((el.duration || duration || 0), el.currentTime + delta))
    el.currentTime = next
    setCurrentTime(next)
  }

  function changeSpeed(rate: number) {
    setPlaybackRate(rate)
    if (audioRef.current) audioRef.current.playbackRate = rate
  }

  const guilds = useMemo(() => {
    const set = new Set<string>()
    for (const i of initialItems) if (i.guildId) set.add(i.guildId)
    return Array.from(set).sort()
  }, [initialItems])

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      {/* Filters */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, padding: 12, borderRadius: 10, border: '1px solid var(--line)', background: 'var(--surface)' }}>
        <label style={{ fontSize: 13 }}>
          Practice type{' '}
          <select
            value={kindFilter}
            onChange={e => setKindFilter(e.target.value)}
            style={{ marginLeft: 4, padding: '5px 8px', borderRadius: 6, border: '1px solid var(--line)', background: 'var(--raised)', color: 'var(--fg)' }}
          >
            <option value="">All types</option>
            {(Object.keys(AUDIO_KIND_LABELS) as AudioPracticeKind[]).map(k => (
              <option key={k} value={k}>{AUDIO_KIND_LABELS[k]}</option>
            ))}
          </select>
        </label>

        <label style={{ fontSize: 13 }}>
          Length{' '}
          <select
            value={lengthFilter}
            onChange={e => setLengthFilter(e.target.value)}
            style={{ marginLeft: 4, padding: '5px 8px', borderRadius: 6, border: '1px solid var(--line)', background: 'var(--raised)', color: 'var(--fg)' }}
          >
            <option value="">Any length</option>
            <option value="short">Under 10 min</option>
            <option value="medium">10–20 min</option>
            <option value="long">20+ min</option>
          </select>
        </label>

        {guilds.length > 0 && (
          <label style={{ fontSize: 13 }}>
            Guild{' '}
            <select
              value={guildFilter}
              onChange={e => setGuildFilter(e.target.value)}
              style={{ marginLeft: 4, padding: '5px 8px', borderRadius: 6, border: '1px solid var(--line)', background: 'var(--raised)', color: 'var(--fg)' }}
            >
              <option value="">All guilds</option>
              {guilds.map(g => (
                <option key={g} value={g}>{g.replace('guild--', '')}</option>
              ))}
            </select>
          </label>
        )}
      </div>

      {/* Built-in Accessible Audio Player */}
      {activeTrack && (
        <section
          aria-label="Audio Practice Player"
          style={{
            padding: 18,
            borderRadius: 12,
            border: '1px solid var(--accent)',
            background: 'var(--raised)',
            display: 'grid',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
            <div>
              <span style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--accent)', fontWeight: 600 }}>
                {AUDIO_KIND_LABELS[activeTrack.kind]} · Human-Recorded Voice
              </span>
              <h2 style={{ margin: '4px 0', fontSize: 21 }}>{activeTrack.title}</h2>
              <div style={{ fontSize: 13, color: 'var(--muted)' }}>
                Narrated by <strong>{activeTrack.narratorName}</strong>
                {activeTrack.narratorRole && <> ({NARRATOR_ROLE_LABELS[activeTrack.narratorRole]})</>}
                {activeTrack.sabbat && <> · {SABBAT_LABELS[activeTrack.sabbat]}</>}
                {activeTrack.musicCredit && <> · Music: {activeTrack.musicCredit}</>}
              </div>
            </div>
            <a
              href={'/community/book-of-shadows?prompt=' + encodeURIComponent('Reflection on “' + activeTrack.title + '” (' + activeTrack.narratorName + '):')}
              style={{ fontSize: 13, color: 'var(--accent)', textDecoration: 'underline' }}
            >
              Save reflection to Book of Shadows →
            </a>
          </div>

          {activeTrack.culturalCareNotice && (
            <div style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid var(--warn)', fontSize: 13 }}>
              <strong>Cultural care notice:</strong> {activeTrack.culturalCareNotice}
            </div>
          )}

          {activeTrack.description && <p style={{ margin: 0, fontSize: 14 }}>{activeTrack.description}</p>}

          <audio
            ref={audioRef}
            preload="metadata"
            data-audio-kind={activeTrack.voicePrimary ? 'voice' : 'music'}
            src={'/api/community/audio/' + encodeURIComponent(activeTrack.id) + '/file'}
            onLoadedMetadata={e => {
              const el = e.currentTarget
              if (Number.isFinite(el.duration) && el.duration > 0) setDuration(el.duration)
              const saved = progressMap[activeTrack.id]?.pos ?? 0
              if (saved > 5 && saved < (el.duration || 0) - 5) {
                el.currentTime = saved
                setCurrentTime(saved)
              }
            }}
            onPlay={() => {
              setIsPlaying(true)
              dispatchVoiceAudioEvent(true, activeTrack)
            }}
            onPause={e => {
              setIsPlaying(false)
              dispatchVoiceAudioEvent(false, activeTrack)
              persistProgress(activeTrack.id, e.currentTarget.currentTime, false)
            }}
            onEnded={e => {
              setIsPlaying(false)
              dispatchVoiceAudioEvent(false, activeTrack)
              persistProgress(activeTrack.id, e.currentTarget.duration || duration, true)
            }}
            onTimeUpdate={e => {
              const t = e.currentTarget.currentTime
              setCurrentTime(t)
              const now = Date.now()
              if (now - lastSavedRef.current > 10000) {
                lastSavedRef.current = now
                persistProgress(activeTrack.id, t, false)
              }
            }}
            onError={() => {
              setIsPlaying(false)
              dispatchVoiceAudioEvent(false, activeTrack)
            }}
          />

          {/* Accessible keyboard-operable transport controls */}
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
            <button
              type="button"
              onClick={togglePlay}
              style={{
                padding: '8px 16px',
                borderRadius: 999,
                border: 'none',
                background: 'var(--btn-bg)',
                color: 'var(--btn-fg)',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {isPlaying ? '⏸ Pause' : '▶ Play'}
            </button>
            <button
              type="button"
              onClick={() => seekBy(-15)}
              aria-label="Rewind 15 seconds"
              style={{ padding: '6px 10px', borderRadius: 6, border: '1px solid var(--line)', background: 'var(--surface)', color: 'var(--fg)', cursor: 'pointer', fontSize: 13 }}
            >
              -15s
            </button>
            <button
              type="button"
              onClick={() => seekBy(15)}
              aria-label="Forward 15 seconds"
              style={{ padding: '6px 10px', borderRadius: 6, border: '1px solid var(--line)', background: 'var(--surface)', color: 'var(--fg)', cursor: 'pointer', fontSize: 13 }}
            >
              +15s
            </button>

            <input
              type="range"
              aria-label="Seek audio position"
              min={0}
              max={Math.max(1, Math.floor(duration || activeTrack.durationSec || 1))}
              value={Math.floor(currentTime)}
              onChange={e => {
                const v = Number(e.target.value)
                setCurrentTime(v)
                if (audioRef.current) audioRef.current.currentTime = v
              }}
              style={{ flex: 1, minWidth: 140 }}
            />

            <span style={{ fontSize: 12, color: 'var(--muted)', fontVariantNumeric: 'tabular-nums' }}>
              {formatDuration(currentTime)} / {formatDuration(duration || activeTrack.durationSec)}
            </span>

            <label style={{ fontSize: 12, color: 'var(--muted)' }}>
              Speed{' '}
              <select
                aria-label="Playback speed"
                value={playbackRate}
                onChange={e => changeSpeed(Number(e.target.value))}
                style={{ padding: '3px 6px', borderRadius: 6, border: '1px solid var(--line)', background: 'var(--surface)', color: 'var(--fg)', fontSize: 12 }}
              >
                <option value={0.75}>0.75×</option>
                <option value={1}>1×</option>
                <option value={1.1}>1.1×</option>
                <option value={1.25}>1.25×</option>
              </select>
            </label>
          </div>

          {audioError && <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)' }}>{audioError}</p>}

          {activeTrack.transcript && (
            <div>
              <button
                type="button"
                onClick={() => setShowTranscript(s => !s)}
                style={{ background: 'none', border: 'none', color: 'var(--accent)', cursor: 'pointer', fontSize: 13, padding: 0, textDecoration: 'underline' }}
              >
                {showTranscript ? 'Hide transcript & notes' : 'Show transcript & notes'}
              </button>
              {showTranscript && (
                <div style={{ marginTop: 8, padding: 12, borderRadius: 8, border: '1px solid var(--line)', background: 'var(--surface)', fontSize: 14, whiteSpace: 'pre-wrap', lineHeight: 1.65 }}>
                  {activeTrack.transcript}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Library Grid */}
      {filtered.length === 0 ? (
        <div style={{ padding: 20, borderRadius: 10, border: '1px solid var(--line)', background: 'var(--surface)' }}>
          <p style={{ margin: 0, color: 'var(--muted)' }}>
            We don’t have any recordings for this choice yet. Gussy, Grymm, and our guild members keep adding new ones, so please check back soon.
          </p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 14 }}>
          {filtered.map(item => {
            const active = item.id === activeId
            const prog = progressMap[item.id]
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveId(item.id)}
                style={{
                  textAlign: 'left',
                  padding: 15,
                  borderRadius: 10,
                  border: '1px solid ' + (active ? 'var(--accent)' : 'var(--line)'),
                  background: active ? 'var(--raised)' : 'var(--surface)',
                  color: 'var(--fg)',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 11, color: 'var(--muted)', textTransform: 'uppercase' }}>
                  <span>{AUDIO_KIND_LABELS[item.kind]}</span>
                  <span>{formatDuration(item.durationSec)}</span>
                </div>
                <strong style={{ fontSize: 16, color: active ? 'var(--accent)' : 'var(--fg)' }}>{item.title}</strong>
                <div style={{ fontSize: 13, color: 'var(--muted)' }}>
                  Human voice: {item.narratorName}
                  {item.guildId && <> · {item.guildId.replace('guild--', '')}</>}
                </div>
                {item.description && (
                  <p style={{ margin: '2px 0 0', fontSize: 13, color: 'var(--muted)' }}>
                    {item.description.slice(0, 120)}{item.description.length > 120 ? '…' : ''}
                  </p>
                )}
                <div style={{ marginTop: 'auto', paddingTop: 6, fontSize: 12, color: 'var(--accent)' }}>
                  {prog?.completed
                    ? '✓ Completed · Replay'
                    : prog && prog.pos > 10
                      ? `Resume at ${formatDuration(prog.pos)}`
                      : active
                        ? 'This recording is ready to play in the audio player.'
                        : 'Listen →'}
                </div>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

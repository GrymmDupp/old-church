'use client'
import SanctuaryWorld from './SanctuaryWorld'
import type { LivingSkyData } from '@/lib/community/living-sky'
import BosEntryBody from '@/components/community/BosEntryBody'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useAtmosphere } from '@/components/community/atmosphere/AtmosphereProvider'
import './room.css'
import artManifest from '@/public/community/sanctuary/art-manifest.json'
import {
  FAMILIAR_OPTIONS,
  getArchetype,
  resolveAltarAccent,
  type SanctuarySettings,
  type ViewpointId,
} from '@/lib/community/sanctuary/archetypes'
import {
  SEASON_LABEL,
  SPINE_SLOTS,
  STATION_ORDER,
  STATION_PILL,
  STATION_TITLE,
  STATION_WHISPER,
  hotspotsForStyle,
  shortSpineTitle,
  stepStation,
  windowSeason,
  type Hemisphere,
  type RoomStation,
  type ShelfItem,
} from '@/lib/community/sanctuary/room'
import { AUDIO_KIND_LABELS, type AudioPracticeItem } from '@/lib/community/audio-practices'
import type { SkySnapshot } from '@/lib/community/sky'

type ArtKey = keyof typeof artManifest.images

function art(key: ArtKey): { url: string; alt: string } {
  const img = artManifest.images[key]
  return { url: img.src + '?v=' + img.v, alt: img.alt }
}

const OVERVIEW_ART: Record<string, ArtKey> = {
  purple_door_house: 'old-church-overview',
  nature_witch: 'green-witch-overview',
  kitchen_witch: 'hearth-witch-overview',
}

export interface SanctuaryStageProps {
  settings: SanctuarySettings
  bosTheme: string
  sky: SkySnapshot
  viewpoint: ViewpointId
  reduceMotion: boolean
  sitMode?: boolean
  onWalkTo: (vp: ViewpointId) => void
  onToggleCandle: () => void
  hemisphere?: Hemisphere
  shelfItems?: ShelfItem[]
  bosTitlesHidden?: boolean
  practices?: AudioPracticeItem[]
  soundActive?: boolean
  onSit?: () => void
  onOpenSoundscape?: () => void
  onStartSoundscape?: () => void
  storageLabel?: string
  bosTitle?: string
  world?: LivingSkyData | null
}

function MoonDisc({ sky, south }: { sky: SkySnapshot; south: boolean }) {
  const illum = Math.max(0, Math.min(100, sky.moon.illuminationPct)) / 100
  // Terminator ellipse: rx goes from r (quarter) to 0 (half) ... standard two-arc construction.
  const r = 26
  const k = Math.cos(illum * Math.PI) // 1 at new, 0 at half, -1 at full
  const rx = Math.abs(k) * r
  // Northern hemisphere: waxing moon lit on the right. Southern hemisphere is mirrored.
  const litRight = south ? !sky.moon.waxing : sky.moon.waxing
  const sweepOuter = litRight ? 1 : 0
  const sweepInner = k > 0 ? 1 - sweepOuter : sweepOuter
  const d = `M 0 ${-r} A ${r} ${r} 0 0 ${sweepOuter} 0 ${r} A ${rx} ${r} 0 0 ${sweepInner} 0 ${-r} Z`
  return (
    <svg viewBox="-32 -32 64 64" width="100%" height="100%" role="img" aria-label={`${sky.moon.phase}, ${sky.moon.illuminationPct}% lit`}>
      <defs>
        <radialGradient id="pd-moon-glow" cx="50%" cy="50%" r="50%">
          <stop offset="55%" stopColor="#f6ecc8" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#f6ecc8" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="0" cy="0" r="32" fill="url(#pd-moon-glow)" />
      <circle cx="0" cy="0" r={r} fill="#1a2340" fillOpacity="0.55" stroke="#cfd6ea" strokeOpacity="0.25" />
      {illum > 0.02 && <path d={d} fill="#f4e9c6" />}
    </svg>
  )
}

function dispatchVoice(playing: boolean, practiceId: string | null) {
  window.dispatchEvent(new CustomEvent('pd:voice-audio', { detail: { playing, voicePrimary: true, practiceId } }))
}

export default function SanctuaryStage(props: SanctuaryStageProps) {
  const {
    settings,
    bosTheme,
    sky,
    viewpoint,
    reduceMotion,
    sitMode = false,
    onWalkTo,
    onToggleCandle,
    hemisphere = 'north',
    shelfItems = [],
    bosTitlesHidden = false,
    practices = [],
    soundActive = false,
    onSit,
    onOpenSoundscape,
    onStartSoundscape,
    storageLabel = 'Projects',
    bosTitle = 'Book of Shadows',
  } = props

  const arch = getArchetype(settings.archetypeId)
  const accent = resolveAltarAccent(settings.altarAccent, settings.archetypeId, bosTheme)
  const familiar = FAMILIAR_OPTIONS.find(f => f.id === settings.familiarId)
  const station = viewpoint as RoomStation
  const season = windowSeason({
    localDate: sky.localDate,
    hemisphere,
    seasonalMode: settings.seasonalMode,
    seasonalPin: settings.seasonalPin,
  })

  const plateKey: ArtKey = sitMode
    ? OVERVIEW_ART[arch.id] ?? 'old-church-overview'
    : station === 'overview'
      ? OVERVIEW_ART[arch.id] ?? 'old-church-overview'
      : station === 'shelf'
        ? 'station-bookshelves'
        : station === 'window'
          ? ((`window-${season}`) as ArtKey)
          : station === 'hearth'
            ? 'station-hearth'
            : station === 'listening'
              ? 'station-listening'
              : 'station-altar'

  const plate = art(plateKey)
  const [reader, setReader] = useState<ShelfItem | null>(null)
  useEffect(() => {
    setReader(null)
  }, [station])

  // Swipe left/right to walk
  const touchX = useRef<number | null>(null)

  const hotspots = hotspotsForStyle(arch.id)

  const visibleShelf = useMemo(() => {
    const bos = bosTitlesHidden ? [] : shelfItems.filter(i => i.kind === 'bos')
    const comp = shelfItems.filter(i => i.kind === 'compendium')
    // Interleave pinned Book of Shadows first, then pinned Compendium.
    return [...bos.filter(b => b.pinned), ...comp, ...bos.filter(b => !b.pinned)]
  }, [shelfItems, bosTitlesHidden])

  // Listening corner playback
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const pillsRef = useRef<HTMLElement | null>(null)
  useEffect(() => {
    const nav = pillsRef.current
    const active = nav?.querySelector<HTMLElement>('[aria-current="location"]')
    if (!nav || !active) return
    const left = active.offsetLeft - (nav.clientWidth - active.clientWidth) / 2
    nav.scrollTo({ left: Math.max(0, left), behavior: reduceMotion ? 'auto' : 'smooth' })
  }, [station, reduceMotion])
  const [playingId, setPlayingId] = useState<string | null>(null)
  const [listenNote, setListenNote] = useState('')
  const [listOpen, setListOpen] = useState(false)
  const silent = settings.atmosphereMode === 'silent'

  useEffect(() => {
    if (station !== 'listening' && audioRef.current && !audioRef.current.paused) {
      audioRef.current.pause()
    }
  }, [station])

  useEffect(() => {
    return () => {
      if (audioRef.current && !audioRef.current.paused) audioRef.current.pause()
      dispatchVoice(false, null)
    }
  }, [])

  const playPractice = (p: AudioPracticeItem) => {
    if (silent) {
      setListenNote('Atmosphere is set to Silent, so nothing plays. Choose ASMR Light or Full Sanctuary to listen.')
      return
    }
    const el = audioRef.current
    if (!el) return
    if (playingId === p.id && !el.paused) {
      el.pause()
      return
    }
    if (playingId !== p.id) {
      el.src = '/api/community/audio/' + encodeURIComponent(p.id) + '/file'
      setPlayingId(p.id)
    }
    setListenNote('')
    el.play().catch(() => setListenNote('This recording could not be played right now.'))
  }

  const skyCaption = `${sky.moon.phase} · ${sky.moon.illuminationPct}% lit · ${SEASON_LABEL[season]}${hemisphere === 'south' ? ' (Southern Hemisphere)' : ''}`

  const title = sitMode ? '' : station === 'overview' ? settings.sanctuaryName || STATION_TITLE.overview : STATION_TITLE[station]
  const atmosphere = useAtmosphere()

  return (
    <div className="pd-room-wrap">
      {atmosphere.settings.atmosphereMode === 'silent' && (
        <p className="pd-sound-note">
          The Sanctuary is silent right now.{" "}
          <button type="button" onClick={() => void atmosphere.setAtmosphereMode('full_sanctuary')}>
            Turn on the sanctuary soundscape
          </button>
        </p>
      )}
      <div
        className={'pd-room' + (sitMode ? ' pd-room-sit' : '')}
        data-reduce-motion={reduceMotion ? 'true' : 'false'}
        data-station={sitMode ? 'sit' : station}
        data-style={arch.id}
        onTouchStart={e => {
          touchX.current = e.touches[0]?.clientX ?? null
        }}
        onTouchEnd={e => {
          if (sitMode || touchX.current === null) return
          const dx = (e.changedTouches[0]?.clientX ?? touchX.current) - touchX.current
          touchX.current = null
          if (Math.abs(dx) > 60) onWalkTo(stepStation(station, dx < 0 ? 1 : -1))
        }}
      >
        {/* Plates: cross-fade. Only the active plate is announced. */}
        {(Object.keys(artManifest.images) as ArtKey[]).map(k => {
          const a = art(k)
          const active = k === plateKey
          return (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={k}
              src={a.url}
              alt={active ? a.alt : ''}
              aria-hidden={active ? undefined : true}
              className={'pd-room-plate' + (active ? ' is-active' : '')}
              draggable={false}
              decoding="async"
            />
          )
        })}

        {/* Room-style accent wash */}
        <div className="pd-room-accent" aria-hidden="true" style={{ background: accent.cloth }} />
        <div className="pd-room-vignette" aria-hidden="true" />

        {!sitMode && familiar && familiar.id !== 'none' && station === 'overview' && (
          <div
            aria-hidden="true"
            title={familiar.id === 'spider_corner' ? undefined : `${familiar.label} — ${familiar.hint}`}
            style={{ position: 'absolute', right: '8%', top: '6%', fontSize: 22, opacity: 0.85, pointerEvents: 'none', zIndex: 3 }}
          >
            {familiar.glyph}
          </div>
        )}

        {/* Overview hotspots */}
        {!sitMode && station === 'overview' &&
          hotspots.map(h => (
            <button
              key={h.to}
              type="button"
              className={'pd-hotspot' + (h.standIn ? ' stand-in' : '')}
              style={{ left: `${h.x}%`, top: `${h.y}%` }}
              onClick={() => onWalkTo(h.to)}
              aria-label={h.label}
            >
              ✦ {STATION_PILL[h.to]}
            </button>
          ))}

        {/* Bookshelves: titles on the blank spines */}
        {!sitMode && station === 'shelf' && (
          <>
            {visibleShelf.slice(0, SPINE_SLOTS.length).map((item, i) => {
              const slot = SPINE_SLOTS[i]
              return (
                <button
                  key={item.kind + item.id}
                  type="button"
                  className={'pd-spine' + (item.kind === 'compendium' ? ' compendium' : '')}
                  style={{ left: `${slot.x}%`, top: `${slot.y}%`, width: `${Math.max(slot.w, 11)}%`, height: `${slot.h}%` }}
                  onClick={() => setReader(item)}
                  aria-label={`Read ${item.title} (${item.kind === 'bos' ? bosTitle : 'Compendium'})`}
                >
                  <span aria-hidden="true">{shortSpineTitle(item.title)}</span>
                </button>
              )
            })}
            {(visibleShelf.length === 0 || bosTitlesHidden) && (
              <div className="pd-room-panel" style={{ bottom: 128 }}>
                {bosTitlesHidden ? (
                  <p style={{ margin: 0, fontSize: 13 }}>
                    Your {bosTitle} is locked. Unlock it to see your entries on these shelves.
                    {visibleShelf.length > 0 ? ' Your pinned Compendium entries are still here.' : ''}
                  </p>
                ) : (
                  <p style={{ margin: 0, fontSize: 13 }}>
                    These shelves are waiting for your words. Write in your{' '}
                    <a href="/community/book-of-shadows" style={{ color: '#d4a496' }}>{bosTitle}</a>, or save an entry in{' '}
                    <a href="/community/codex" style={{ color: '#d4a496' }}>The Purple Door Compendium</a>, and it will appear here.
                  </p>
                )}
              </div>
            )}
            {reader && (
              <div className="pd-reader" role="dialog" aria-label={reader.title}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
                  <h3 style={{ margin: 0, fontFamily: 'var(--font-serif, Georgia, serif)', fontSize: 19 }}>{reader.title}</h3>
                  <button type="button" className="pd-room-chip" onClick={() => setReader(null)} aria-label="Close and return to the shelves">
                    Close
                  </button>
                </div>
                <p style={{ fontSize: 12, color: '#cbbdd0', margin: '4px 0 10px' }}>
                  {reader.kind === 'bos' ? bosTitle : 'Pinned from The Purple Door Compendium'}
                </p>
                {reader.kind === 'bos' ? (
                  <div style={{ fontSize: 14, lineHeight: 1.55 }}>
                    {reader.body ? <BosEntryBody body={reader.body} markdown={false} /> : 'There’s nothing written on this page yet.'}
                  </div>
                ) : (
                  <a className="pd-room-chip" href={reader.href}>Open in the Compendium →</a>
                )}
                {reader.kind === 'bos' && (
                  <p style={{ marginTop: 12 }}>
                    <a className="pd-room-chip" href="/community/book-of-shadows">Open {bosTitle} →</a>
                  </p>
                )}
              </div>
            )}
          </>
        )}

        {/* Window: live moon in the open sky, upper centre */}
        {!sitMode && station === 'window' && (
          <>
            <a
              href={sky.moon.codexHref}
              aria-label={`${sky.moon.phase}, ${sky.moon.illuminationPct}% lit. Open the Moon Compendium.`}
              style={{ position: 'absolute', left: '50%', top: '21%', width: '17%', aspectRatio: '1', transform: 'translate(-50%, -50%)', zIndex: 4, minWidth: 44, minHeight: 44 }}
            >
              <MoonDisc sky={sky} south={hemisphere === 'south'} />
            </a>
            <div
              style={{
                position: 'absolute', left: '50%', top: '33%', transform: 'translateX(-50%)', zIndex: 4,
                padding: '4px 10px', borderRadius: 999, background: 'rgba(12, 10, 14, 0.6)', color: '#fcf4f3',
                fontSize: 12, whiteSpace: 'nowrap', maxWidth: '92%', pointerEvents: 'none',
              }}
            >
              {sky.moon.glyph} {skyCaption}
            </div>
          </>
        )}

        {/* Altar (and the legacy Writing Desk, which shares the altar table) */}
        {!sitMode && (station === 'altar' || station === 'desk') && (
          <>
            <button
              type="button"
              onClick={onToggleCandle}
              aria-pressed={settings.candleLit}
              aria-label={settings.candleLit ? 'Snuff Sanctuary candle' : 'Light Sanctuary candle'}
              className="pd-room-chip"
              style={{ position: 'absolute', left: '50%', top: '8%', transform: 'translateX(-50%)', zIndex: 5 }}
            >
              🕯 {settings.candleLit ? 'Candle Lit · Tap to Snuff' : 'Light Candle'}
            </button>
            <div className="pd-room-panel" style={{ bottom: 128, display: 'grid', gap: 8 }}>
              {station === 'desk' && (
                <p style={{ margin: 0, fontSize: 12, color: '#cbbdd0' }}>Your Writing Desk rests on the altar table.</p>
              )}
              <a className="pd-room-chip" href="/community/sanctuary/working-table">✦ Working Table</a>
              <a className="pd-room-chip" href="/community/sanctuary/working-table">✧ Craft a Working</a>
              <a className="pd-room-chip" href="/community/sanctuary/projects">🗂 {storageLabel} — Projects</a>
              {station === 'desk' && (
                <>
                  <a className="pd-room-chip" href="/community/book-of-shadows">❖ {bosTitle}</a>
                  <a className="pd-room-chip" href="/community/divination">Tarot &amp; Rune Draw</a>
                </>
              )}
            </div>
          </>
        )}

        {/* Hearth */}
        {!sitMode && station === 'hearth' && (
          <>
            <div className="pd-fire" aria-hidden="true" />
            <div className="pd-room-panel" style={{ bottom: 128, display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
              <button type="button" className="pd-room-chip" onClick={onSit}>🕯 Sit a while</button>
              <button type="button" className="pd-room-chip" onClick={onOpenSoundscape}>🎛 Soundscape</button>
              {!soundActive && !silent && (
                <button type="button" className="pd-room-chip" onClick={onStartSoundscape}>Sound is off · Turn on gently</button>
              )}
            </div>
          </>
        )}

        {/* Listening corner */}
        {!sitMode && station === 'listening' && (
          <>
            <button
              type="button"
              className="pd-hotspot"
              style={{ left: '27%', top: '30%', width: 56, height: 56, borderRadius: '50%', padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              aria-label="Gramophone: play sanctuary music"
              onClick={() => {
                if (silent) {
                  setListenNote('Atmosphere is set to Silent, so nothing plays. Choose ASMR Light or Full Sanctuary to listen.')
                  return
                }
                onStartSoundscape?.()
                setListenNote(soundActive ? 'The gramophone is playing the room’s soundscape.' : 'The gramophone starts the sanctuary soundscape.')
              }}
            >
              <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d="M8 5.5v13l11-6.5z" fill="#fcf4f3" />
              </svg>
            </button>
            <button
              type="button"
              className="pd-hotspot"
              aria-label="Singing bowl: choose an Audio Practice or chant"
              aria-expanded={listOpen}
              onClick={() => setListOpen(v => !v)}
              style={{ left: '70%', top: '62%', width: 64, height: 64, borderRadius: '50%', padding: 0, background: 'rgba(16, 12, 10, 0.28)', boxShadow: '0 0 14px rgba(212, 164, 150, 0.35)' }}
            >
              <span aria-hidden="true" style={{ fontSize: 11, letterSpacing: '0.04em' }}>Listen</span>
            </button>
            {(listOpen || listenNote) && (
            <div className="pd-room-panel pd-listen-list" style={{ top: 64, bottom: 'auto', left: 58, right: 58, maxHeight: '34%' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                <strong style={{ fontSize: 13, fontFamily: 'var(--font-serif, Georgia, serif)' }}>Audio Practices &amp; chants</strong>
                <button type="button" className="pd-room-chip" style={{ minHeight: 44, padding: '4px 10px' }} onClick={() => setListOpen(false)} aria-label="Close the recordings list">Close</button>
              </div>
              {listenNote && <p role="status" style={{ margin: '0 0 6px', fontSize: 12 }}>{listenNote}</p>}
              {practices.length === 0 ? (
                <p style={{ margin: 0, fontSize: 12 }}>
                  There aren’t any recordings here yet. <a href="/community/audio" style={{ color: '#d4a496' }}>Open the Audio Practices Library →</a>
                </p>
              ) : (
                <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 6 }}>
                  {practices.slice(0, 8).map(p => (
                    <li key={p.id}>
                      <button
                        type="button"
                        className="pd-room-chip"
                        style={{ width: '100%', justifyContent: 'flex-start' }}
                        onClick={() => playPractice(p)}
                        aria-pressed={playingId === p.id}
                      >
                        {playingId === p.id ? '❚❚' : '▶'} {p.title} · {AUDIO_KIND_LABELS[p.kind]}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            )}
            <audio
              ref={audioRef}
              preload="none"
              onPlay={() => dispatchVoice(true, playingId)}
              onPause={() => dispatchVoice(false, playingId)}
              onEnded={() => dispatchVoice(false, playingId)}
            />
          </>
        )}

        {/* Edge arrows */}
        {!sitMode && (
          <>
            <button type="button" className="pd-room-arrow left" aria-label="Previous place in the room" onClick={() => onWalkTo(stepStation(station, -1))}>
              ‹
            </button>
            <button type="button" className="pd-room-arrow right" aria-label="Next place in the room" onClick={() => onWalkTo(stepStation(station, 1))}>
              ›
            </button>
          </>
        )}

        {/* Title, whisper, pill bar */}
        {!sitMode && (
          <div className="pd-room-bottom">
            <h2 className="pd-room-title">{title}</h2>
            <p className="pd-room-whisper">{STATION_WHISPER[station]}</p>
            <nav ref={pillsRef} className="pd-pills" aria-label="Places in the Sanctuary">
              {STATION_ORDER.map(s => (
                <button
                  key={s}
                  type="button"
                  className="pd-pill"
                  aria-current={station === s ? 'location' : undefined}
                  onClick={() => onWalkTo(s)}
                >
                  {STATION_PILL[s]}
                </button>
              ))}
              {station === 'desk' && (
                <button type="button" className="pd-pill" aria-current="location" onClick={() => onWalkTo('desk')}>
                  {STATION_PILL.desk}
                </button>
              )}
            </nav>
          </div>
        )}
        <span hidden>{plate.alt}</span>
        {props.world ? <SanctuaryWorld sky={props.world} /> : null}
      </div>
    </div>
  )
}

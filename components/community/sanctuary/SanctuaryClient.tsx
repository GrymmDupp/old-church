'use client'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import SanctuaryStage from './SanctuaryStage'
import type { LivingSkyData } from '@/lib/community/living-sky'
import { isRoomStation, stepStation, type Hemisphere, type ShelfItem } from '@/lib/community/sanctuary/room'
import { readDeviceLock, isSessionUnlocked } from '@/lib/community/lock-crypto'
import { bosTitlesVisible, type LockLike } from '@/lib/community/sanctuary/room'
import type { AudioPracticeItem } from '@/lib/community/audio-practices'
import { resolveCompendiumBookmark } from '@/lib/community/sanctuary/shelf-links'
import { useAtmosphere } from '@/components/community/atmosphere/AtmosphereProvider'
import {
  ACCENT_PALETTES,
  FAMILIAR_OPTIONS,
  LIGHTING_LABELS,
  SABBAT_CENTERPIECE,
  SANCTUARY_ARCHETYPES,
  SANCTUARY_NAME_PRESETS,
  SOUND_LAYERS,
  STORAGE_STYLE_OPTIONS,
  VIEWPOINT_META,
  WEATHER_OPTIONS,
  getArchetype,
  resolveCurrentSabbatKey,
  resolveEffectiveMix,
  resolveEffectiveWeather,
  type AltarAccent,
  type FamiliarId,
  type LightingStyle,
  type SabbatKey,
  type SanctuarySettings,
  type SeasonalMode,
  type SoundLayerKey,
  type StorageStyle,
  type ViewpointId,
  type WeatherOverride,
} from '@/lib/community/sanctuary/archetypes'
import { supportsHaptics } from '@/lib/community/atmosphere/haptics'
import type { GuildMembership } from '@/lib/data/community'
import type { CommunityBookmark } from '@/lib/data/pagan-features'
import type { SkySnapshot } from '@/lib/community/sky'

interface SanctuaryClientProps {
  world?: LivingSkyData | null
  initialSettings: SanctuarySettings
  bosTitle: string
  bosTheme: string
  experienceMode: string
  neutralInApp: boolean
  guilds: GuildMembership[]
  bookmarks: CommunityBookmark[]
  sky: SkySnapshot
  hemisphere?: Hemisphere
  shelfItems?: ShelfItem[]
  serverLock?: LockLike | null
  practices?: AudioPracticeItem[]
}

function classifyBookmark(targetId: string): { kind: string; icon: string; href: string; label: string } {
  // Same entry() lookup the spines use, so the panel shows the real title ("Rosemary", not "Plants Rosemary").
  const resolved = resolveCompendiumBookmark({ id: targetId, targetId })
  const cleanLabel = resolved.title

  if (targetId.startsWith('plant--') || targetId.startsWith('plants-')) {
    return { kind: 'Herb Jar', icon: '🌿', href: resolved.href, label: cleanLabel }
  }
  if (targetId.startsWith('crystal--') || targetId.startsWith('minerals-')) {
    return { kind: 'Crystal', icon: '💎', href: resolved.href, label: cleanLabel }
  }
  if (targetId.startsWith('deity--') || targetId.startsWith('deities-')) {
    return { kind: 'Devotional', icon: '✧', href: resolved.href, label: cleanLabel }
  }
  if (targetId.startsWith('moon--') || targetId.startsWith('sabbat--') || targetId.startsWith('zodiac--')) {
    return { kind: 'Sky Almanac', icon: '☽', href: '/community/sky', label: cleanLabel }
  }
  if (targetId.startsWith('tool--') || targetId.startsWith('tools-')) {
    return { kind: 'Tool', icon: '🕯', href: resolved.href, label: cleanLabel }
  }
  return { kind: 'Compendium', icon: '📖', href: resolved.href, label: cleanLabel }
}

const RANK_STYLE: Record<string, { label: string; border: string }> = {
  seeker: { label: 'Seeker', border: '#8c7a64' },
  apprentice: { label: 'Apprentice', border: '#c47d50' },
  journeyman: { label: 'Journeyman', border: '#b8c0cc' },
  master: { label: 'Master', border: '#d4a496' },
}

export default function SanctuaryClient({
  bosTitle,
  bosTheme,
  experienceMode,
  neutralInApp,
  world,
  guilds,
  bookmarks,
  sky,
  hemisphere = 'north',
  shelfItems = [],
  serverLock = null,
  practices = [],
}: SanctuaryClientProps) {
  const {
    settings,
    soundActive,
    isDucked,
    effectiveReduceMotion,
    osReduceMotion,
    updateSettings,
    setAtmosphereVolume,
    setReduceMotion,
    setHapticsEnabled,
    toggleSanctuarySound,
    setViewpoint: setEngineViewpoint,
    playMicro,
  } = useAtmosphere()

  const [viewpoint, setViewpointState] = useState<ViewpointId>(settings.lastViewpoint || 'overview')
  const [showMixer, setShowMixer] = useState(false)
  const [showCustomize, setShowCustomize] = useState(false)
  const [sitMode, setSitMode] = useState(false)
  const [sitMinutes, setSitMinutes] = useState<0 | 5 | 10 | 15 | 20>(settings.sitDefaultMinutes ?? 10)
  const [sitRemainingSec, setSitRemainingSec] = useState<number | null>(null)
  const [sitDone, setSitDone] = useState(false)
  const [breathPhase, setBreathPhase] = useState<'Inhale gently' | 'Hold softly' | 'Exhale slowly'>('Inhale gently')
  const [hasHaptics, setHasHaptics] = useState(false)
  const [nameDraft, setNameDraft] = useState(settings.sanctuaryName)
  const [liveStatus, setLiveStatus] = useState('')
  // Book of Shadows titles on the shelves stay hidden until the lock state is known on this device.
  const [bosTitlesShown, setBosTitlesShown] = useState(false)

  const [loadedBos, setLoadedBos] = useState<ShelfItem[] | null>(null)
  const bosFetchedRef = useRef(false)

  useEffect(() => {
    let cancelled = false
    const check = () => {
      const device = readDeviceLock()
      const serverOn = Boolean(serverLock?.lockEnabled)
      const mat = serverOn ? serverLock : device
      const after = (mat as { lockAfterMinutes?: number } | null)?.lockAfterMinutes ?? 5
      const visible = bosTitlesVisible({
        checked: true,
        serverLock,
        deviceLockEnabled: Boolean(device?.lockEnabled),
        sessionUnlocked: isSessionUnlocked(after),
      })
      setBosTitlesShown(visible)
      if (visible && !bosFetchedRef.current) {
        bosFetchedRef.current = true
        fetch('/api/community/bos/entries', { credentials: 'same-origin' })
          .then(r => (r.ok ? r.json() : null))
          .then(j => {
            if (cancelled || !j || !Array.isArray(j.entries)) return
            const items: ShelfItem[] = j.entries
              .slice()
              .sort((a: { pinned?: boolean }, b: { pinned?: boolean }) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)))
              .slice(0, 16)
              .map((e: { id: string; title: string | null; body: string; pinned?: boolean }) => ({
                id: e.id,
                kind: 'bos' as const,
                title: (e.title || '').trim() || 'Untitled entry',
                href: '/community/book-of-shadows',
                body: e.body,
                pinned: Boolean(e.pinned),
              }))
            setLoadedBos(items)
          })
          .catch(() => {
            bosFetchedRef.current = false
          })
      }
      if (!visible) {
        // Locked again: drop the loaded titles and bodies from memory.
        bosFetchedRef.current = false
        setLoadedBos(null)
      }
    }
    check()
    const id = window.setInterval(check, 15000)
    window.addEventListener('focus', check)
    return () => {
      cancelled = true
      // React Strict Mode remounts effects in dev; let the remount fetch again.
      bosFetchedRef.current = false
      window.clearInterval(id)
      window.removeEventListener('focus', check)
    }
  }, [serverLock])
  const sitTimerRef = useRef<number | null>(null)

  const arch = getArchetype(settings.archetypeId)
  const effectiveMix = useMemo(() => resolveEffectiveMix(settings), [settings])
  const effectiveWeather = resolveEffectiveWeather(settings.weatherOverride)
  const codexBookmarks = useMemo(
    () => bookmarks.filter(b => b.targetKind === 'codex').slice(0, 18),
    [bookmarks]
  )

  useEffect(() => {
    setHasHaptics(supportsHaptics())
  }, [])

  useEffect(() => {
    setNameDraft(settings.sanctuaryName)
  }, [settings.sanctuaryName])

  // Sync URL hash (#altar, #shelf, etc.) on initial load
  useEffect(() => {
    const hash = window.location.hash.replace('#', '')
    if (isRoomStation(hash)) {
      setViewpointState(hash)
      setEngineViewpoint(hash)
    } else {
      setEngineViewpoint(viewpoint)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const walkTo = useCallback(
    (vp: ViewpointId) => {
      setViewpointState(vp)
      setEngineViewpoint(vp)
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', `#${vp}`)
      }
      playMicro('footstep', { haptic: true })
      setLiveStatus(`${VIEWPOINT_META[vp].label} — ${VIEWPOINT_META[vp].description}`)
      void updateSettings({ lastViewpoint: vp })
    },
    [playMicro, setEngineViewpoint, updateSettings]
  )

  // Keyboard navigation: Left/Right walks ring, Down/Esc returns to Overview (or exits Sit mode)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return

      if (sitMode) {
        if (e.key === 'Escape') {
          setSitMode(false)
          setSitRemainingSec(null)
        }
        return
      }
      if (e.key === 'ArrowRight') {
        walkTo(stepStation(viewpoint, 1))
      } else if (e.key === 'ArrowLeft') {
        walkTo(stepStation(viewpoint, -1))
      } else if ((e.key === 'ArrowDown' || e.key === 'Escape') && viewpoint !== 'overview') {
        walkTo('overview')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [sitMode, viewpoint, walkTo])

  // "Sit a while" timer & gentle breathing cadence
  useEffect(() => {
    if (!sitMode) {
      if (sitTimerRef.current) window.clearInterval(sitTimerRef.current)
      return
    }
    setSitDone(false)
    if (sitMinutes > 0) {
      setSitRemainingSec(sitMinutes * 60)
    } else {
      setSitRemainingSec(null)
    }

    let elapsed = 0
    sitTimerRef.current = window.setInterval(() => {
      elapsed += 1
      // 14-second calm breath cycle: 4s inhale, 4s hold, 6s exhale
      const cycle = elapsed % 14
      if (cycle < 4) setBreathPhase('Inhale gently')
      else if (cycle < 8) setBreathPhase('Hold softly')
      else setBreathPhase('Exhale slowly')

      if (sitMinutes > 0) {
        setSitRemainingSec(prev => {
          if (prev === null) return null
          if (prev <= 1) {
            setSitDone(true)
            playMicro('bowl', { haptic: true })
            if (sitTimerRef.current) window.clearInterval(sitTimerRef.current)
            return 0
          }
          return prev - 1
        })
      }
    }, 1000)

    return () => {
      if (sitTimerRef.current) window.clearInterval(sitTimerRef.current)
    }
  }, [sitMode, sitMinutes, playMicro])

  const handleToggleCandle = () => {
    const next = !settings.candleLit
    playMicro(next ? 'match' : 'snuff', { haptic: true })
    void updateSettings({ candleLit: next })
  }

  const handleLayerChange = (key: SoundLayerKey, pct: number) => {
    const val = Math.round(Math.max(0, Math.min(100, pct))) / 100
    void updateSettings({
      soundMix: {
        mode: 'custom',
        levels: {
          ...effectiveMix,
          [key]: val,
        },
      },
    })
  }

  const handleResetMix = () => {
    void updateSettings({
      soundMix: { mode: 'archetype_default', levels: {} },
    })
  }

  const formatSec = (s: number) => {
    const m = Math.floor(s / 60)
    const r = s % 60
    return `${m}:${String(r).padStart(2, '0')}`
  }

  const sabbatKey =
    settings.seasonalMode === 'off'
      ? null
      : settings.seasonalMode === 'pinned' && settings.seasonalPin
        ? settings.seasonalPin
        : resolveCurrentSabbatKey()
  const storageObj = STORAGE_STYLE_OPTIONS.find(s => s.id === settings.storageStyle) ?? STORAGE_STYLE_OPTIONS[0]

  return (
    <div className="pd-sanctuary-page" style={{ maxWidth: 1040, margin: '0 auto' }}>
      {/* Screen-reader live region announcing viewpoint changes */}
      <div className="sr-only" aria-live="polite">
        {liveStatus}
      </div>

      {/* Top Sanctuary Control Bar */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 10,
          marginBottom: 14,
        }}
      >
        <div>
          <h1 style={{ margin: 0, fontSize: 26, fontFamily: 'var(--font-display)', color: 'var(--fg)' }}>
            {neutralInApp ? 'Quiet Room' : settings.sanctuaryName}
          </h1>
          <p style={{ margin: '2px 0 0', fontSize: 13, color: 'var(--muted)' }}>
            {arch.name} · {VIEWPOINT_META[viewpoint].label}
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <button
            type="button"
            onClick={() => void toggleSanctuarySound()}
            aria-pressed={soundActive}
            style={{
              padding: '7px 12px',
              borderRadius: 'var(--radius)',
              border: soundActive ? '1px solid var(--accent)' : '1px solid var(--line)',
              background: soundActive ? 'rgba(212, 164, 150, 0.16)' : 'var(--surface)',
              color: soundActive ? 'var(--accent)' : 'var(--fg)',
              fontSize: 13,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {soundActive ? '🔊 Sound On' : '🔇 Sound Off'}
            {soundActive && isDucked ? ' (Ducked)' : ''}
          </button>

          <button
            type="button"
            onClick={() => {
              setShowMixer(v => !v)
              setShowCustomize(false)
            }}
            aria-expanded={showMixer}
            style={{
              padding: '7px 12px',
              borderRadius: 'var(--radius)',
              border: '1px solid var(--line)',
              background: showMixer ? 'rgba(212, 164, 150, 0.14)' : 'var(--surface)',
              color: 'var(--fg)',
              fontSize: 13,
              cursor: 'pointer',
            }}
          >
            🎛 Soundscape
          </button>

          <a
            href="/community/sanctuary/working-table"
            onClick={() => playMicro('parchment')}
            style={{
              padding: '7px 12px',
              borderRadius: 'var(--radius)',
              border: '1px solid var(--line)',
              background: 'var(--surface)',
              color: 'var(--fg)',
              fontSize: 13,
              textDecoration: 'none',
            }}
          >
            ✦ Working Table
          </a>

          <a
            href="/community/sanctuary/projects"
            onClick={() => playMicro('parchment')}
            style={{
              padding: '7px 12px',
              borderRadius: 'var(--radius)',
              border: '1px solid var(--line)',
              background: 'var(--surface)',
              color: 'var(--fg)',
              fontSize: 13,
              textDecoration: 'none',
            }}
          >
            🗂 Projects
          </a>

          <button
            type="button"
            onClick={() => setSitMode(true)}
            style={{
              padding: '7px 12px',
              borderRadius: 'var(--radius)',
              border: '1px solid var(--accent)',
              background: 'rgba(212, 164, 150, 0.12)',
              color: 'var(--accent)',
              fontSize: 13,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            🕯 Sit a while
          </button>

          <button
            type="button"
            onClick={() => {
              setShowCustomize(v => !v)
              setShowMixer(false)
            }}
            aria-expanded={showCustomize}
            style={{
              padding: '7px 12px',
              borderRadius: 'var(--radius)',
              border: '1px solid var(--line)',
              background: showCustomize ? 'rgba(212, 164, 150, 0.14)' : 'var(--surface)',
              color: 'var(--fg)',
              fontSize: 13,
              cursor: 'pointer',
            }}
          >
            ✧ Customize
          </button>
        </div>
      </div>

      {/* Interactive Sanctuary Stage */}
      <SanctuaryStage
        world={world}
        settings={settings}
        bosTheme={bosTheme}
        sky={sky}
        viewpoint={viewpoint}
        reduceMotion={effectiveReduceMotion}
        onWalkTo={walkTo}
        onToggleCandle={handleToggleCandle}
        hemisphere={hemisphere}
        shelfItems={loadedBos ? [...loadedBos, ...shelfItems.filter(i => i.kind !== 'bos')] : shelfItems}
        bosTitlesHidden={!bosTitlesShown}
        practices={practices}
        soundActive={soundActive}
        onSit={() => setSitMode(true)}
        onOpenSoundscape={() => {
          setShowMixer(true)
          setShowCustomize(false)
        }}
        onStartSoundscape={() => void toggleSanctuarySound(true)}
        storageLabel={storageObj.label}
        bosTitle={bosTitle}
      />


      {/* Soundscape Mixer Panel */}
      {showMixer && (
        <section
          aria-label="Soundscape Mixer"
          style={{
            marginTop: 14,
            padding: 16,
            borderRadius: 'var(--radius)',
            border: '1px solid var(--line)',
            background: 'var(--surface)',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 12 }}>
            <div>
              <h2 style={{ margin: 0, fontSize: 17 }}>Synthesized Soundscape Mixer</h2>
              <p style={{ margin: '2px 0 0', fontSize: 12, color: 'var(--muted)' }}>
                100% client-side Web Audio synthesis — zero external audio files. Adjust each layer to taste.
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetMix}
              style={{
                padding: '5px 10px',
                borderRadius: 'var(--radius)',
                border: '1px solid var(--line)',
                background: 'transparent',
                color: 'var(--muted)',
                fontSize: 12,
                cursor: 'pointer',
              }}
            >
              Reset to {arch.shortName} Default
            </button>
          </div>

          <div style={{ marginBottom: 14, paddingBottom: 12, borderBottom: '1px solid var(--line)' }}>
            <label
              htmlFor="sanctuary-master-vol"
              style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 600, marginBottom: 4 }}
            >
              <span>Master Volume</span>
              <span>{settings.atmosphereVolume}%</span>
            </label>
            <input
              id="sanctuary-master-vol"
              type="range"
              min={0}
              max={100}
              value={settings.atmosphereVolume}
              onChange={e => setAtmosphereVolume(Number(e.target.value))}
              style={{ width: '100%' }}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12 }}>
            {SOUND_LAYERS.map(layer => {
              const pct = Math.round((effectiveMix[layer.key] ?? 0) * 100)
              return (
                <div key={layer.key}>
                  <label
                    htmlFor={`layer-${layer.key}`}
                    style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 3 }}
                  >
                    <span>{layer.label}</span>
                    <span style={{ color: 'var(--muted)' }}>{pct}%</span>
                  </label>
                  <input
                    id={`layer-${layer.key}`}
                    type="range"
                    min={0}
                    max={100}
                    value={pct}
                    onChange={e => handleLayerChange(layer.key, Number(e.target.value))}
                    style={{ width: '100%' }}
                  />
                  <div style={{ fontSize: 11, color: 'var(--muted)' }}>{layer.shortDesc}</div>
                </div>
              )
            })}
          </div>
        </section>
      )}

      {/* Customize Room Drawer */}
      {showCustomize && (
        <section
          aria-label="Customize Sanctuary"
          style={{
            marginTop: 14,
            padding: 16,
            borderRadius: 'var(--radius)',
            border: '1px solid var(--line)',
            background: 'var(--surface)',
          }}
        >
          <h2 style={{ margin: '0 0 12px', fontSize: 17 }}>Customize Your Sanctuary</h2>

          {/* Room Archetype Picker (First 3 Room Styles) */}
          <div style={{ marginBottom: 16 }}>
            <strong style={{ display: 'block', fontSize: 13, color: 'var(--muted)', marginBottom: 8 }}>
              Room Style (Switch anytime)
            </strong>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
              {SANCTUARY_ARCHETYPES.map(a => {
                const selected = settings.archetypeId === a.id
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => {
                      playMicro('chime', { haptic: true })
                      void updateSettings({ archetypeId: a.id })
                    }}
                    aria-pressed={selected}
                    style={{
                      textAlign: 'left',
                      padding: 12,
                      borderRadius: 'var(--radius)',
                      border: selected ? '1px solid var(--accent)' : '1px solid var(--line)',
                      background: selected ? 'rgba(212, 164, 150, 0.14)' : 'transparent',
                      color: 'var(--fg)',
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      <span
                        aria-hidden="true"
                        style={{
                          width: 12,
                          height: 12,
                          borderRadius: '50%',
                          background: a.palette.accent,
                          display: 'inline-block',
                        }}
                      />
                      <strong style={{ fontSize: 14, color: selected ? 'var(--accent)' : 'var(--fg)' }}>{a.name}</strong>
                    </div>
                    <p style={{ margin: 0, fontSize: 12, color: 'var(--muted)', lineHeight: 1.4 }}>{a.blurb}</p>
                  </button>
                )
              })}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
            {/* Sanctuary Name */}
            <div>
              <label htmlFor="sanctuary-name-input" style={{ display: 'block', fontSize: 12, color: 'var(--muted)', marginBottom: 4 }}>
                Sanctuary Name
              </label>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  id="sanctuary-name-input"
                  type="text"
                  maxLength={40}
                  value={nameDraft}
                  onChange={e => setNameDraft(e.target.value)}
                  onBlur={() => {
                    if (nameDraft.trim()) void updateSettings({ sanctuaryName: nameDraft.trim() })
                  }}
                  style={{
                    flex: 1,
                    padding: '6px 8px',
                    borderRadius: 'var(--radius)',
                    border: '1px solid var(--line)',
                    background: 'var(--bg)',
                    color: 'var(--fg)',
                    fontSize: 13,
                  }}
                />
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
                {SANCTUARY_NAME_PRESETS.map(p => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => {
                      setNameDraft(p)
                      void updateSettings({ sanctuaryName: p })
                    }}
                    style={{
                      fontSize: 11,
                      padding: '2px 7px',
                      borderRadius: 999,
                      border: '1px solid var(--line)',
                      background: 'transparent',
                      color: 'var(--muted)',
                      cursor: 'pointer',
                    }}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            {/* Altar Accent */}
            <div>
              <label htmlFor="sanctuary-accent" style={{ display: 'block', fontSize: 12, color: 'var(--muted)', marginBottom: 4 }}>
                Altar Cloth &amp; Accent
              </label>
              <select
                id="sanctuary-accent"
                value={settings.altarAccent}
                onChange={e => void updateSettings({ altarAccent: e.target.value as AltarAccent })}
                style={{ width: '100%', padding: '7px 8px', borderRadius: 'var(--radius)', border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--fg)' }}
              >
                <option value="inherit_bos">Follow Book of Shadows Theme</option>
                <option value="archetype_default">Room Default</option>
                {Object.entries(ACCENT_PALETTES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Lighting Style */}
            <div>
              <label htmlFor="sanctuary-lighting" style={{ display: 'block', fontSize: 12, color: 'var(--muted)', marginBottom: 4 }}>
                Lighting Style
              </label>
              <select
                id="sanctuary-lighting"
                value={settings.lightingStyle}
                onChange={e => void updateSettings({ lightingStyle: e.target.value as LightingStyle })}
                style={{ width: '100%', padding: '7px 8px', borderRadius: 'var(--radius)', border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--fg)' }}
              >
                {Object.entries(LIGHTING_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>

            {/* Quiet Companion */}
            <div>
              <label htmlFor="sanctuary-familiar" style={{ display: 'block', fontSize: 12, color: 'var(--muted)', marginBottom: 4 }}>
                Quiet Companion (Optional)
              </label>
              <select
                id="sanctuary-familiar"
                value={settings.familiarId}
                onChange={e => void updateSettings({ familiarId: e.target.value as FamiliarId })}
                style={{ width: '100%', padding: '7px 8px', borderRadius: 'var(--radius)', border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--fg)' }}
              >
                {FAMILIAR_OPTIONS.map(f => (
                  <option key={f.id} value={f.id}>
                    {f.label} — {f.hint}
                  </option>
                ))}
              </select>
            </div>

            {/* Seasonal Centerpiece */}
            <div>
              <label htmlFor="sanctuary-seasonal" style={{ display: 'block', fontSize: 12, color: 'var(--muted)', marginBottom: 4 }}>
                Seasonal Centerpiece
              </label>
              <select
                id="sanctuary-seasonal"
                value={settings.seasonalMode}
                onChange={e => {
                  const mode = e.target.value as SeasonalMode
                  void updateSettings({
                    seasonalMode: mode,
                    seasonalPin: mode === 'pinned' ? settings.seasonalPin ?? resolveCurrentSabbatKey() : settings.seasonalPin,
                  })
                }}
                style={{ width: '100%', padding: '7px 8px', borderRadius: 'var(--radius)', border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--fg)' }}
              >
                <option value="auto">Auto (Wheel of the Year)</option>
                <option value="pinned">Pin a Sabbat</option>
                <option value="off">Off</option>
              </select>
              {settings.seasonalMode === 'pinned' && (
                <select
                  aria-label="Pinned Sabbat"
                  value={settings.seasonalPin ?? resolveCurrentSabbatKey()}
                  onChange={e => void updateSettings({ seasonalPin: e.target.value as SabbatKey })}
                  style={{ width: '100%', marginTop: 6, padding: '6px 8px', borderRadius: 'var(--radius)', border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--fg)' }}
                >
                  {Object.entries(SABBAT_CENTERPIECE).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.label}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Storage Style Preference (Ready for Stage 4B) */}
            <div>
              <label htmlFor="sanctuary-storage" style={{ display: 'block', fontSize: 12, color: 'var(--muted)', marginBottom: 4 }}>
                Projects &amp; Research Storage Style
              </label>
              <select
                id="sanctuary-storage"
                value={settings.storageStyle}
                onChange={e => void updateSettings({ storageStyle: e.target.value as StorageStyle })}
                style={{ width: '100%', padding: '7px 8px', borderRadius: 'var(--radius)', border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--fg)' }}
              >
                {STORAGE_STYLE_OPTIONS.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.label} — {s.hint}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--line)', display: 'flex', flexWrap: 'wrap', gap: 18 }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={effectiveReduceMotion}
                disabled={osReduceMotion}
                onChange={e => setReduceMotion(e.target.checked)}
              />
              <span>Reduce Motion {osReduceMotion ? '(enabled in OS)' : '(pauses motes & flicker)'}</span>
            </label>
            {hasHaptics && (
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={settings.hapticsEnabled}
                  onChange={e => setHapticsEnabled(e.target.checked)}
                />
                <span>Optional Light Haptics</span>
              </label>
            )}
          </div>
        </section>
      )}

      {/* Contextual Station Content Panel (Hearth and Listening carry all their content on the painting) */}
      {viewpoint !== 'hearth' && viewpoint !== 'listening' && (
      <section
        aria-label={VIEWPOINT_META[viewpoint].label}
        style={{
          marginTop: 16,
          padding: 18,
          borderRadius: 'var(--radius)',
          border: '1px solid var(--line)',
          background: 'var(--surface)',
        }}
      >
        {viewpoint === 'overview' && (
          <div>
            <h2 style={{ margin: '0 0 6px', fontSize: 18 }}>Welcome to {neutralInApp ? 'Your Quiet Room' : settings.sanctuaryName}</h2>
            <p style={{ margin: '0 0 14px', fontSize: 14, color: 'var(--muted)', lineHeight: 1.55 }}>
              {experienceMode === 'new_witch'
                ? 'Tap any glowing station in the room or the Walk-to bar above to move closer. Everything here links to your real Book of Shadows, saved Purple Door Compendium entries, guilds, and tonight’s sky.'
                : arch.blurb}
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 10 }}>
              {(['altar', 'shelf', 'desk', 'window'] as ViewpointId[]).map(vp => (
                <button
                  key={vp}
                  type="button"
                  onClick={() => walkTo(vp)}
                  style={{
                    textAlign: 'left',
                    padding: 12,
                    borderRadius: 'var(--radius)',
                    border: '1px solid var(--line)',
                    background: 'transparent',
                    color: 'var(--fg)',
                    cursor: 'pointer',
                  }}
                >
                  <strong style={{ display: 'block', fontSize: 14, color: 'var(--accent)', marginBottom: 4 }}>
                    {VIEWPOINT_META[vp].label} →
                  </strong>
                  <span style={{ fontSize: 12, color: 'var(--muted)' }}>{VIEWPOINT_META[vp].description}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {viewpoint === 'altar' && (
          <div>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 12 }}>
              <div>
                <h2 style={{ margin: 0, fontSize: 18 }}>Altar &amp; Keepsake Mantle</h2>
                <p style={{ margin: '3px 0 0', fontSize: 13, color: 'var(--muted)' }}>
                  {sabbatKey
                    ? `Seasonal centerpiece: ${SABBAT_CENTERPIECE[sabbatKey].emoji} ${SABBAT_CENTERPIECE[sabbatKey].label} — ${SABBAT_CENTERPIECE[sabbatKey].detail}`
                    : 'Quiet uncluttered altar (seasonal centerpiece off).'}
                </p>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  onClick={handleToggleCandle}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 'var(--radius)',
                    border: '1px solid var(--accent)',
                    background: settings.candleLit ? 'rgba(212, 164, 150, 0.18)' : 'transparent',
                    color: 'var(--accent)',
                    fontSize: 13,
                    cursor: 'pointer',
                  }}
                >
                  🕯 {settings.candleLit ? 'Snuff Candle' : 'Light Sanctuary Candle'}
                </button>
                <a
                  href="/community/altar"
                  style={{
                    padding: '6px 12px',
                    borderRadius: 'var(--radius)',
                    border: '1px solid var(--line)',
                    color: 'var(--fg)',
                    fontSize: 13,
                    textDecoration: 'none',
                  }}
                >
                  Visit Community Altar →
                </a>
              </div>
            </div>

            <h3 style={{ margin: '14px 0 8px', fontSize: 14, color: 'var(--muted)' }}>Your Guild Sigils &amp; Rank Tokens</h3>
            {guilds.length === 0 ? (
              <p style={{ fontSize: 13, color: 'var(--muted)', margin: 0 }}>
                Your mantle has open space waiting for your guild tokens.{' '}
                <a href="/community/guilds" style={{ color: 'var(--accent)' }}>
                  Explore the 16 Guilds →
                </a>
              </p>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
                {guilds.map(g => {
                  const rankInfo = RANK_STYLE[g.rank] ?? RANK_STYLE.seeker
                  return (
                    <a
                      key={g.guildId}
                      href={`/community/guilds/${g.guildId}`}
                      onClick={() => playMicro('bowl', { haptic: true })}
                      style={{
                        display: 'block',
                        padding: 12,
                        borderRadius: 'var(--radius)',
                        border: `1px solid ${rankInfo.border}`,
                        textDecoration: 'none',
                        color: 'var(--fg)',
                      }}
                    >
                      <strong style={{ display: 'block', fontSize: 14, color: 'var(--accent)' }}>
                        {g.guildId.replace(/^guilds-/, '').replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}
                      </strong>
                      <span style={{ fontSize: 12, color: 'var(--muted)' }}>{rankInfo.label} Token</span>
                    </a>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {viewpoint === 'shelf' && (
          <div>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 12 }}>
              <div>
                <h2 style={{ margin: 0, fontSize: 18 }}>Apothecary &amp; Compendium Shelf</h2>
                <p style={{ margin: '3px 0 0', fontSize: 13, color: 'var(--muted)' }}>
                  Saved herbs, crystals, deities, and almanacs from The Purple Door Compendium.
                </p>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <a href="/community/codex" style={{ fontSize: 13, color: 'var(--accent)', textDecoration: 'none' }}>
                  Browse Compendium →
                </a>
                <a href="/community/intentions" style={{ fontSize: 13, color: 'var(--muted)', textDecoration: 'none' }}>
                  Search by Intention →
                </a>
                <a href="/community/sanctuary/projects" style={{ fontSize: 13, color: 'var(--accent)', textDecoration: 'none' }}>
                  Projects &amp; Research Storage →
                </a>
              </div>
            </div>

            {codexBookmarks.length === 0 ? (
              <p style={{ fontSize: 13, color: 'var(--muted)', margin: 0 }}>
                A few empty jars and a quiet shelf wait here. Save any entry in{' '}
                <a href="/community/codex" style={{ color: 'var(--accent)' }}>
                  The Purple Door Compendium
                </a>{' '}
                and it will appear on your shelf.
              </p>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(165px, 1fr))', gap: 10 }}>
                {codexBookmarks.map(b => {
                  const item = classifyBookmark(b.targetId)
                  return (
                    <a
                      key={b.id}
                      href={item.href}
                      onClick={() => playMicro('chime', { haptic: true })}
                      style={{
                        display: 'block',
                        padding: 10,
                        borderRadius: 'var(--radius)',
                        border: '1px solid var(--line)',
                        textDecoration: 'none',
                        color: 'var(--fg)',
                      }}
                    >
                      <div style={{ fontSize: 11, color: 'var(--muted)', marginBottom: 2 }}>
                        {item.icon} {item.kind}
                      </div>
                      <strong style={{ fontSize: 13, color: 'var(--accent)' }}>{item.label}</strong>
                    </a>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {viewpoint === 'desk' && (
          <div>
            <h2 style={{ margin: '0 0 6px', fontSize: 18 }}>Writing Desk &amp; Working Table</h2>
            <p style={{ margin: '0 0 14px', fontSize: 13, color: 'var(--muted)' }}>
              Your personal Book of Shadows, practice tools, and research storage ({storageObj.label}).
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12 }}>
              <a
                href="/community/book-of-shadows"
                onClick={() => playMicro('parchment', { haptic: true })}
                style={{
                  display: 'block',
                  padding: 14,
                  borderRadius: 'var(--radius)',
                  border: '1px solid var(--accent)',
                  textDecoration: 'none',
                  color: 'var(--fg)',
                }}
              >
                <strong style={{ display: 'block', fontSize: 15, color: 'var(--accent)', marginBottom: 4 }}>
                  ❖ {bosTitle}
                </strong>
                <span style={{ fontSize: 12, color: 'var(--muted)' }}>
                  Open your private grimoire, sections, audio notes &amp; exports.
                </span>
              </a>

              <a
                href="/community/divination"
                onClick={() => playMicro('parchment')}
                style={{
                  display: 'block',
                  padding: 14,
                  borderRadius: 'var(--radius)',
                  border: '1px solid var(--line)',
                  textDecoration: 'none',
                  color: 'var(--fg)',
                }}
              >
                <strong style={{ display: 'block', fontSize: 15, color: 'var(--accent)', marginBottom: 4 }}>
                  ✦ Tarot &amp; Rune Draw
                </strong>
                <span style={{ fontSize: 12, color: 'var(--muted)' }}>
                  Pull a daily card or Elder Futhark rune right from your desk.
                </span>
              </a>

              <a
                href="/community/audio"
                style={{
                  display: 'block',
                  padding: 14,
                  borderRadius: 'var(--radius)',
                  border: '1px solid var(--line)',
                  textDecoration: 'none',
                  color: 'var(--fg)',
                }}
              >
                <strong style={{ display: 'block', fontSize: 15, color: 'var(--accent)', marginBottom: 4 }}>
                  🎧 Audio Practices Library
                </strong>
                <span style={{ fontSize: 12, color: 'var(--muted)' }}>
                  Human-narrated meditations &amp; chants (automatically ducks Sanctuary audio).
                </span>
              </a>

              <a
                href="/community/sanctuary/working-table"
                onClick={() => playMicro('chime', { haptic: true })}
                style={{
                  display: 'block',
                  padding: 14,
                  borderRadius: 'var(--radius)',
                  border: '1px solid var(--accent)',
                  background: 'rgba(212, 164, 150, 0.08)',
                  textDecoration: 'none',
                  color: 'var(--fg)',
                }}
              >
                <strong style={{ display: 'block', fontSize: 15, color: 'var(--accent)', marginBottom: 4 }}>
                  ✦ Working Table &amp; Craft a Working
                </strong>
                <span style={{ fontSize: 12, color: 'var(--muted)' }}>
                  Lay out herbs, crystals, candles, steps &amp; intentions from The Purple Door Compendium.
                </span>
              </a>

              <a
                href="/community/sanctuary/projects"
                onClick={() => playMicro('parchment', { haptic: true })}
                style={{
                  display: 'block',
                  padding: 14,
                  borderRadius: 'var(--radius)',
                  border: '1px solid var(--line)',
                  textDecoration: 'none',
                  color: 'var(--fg)',
                }}
              >
                <strong style={{ display: 'block', fontSize: 15, color: 'var(--accent)', marginBottom: 4 }}>
                  🗂 {storageObj.label} — Projects &amp; Research
                </strong>
                <span style={{ fontSize: 12, color: 'var(--muted)' }}>
                  {storageObj.hint}. Organize folders, notes, uploads &amp; optional explicit shares.
                </span>
              </a>
            </div>
          </div>
        )}

        {viewpoint === 'window' && (
          <div>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 12 }}>
              <div>
                <h2 style={{ margin: 0, fontSize: 18 }}>
                  The Window — {sky.moon.glyph} {sky.moon.phase} ({sky.moon.illuminationPct}%)
                </h2>
                <p style={{ margin: '3px 0 0', fontSize: 13, color: 'var(--muted)' }}>
                  Sun in {sky.sun.sign} · Current sky outside: {effectiveWeather}
                  {sky.nextSabbat ? ` · ${sky.nextSabbat.name} in ${sky.nextSabbat.daysUntil} day${sky.nextSabbat.daysUntil === 1 ? '' : 's'}` : ''}
                </p>
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <a href="/community/sky" style={{ fontSize: 13, color: 'var(--accent)', textDecoration: 'none' }}>
                  Today’s Sky &amp; Wheel →
                </a>
                <a href="/community/codex/full-moons" style={{ fontSize: 13, color: 'var(--muted)', textDecoration: 'none' }}>
                  Moon Compendium →
                </a>
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              <span style={{ fontSize: 12, color: 'var(--muted)', marginRight: 4 }}>Window Weather:</span>
              {WEATHER_OPTIONS.map(w => {
                const active = settings.weatherOverride === w.id
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => void updateSettings({ weatherOverride: w.id as WeatherOverride })}
                    aria-pressed={active}
                    style={{
                      padding: '5px 10px',
                      borderRadius: 999,
                      border: active ? '1px solid var(--accent)' : '1px solid var(--line)',
                      background: active ? 'rgba(212, 164, 150, 0.16)' : 'transparent',
                      color: active ? 'var(--accent)' : 'var(--fg)',
                      fontSize: 12,
                      cursor: 'pointer',
                    }}
                  >
                    {w.label}
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </section>
      )}

      {/* "Sit a while" Full-Bleed Meditation Overlay */}
      {sitMode && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Sit a while meditation mode"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 100,
            background: '#0d0b0a',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <div style={{ position: 'absolute', inset: 0 }}>
            <SanctuaryStage
              settings={settings}
              bosTheme={bosTheme}
              sky={sky}
              viewpoint="overview"
              reduceMotion={effectiveReduceMotion}
              sitMode
              onWalkTo={() => {}}
              onToggleCandle={handleToggleCandle}
            />
          </div>

          <div
            style={{
              position: 'relative',
              zIndex: 2,
              margin: 'auto',
              textAlign: 'center',
              padding: '24px 28px',
              borderRadius: 'var(--radius)',
              background: 'rgba(18, 16, 14, 0.72)',
              border: '1px solid rgba(212, 164, 150, 0.35)',
              backdropFilter: 'blur(8px)',
              maxWidth: 420,
              width: '90%',
              color: '#f5ecd9',
            }}
          >
            <div style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.12em', color: '#d4a496', marginBottom: 8 }}>
              Sit a while · {neutralInApp ? 'Quiet Room' : settings.sanctuaryName}
            </div>

            {sitDone ? (
              <div style={{ margin: '14px 0' }}>
                <p style={{ fontSize: 18, margin: '0 0 8px' }}>Your quiet time is complete.</p>
                <p style={{ fontSize: 13, color: '#cfc4b0', margin: 0 }}>
                  Stay as long as you like, or jot a reflection in your Book of Shadows.
                </p>
              </div>
            ) : (
              <div style={{ margin: '14px 0' }}>
                <div
                  style={{
                    fontSize: 22,
                    fontFamily: 'var(--font-display)',
                    color: '#f5ecd9',
                    marginBottom: 8,
                    transition: effectiveReduceMotion ? 'none' : 'opacity 600ms ease',
                  }}
                >
                  {effectiveReduceMotion ? 'Breathe gently at your own pace' : breathPhase}
                </div>
                {sitRemainingSec !== null && (
                  <div style={{ fontSize: 28, fontVariantNumeric: 'tabular-nums', color: '#d4a496' }}>
                    {formatSec(sitRemainingSec)}
                  </div>
                )}
              </div>
            )}

            {/* Timer selector */}
            <div style={{ display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
              {([0, 5, 10, 15, 20] as const).map(m => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setSitMinutes(m)
                    void updateSettings({ sitDefaultMinutes: m })
                  }}
                  style={{
                    padding: '4px 10px',
                    borderRadius: 999,
                    border: sitMinutes === m ? '1px solid #d4a496' : '1px solid rgba(255,255,255,0.2)',
                    background: sitMinutes === m ? 'rgba(212, 164, 150,0.2)' : 'transparent',
                    color: '#f5ecd9',
                    fontSize: 12,
                    cursor: 'pointer',
                  }}
                >
                  {m === 0 ? 'Open' : `${m}m`}
                </button>
              ))}
            </div>

            {!soundActive && (
              <div style={{ marginBottom: 14 }}>
                <button
                  type="button"
                  onClick={() => void toggleSanctuarySound(true)}
                  style={{
                    padding: '5px 12px',
                    borderRadius: 999,
                    border: '1px solid rgba(212, 164, 150,0.45)',
                    background: 'transparent',
                    color: '#e5d4b3',
                    fontSize: 12,
                    cursor: 'pointer',
                  }}
                >
                  Sound is off · Turn on gently
                </button>
              </div>
            )}

            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 10 }}>
              <a
                href="/community/book-of-shadows"
                style={{
                  padding: '8px 14px',
                  borderRadius: 'var(--radius)',
                  border: '1px solid #d4a496',
                  background: 'rgba(212, 164, 150, 0.2)',
                  color: '#f5ecd9',
                  fontSize: 13,
                  textDecoration: 'none',
                  fontWeight: 600,
                }}
              >
                Write a note in Book of Shadows
              </a>
              <button
                type="button"
                onClick={() => {
                  setSitMode(false)
                  setSitRemainingSec(null)
                }}
                style={{
                  padding: '8px 14px',
                  borderRadius: 'var(--radius)',
                  border: '1px solid rgba(255,255,255,0.28)',
                  background: 'transparent',
                  color: '#f5ecd9',
                  fontSize: 13,
                  cursor: 'pointer',
                }}
              >
                Stand up
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

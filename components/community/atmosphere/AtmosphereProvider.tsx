'use client'
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import {
  DEFAULT_SANCTUARY_SETTINGS,
  getArchetype,
  resolveEffectiveMix,
  resolveEffectiveWeather,
  type AtmosphereMode,
  type SanctuarySettings,
  type ViewpointId,
} from '@/lib/community/sanctuary/archetypes'
import { getAtmosphereEngine, type MicroSoundKind } from '@/lib/community/atmosphere/audio-engine'
import { triggerLightHaptic } from '@/lib/community/atmosphere/haptics'

const LS_KEY = 'pd_atmosphere_v1'

interface AtmosphereContextValue {
  settings: SanctuarySettings
  soundActive: boolean
  isDucked: boolean
  effectiveReduceMotion: boolean
  osReduceMotion: boolean
  setAtmosphereMode: (mode: AtmosphereMode) => Promise<void>
  setAtmosphereVolume: (vol: number) => void
  setReduceMotion: (val: boolean) => void
  setHapticsEnabled: (val: boolean) => void
  updateSettings: (patch: Partial<SanctuarySettings>) => Promise<SanctuarySettings>
  toggleSanctuarySound: (forceState?: boolean) => Promise<boolean>
  setViewpoint: (vp: ViewpointId) => void
  playMicro: (kind: MicroSoundKind, options?: { haptic?: boolean }) => void
}

const AtmosphereContext = createContext<AtmosphereContextValue | null>(null)

export function AtmosphereProvider({
  initialSettings = DEFAULT_SANCTUARY_SETTINGS,
  children,
}: {
  initialSettings?: SanctuarySettings
  children: React.ReactNode
}) {
  const [settings, setSettings] = useState<SanctuarySettings>(initialSettings)
  const [soundActive, setSoundActive] = useState(false)
  const [isDucked, setIsDucked] = useState(false)
  const [osReduceMotion, setOsReduceMotion] = useState(false)
  const saveTimer = useRef<number | null>(null)
  const settingsRef = useRef<SanctuarySettings>(settings)
  settingsRef.current = settings

  // Hydrate localStorage fallback if server had default silent and user previously picked a mode locally
  useEffect(() => {
    try {
      const raw = localStorage.getItem(LS_KEY)
      if (!raw) return
      const parsed = JSON.parse(raw) as Partial<SanctuarySettings>
      if (parsed && typeof parsed === 'object') {
        setSettings(prev => {
          // Only fill localStorage overrides if server is still at untouched defaults
          if (
            prev.atmosphereMode === 'silent' &&
            (parsed.atmosphereMode === 'asmr_light' || parsed.atmosphereMode === 'full_sanctuary')
          ) {
            return {
              ...prev,
              atmosphereMode: parsed.atmosphereMode,
              atmosphereVolume: typeof parsed.atmosphereVolume === 'number' ? parsed.atmosphereVolume : prev.atmosphereVolume,
              reduceMotion: typeof parsed.reduceMotion === 'boolean' ? parsed.reduceMotion : prev.reduceMotion,
              hapticsEnabled: typeof parsed.hapticsEnabled === 'boolean' ? parsed.hapticsEnabled : prev.hapticsEnabled,
            }
          }
          return prev
        })
      }
    } catch {
      // ignore
    }
  }, [])

  // Track OS prefers-reduced-motion
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setOsReduceMotion(mq.matches)
    const onChange = (e: MediaQueryListEvent) => setOsReduceMotion(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const effectiveReduceMotion = osReduceMotion || settings.reduceMotion

  // Sync settings to the Web Audio engine whenever mix/volume/archetype/weather changes
  useEffect(() => {
    const engine = getAtmosphereEngine()
    const arch = getArchetype(settings.archetypeId)
    engine.setVolume(settings.atmosphereVolume)
    engine.setLevels(resolveEffectiveMix(settings))
    engine.setWeather(resolveEffectiveWeather(settings.weatherOverride))
    engine.setFloor(arch.floor)
  }, [settings])

  // Passive gesture unlock for full_sanctuary across page reloads (§8.3)
  useEffect(() => {
    if (settings.atmosphereMode !== 'full_sanctuary' || soundActive) return
    const unlock = () => {
      const engine = getAtmosphereEngine()
      engine.startBed().then(ok => {
        if (ok) setSoundActive(true)
      })
    }
    window.addEventListener('pointerdown', unlock, { once: true, passive: true })
    window.addEventListener('keydown', unlock, { once: true, passive: true })
    return () => {
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
    }
  }, [settings.atmosphereMode, soundActive])

  // Listen for Stage 3B pd:voice-audio CustomEvent, native <audio>/<video> playback, visibilitychange, and pd:quick-hide
  useEffect(() => {
    const engine = getAtmosphereEngine()

    const onVoiceAudio = (e: Event) => {
      const detail = (e as CustomEvent<{ playing?: boolean }>).detail
      const playing = Boolean(detail?.playing)
      setIsDucked(playing)
      engine.setDucked(playing)
    }

    const onMediaPlay = (e: Event) => {
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'AUDIO' || tag === 'VIDEO') {
        setIsDucked(true)
        engine.setDucked(true)
      }
    }

    const onMediaStop = (e: Event) => {
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'AUDIO' || tag === 'VIDEO') {
        const anyPlaying = Array.from(document.querySelectorAll('audio, video')).some(
          el => !(el as HTMLMediaElement).paused && !(el as HTMLMediaElement).ended
        )
        setIsDucked(anyPlaying)
        engine.setDucked(anyPlaying)
      }
    }

    const onVis = () => {
      if (document.hidden) {
        engine.suspendAll()
      } else {
        engine.resumeIfActive()
      }
    }

    const onQuickHide = () => {
      engine.stopBed()
      engine.suspendAll()
      setSoundActive(false)
    }

    window.addEventListener('pd:voice-audio', onVoiceAudio)
    window.addEventListener('pd:quick-hide', onQuickHide)
    document.addEventListener('play', onMediaPlay, true)
    document.addEventListener('pause', onMediaStop, true)
    document.addEventListener('ended', onMediaStop, true)
    document.addEventListener('visibilitychange', onVis)

    return () => {
      window.removeEventListener('pd:voice-audio', onVoiceAudio)
      window.removeEventListener('pd:quick-hide', onQuickHide)
      document.removeEventListener('play', onMediaPlay, true)
      document.removeEventListener('pause', onMediaStop, true)
      document.removeEventListener('ended', onMediaStop, true)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [])

  const persistPatch = useCallback((patch: Partial<SanctuarySettings>, debounceMs = 0) => {
    const run = async () => {
      try {
        localStorage.setItem(LS_KEY, JSON.stringify({ ...settingsRef.current, ...patch }))
      } catch {
        // ignore
      }
      try {
        await fetch('/api/community/sanctuary/settings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(patch),
        })
      } catch {
        // localStorage fallback already updated
      }
    }
    if (debounceMs > 0) {
      if (saveTimer.current) window.clearTimeout(saveTimer.current)
      saveTimer.current = window.setTimeout(run, debounceMs)
    } else {
      void run()
    }
  }, [])

  const updateSettings = useCallback(async (patch: Partial<SanctuarySettings>): Promise<SanctuarySettings> => {
    let merged: SanctuarySettings = settingsRef.current
    setSettings(prev => {
      merged = {
        ...prev,
        ...patch,
        soundMix: patch.soundMix ? { ...prev.soundMix, ...patch.soundMix } : prev.soundMix,
      }
      return merged
    })
    persistPatch(patch, 150)
    return merged
  }, [persistPatch])

  const setAtmosphereMode = useCallback(async (mode: AtmosphereMode) => {
    const engine = getAtmosphereEngine()
    setSettings(prev => ({ ...prev, atmosphereMode: mode }))
    persistPatch({ atmosphereMode: mode })

    if (mode === 'silent') {
      engine.stopBed()
      setSoundActive(false)
    } else if (mode === 'asmr_light') {
      engine.stopBed()
      setSoundActive(false)
      engine.playMicro('chime')
      triggerLightHaptic(settingsRef.current.hapticsEnabled)
    } else if (mode === 'full_sanctuary') {
      const ok = await engine.startBed()
      setSoundActive(ok)
      triggerLightHaptic(settingsRef.current.hapticsEnabled)
    }
  }, [persistPatch])

  const setAtmosphereVolume = useCallback((vol: number) => {
    const clamped = Math.round(Math.max(0, Math.min(100, vol)))
    setSettings(prev => ({ ...prev, atmosphereVolume: clamped }))
    getAtmosphereEngine().setVolume(clamped)
    persistPatch({ atmosphereVolume: clamped }, 300)
  }, [persistPatch])

  const setReduceMotion = useCallback((val: boolean) => {
    setSettings(prev => ({ ...prev, reduceMotion: val }))
    persistPatch({ reduceMotion: val })
  }, [persistPatch])

  const setHapticsEnabled = useCallback((val: boolean) => {
    setSettings(prev => ({ ...prev, hapticsEnabled: val }))
    persistPatch({ hapticsEnabled: val })
    if (val) triggerLightHaptic(true)
  }, [persistPatch])

  const toggleSanctuarySound = useCallback(async (forceState?: boolean): Promise<boolean> => {
    const engine = getAtmosphereEngine()
    const target = typeof forceState === 'boolean' ? forceState : !soundActive
    if (target) {
      const ok = await engine.startBed()
      setSoundActive(ok)
      return ok
    } else {
      engine.stopBed()
      setSoundActive(false)
      return false
    }
  }, [soundActive])

  const setViewpoint = useCallback((vp: ViewpointId) => {
    getAtmosphereEngine().setViewpoint(vp)
  }, [])

  const playMicro = useCallback((kind: MicroSoundKind, options?: { haptic?: boolean }) => {
    const cur = settingsRef.current
    if (cur.atmosphereMode === 'silent' && !soundActive) return
    getAtmosphereEngine().playMicro(kind)
    if (options?.haptic && cur.atmosphereMode !== 'silent') {
      triggerLightHaptic(cur.hapticsEnabled)
    }
  }, [soundActive])

  return (
    <AtmosphereContext.Provider
      value={{
        settings,
        soundActive,
        isDucked,
        effectiveReduceMotion,
        osReduceMotion,
        setAtmosphereMode,
        setAtmosphereVolume,
        setReduceMotion,
        setHapticsEnabled,
        updateSettings,
        toggleSanctuarySound,
        setViewpoint,
        playMicro,
      }}
    >
      <div data-atmosphere={settings.atmosphereMode} data-reduce-motion={effectiveReduceMotion ? 'true' : 'false'}>
        {children}
      </div>
    </AtmosphereContext.Provider>
  )
}

export function useAtmosphere(): AtmosphereContextValue {
  const ctx = useContext(AtmosphereContext)
  if (!ctx) {
    throw new Error('useAtmosphere must be used within AtmosphereProvider')
  }
  return ctx
}

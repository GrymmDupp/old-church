'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import HoldItUpToTheLight, { type BtvLightPreset } from './HoldItUpToTheLight'
import {
  BTV_BOUTIQUE_STATIONS,
  formatBtvScenePrice,
  type BtvBoutiqueStation,
  type BtvSceneProduct,
} from './types'
import SceneBackLink from '@/components/beyond-the-veil/SceneBackLink'
import './scene.css'

export interface StepInsideBeyondTheVeilProps {
  /** Real catalog products passed from the parent server/client page (zero data fetching here). */
  products: BtvSceneProduct[]
  /** Optional starting station id (defaults to 'welcome'). */
  initialStationId?: string
  /** Public base directory where optimized boutique WebP and walkthrough video assets live. */
  assetBasePath?: string
  /** Set of product IDs already saved in the user's Altar Wishlist. */
  wishlistIds?: string[]
  /** Fires when the shopper chooses to open that shelf/category in the normal shop view. */
  onSelectCategory?: (categoryLabel: string, stationId: string) => void
  /** Fires when the shopper wants to navigate to a product page or reserve/inquire. */
  onSelectProduct?: (product: BtvSceneProduct) => void
  /** Fires when toggling Altar Wishlist inside the embedded Hold It Up to the Light viewer. */
  onToggleWishlist?: (product: BtvSceneProduct) => void
  /** Fires when the shopper taps Skip (always visible). */
  onSkip: () => void
  /** Optional V2 3D model renderer forwarded into HoldItUpToTheLight. */
  renderModelViewer?: (args: {
    modelGlbUrl: string
    posterUrl?: string | null
    title: string
    lightPreset: BtvLightPreset
    stillMode: boolean
  }) => React.ReactNode
}

function stationMatchesProduct(station: BtvBoutiqueStation, product: BtvSceneProduct): boolean {
  const hay = (product.category + ' ' + product.title).toLowerCase()
  return station.categoryMatches.some(token => new RegExp('(^|[^a-z])' + token).test(hay))
}

export default function StepInsideBeyondTheVeil({
  products,
  initialStationId = 'welcome',
  assetBasePath = '/community/scenes/beyond-the-veil',
  wishlistIds = [],
  onSelectCategory,
  onSelectProduct,
  onToggleWishlist,
  onSkip,
  renderModelViewer,
}: StepInsideBeyondTheVeilProps) {
  const [stationIdx, setStationIdx] = useState(() => {
    const found = BTV_BOUTIQUE_STATIONS.findIndex(s => s.id === initialStationId)
    return found >= 0 ? found : 0
  })
  const [activeShelfId, setActiveShelfId] = useState<string | null>(null)
  const [inspectProduct, setInspectProduct] = useState<BtvSceneProduct | null>(null)
  const [soundOn, setSoundOn] = useState(false)
  const [stillMode, setStillMode] = useState(false)
  const [saveDataMode, setSaveDataMode] = useState(false)
  const [preferencesChecked, setPreferencesChecked] = useState(false)
  const [videoReady, setVideoReady] = useState(false)
  const [videoVisible, setVideoVisible] = useState(false)
  const [gliding, setGliding] = useState(false)
  const [touring, setTouring] = useState(false)
  const [lookOffset, setLookOffset] = useState({ x: 0, y: 0 })

  const videoRef = useRef<HTMLVideoElement | null>(null)
  const glideRafRef = useRef<number | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const dragStartXRef = useRef<number | null>(null)
  const dragLastXRef = useRef<number | null>(null)
  const videoVisibleRef = useRef(false)
  const touringRef = useRef(false)

  const station = BTV_BOUTIQUE_STATIONS[stationIdx]

  useEffect(() => {
    videoVisibleRef.current = videoVisible
  }, [videoVisible])

  useEffect(() => {
    touringRef.current = touring
  }, [touring])

  useEffect(() => {
    return () => {
      if (glideRafRef.current !== null) window.cancelAnimationFrame(glideRafRef.current)
      if (audioCtxRef.current) void audioCtxRef.current.close()
    }
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const nav = navigator as Navigator & {
      connection?: {
        saveData?: boolean
        addEventListener?: (type: string, listener: () => void) => void
        removeEventListener?: (type: string, listener: () => void) => void
      }
    }
    const connection = nav.connection
    const updateData = () => setSaveDataMode(Boolean(connection?.saveData))
    updateData()
    connection?.addEventListener?.('change', updateData)
    const media = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null
    const update = () => setStillMode(Boolean(media?.matches))
    update()
    media?.addEventListener('change', update)
    setPreferencesChecked(true)
    return () => {
      connection?.removeEventListener?.('change', updateData)
      media?.removeEventListener('change', update)
    }
  }, [])

  const stopGlide = useCallback(() => {
    if (glideRafRef.current !== null) {
      window.cancelAnimationFrame(glideRafRef.current)
      glideRafRef.current = null
    }
    setGliding(false)
  }, [])

  const stopTour = useCallback(() => {
    setTouring(false)
    if (videoRef.current) videoRef.current.pause()
  }, [])

  useEffect(() => {
    if (stillMode || saveDataMode) {
      stopTour()
      stopGlide()
      setVideoVisible(false)
      setVideoReady(false)
    }
  }, [stillMode, saveDataMode, stopTour, stopGlide])

  const playTone = useCallback(
    (kind: 'bell' | 'step') => {
      if (!soundOn || typeof window === 'undefined') return
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctx) return
      if (!audioCtxRef.current) audioCtxRef.current = new Ctx()
      const ctx = audioCtxRef.current
      if (ctx.state === 'suspended') {
        void ctx.resume()
      }
      const now = ctx.currentTime
      if (kind === 'bell') {
        ;[880, 1324, 1768].forEach((freq, i) => {
          const osc = ctx.createOscillator()
          const gain = ctx.createGain()
          osc.type = 'sine'
          osc.frequency.setValueAtTime(freq, now + i * 0.03)
          gain.gain.setValueAtTime(0.0001, now)
          gain.gain.exponentialRampToValueAtTime(0.04 / (i + 1), now + 0.02 + i * 0.03)
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.25)
          osc.connect(gain)
          gain.connect(ctx.destination)
          osc.start(now + i * 0.03)
          osc.stop(now + 1.3)
        })
      } else {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'triangle'
        osc.frequency.setValueAtTime(118, now)
        osc.frequency.exponentialRampToValueAtTime(64, now + 0.14)
        gain.gain.setValueAtTime(0.0001, now)
        gain.gain.exponentialRampToValueAtTime(0.03, now + 0.02)
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18)
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start(now)
        osc.stop(now + 0.2)
      }
    },
    [soundOn],
  )

  const glideVideoTo = useCallback(
    (targetTime: number | null) => {
      stopGlide()
      const vid = videoRef.current
      if (stillMode || saveDataMode || !videoReady || !vid || targetTime === null) {
        setVideoVisible(false)
        return
      }
      const wasVisible = videoVisibleRef.current
      vid.pause()
      setVideoVisible(true)
      if (!wasVisible) {
        try {
          vid.currentTime = targetTime
        } catch {
          // Ignore seek errors before metadata settles
        }
        return
      }
      const fromTime = vid.currentTime
      const dist = Math.abs(targetTime - fromTime)
      if (dist < 0.25) {
        try {
          vid.currentTime = targetTime
        } catch {
          // Ignore seek error
        }
        return
      }
      setGliding(true)
      const durMs = Math.min(1350, Math.max(460, dist * 165))
      const startMs = performance.now()
      const tick = (now: number) => {
        const p = Math.min(1, (now - startMs) / durMs)
        const ease = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2
        try {
          vid.currentTime = fromTime + (targetTime - fromTime) * ease
        } catch {
          // Ignore transient seek frame error
        }
        if (p < 1) {
          glideRafRef.current = window.requestAnimationFrame(tick)
        } else {
          glideRafRef.current = null
          setGliding(false)
        }
      }
      glideRafRef.current = window.requestAnimationFrame(tick)
    },
    [stillMode, saveDataMode, videoReady, stopGlide],
  )

  const goToStation = useCallback(
    (next: number) => {
      stopTour()
      const nextIdx = (next + BTV_BOUTIQUE_STATIONS.length) % BTV_BOUTIQUE_STATIONS.length
      setStationIdx(nextIdx)
      setLookOffset({ x: 0, y: 0 })
      playTone('step')
      glideVideoTo(BTV_BOUTIQUE_STATIONS[nextIdx].videoTime)
    },
    [playTone, stopTour, glideVideoTo],
  )

  const toggleTour = useCallback(() => {
    if (touring) {
      stopTour()
      return
    }
    const vid = videoRef.current
    if (stillMode || saveDataMode || !videoReady || !vid) {
      goToStation(stationIdx + 1)
      return
    }
    stopGlide()
    setTouring(true)
    setVideoVisible(true)
    if (stationIdx === 0) {
      setStationIdx(1)
      try {
        vid.currentTime = 0.2
      } catch {
        // Ignore seek error
      }
    } else if (vid.duration && vid.currentTime >= vid.duration - 0.6) {
      try {
        vid.currentTime = 0.2
      } catch {
        // Ignore seek error
      }
    }
    vid.playbackRate = 0.72
    void vid.play().catch(() => stopTour())
  }, [touring, stopTour, stillMode, saveDataMode, videoReady, goToStation, stationIdx, stopGlide])

  const handleVideoTimeUpdate = () => {
    if (!touringRef.current || !videoRef.current) return
    const t = videoRef.current.currentTime
    let best = 1
    let bestDiff = 999
    BTV_BOUTIQUE_STATIONS.forEach((s, i) => {
      if (s.videoTime !== null) {
        const d = Math.abs(t - s.videoTime)
        if (d < bestDiff) {
          bestDiff = d
          best = i
        }
      }
    })
    setStationIdx(prev => (prev === best ? prev : best))
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (inspectProduct) return
      if (e.key === 'Escape') {
        if (activeShelfId) setActiveShelfId(null)
        else onSkip()
      } else if (!activeShelfId) {
        if (e.key === 'ArrowRight') goToStation(stationIdx + 1)
        if (e.key === 'ArrowLeft') goToStation(stationIdx - 1)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [activeShelfId, inspectProduct, goToStation, stationIdx, onSkip])

  const activeShelfStation = useMemo(
    () => BTV_BOUTIQUE_STATIONS.find(s => s.shelfId === activeShelfId) ?? null,
    [activeShelfId],
  )

  const shelfProducts = useMemo(() => {
    if (!activeShelfStation) return []
    const matched = products.filter(p => stationMatchesProduct(activeShelfStation, p))
    return matched.length > 0 ? matched : products.slice(0, 6)
  }, [activeShelfStation, products])

  const handleRoomPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragStartXRef.current = e.clientX
    dragLastXRef.current = e.clientX
  }

  const handleRoomPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!stillMode && !videoVisible) {
      const rect = e.currentTarget.getBoundingClientRect()
      const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2
      const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2
      setLookOffset({ x: -nx * 10, y: -ny * 6 })
    }
    if (dragStartXRef.current !== null) {
      dragLastXRef.current = e.clientX
    }
  }

  const handleRoomPointerUp = () => {
    if (dragStartXRef.current !== null && dragLastXRef.current !== null) {
      const dx = dragLastXRef.current - dragStartXRef.current
      if (Math.abs(dx) > 48) {
        goToStation(stationIdx + (dx < 0 ? 1 : -1))
      }
    }
    dragStartXRef.current = null
    dragLastXRef.current = null
  }

  const allowVideo = preferencesChecked && !stillMode && !saveDataMode

  return (
    <div
      className={'btv-walk-root' + (stillMode ? ' is-still' : '')}
      role="dialog"
      aria-modal="true"
      aria-label="Step Inside Beyond the Veil"
    >
      <div
        className="btv-room-layer"
        onPointerDown={handleRoomPointerDown}
        onPointerMove={handleRoomPointerMove}
        onPointerUp={handleRoomPointerUp}
      >
        {BTV_BOUTIQUE_STATIONS.map((st, idx) => {
          const isActive = idx === stationIdx
          return (
            <div key={st.id} className={'btv-slide' + (isActive ? ' is-active' : '')}>
              <picture>
                <source
                  type="image/webp"
                  srcSet={`${assetBasePath}/${st.assetSlug}-640.webp 640w, ${assetBasePath}/${st.assetSlug}.webp 1080w`}
                  sizes="(max-width: 640px) 100vw, 480px"
                />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`${assetBasePath}/${st.assetSlug}.webp`}
                  alt={st.title}
                  draggable={false}
                  loading={idx <= 1 ? 'eager' : 'lazy'}
                  style={
                    isActive && !stillMode && !videoVisible
                      ? {
                          transform: `translate3d(${lookOffset.x.toFixed(1)}px, ${lookOffset.y.toFixed(1)}px, 0)`,
                        }
                      : undefined
                  }
                />
              </picture>
            </div>
          )
        })}

        {allowVideo && (
          <video
            ref={videoRef}
            className={'btv-walk-video' + (videoVisible ? ' is-visible' : '')}
            src={`${assetBasePath}/boutique-walkthrough.mp4`}
            poster={`${assetBasePath}/station-00-welcome-640.webp`}
            muted
            playsInline
            preload="metadata"
            aria-hidden="true"
            onLoadedMetadata={() => setVideoReady(true)}
            onLoadedData={() => setVideoReady(true)}
            onTimeUpdate={handleVideoTimeUpdate}
            onEnded={() => {
              stopTour()
              setStationIdx(BTV_BOUTIQUE_STATIONS.length - 1)
            }}
          />
        )}

        <div className="btv-vignette" aria-hidden="true" />
      </div>

      <header className="btv-topbar">
        <SceneBackLink />
        <div className="btv-brand-pill">
          <strong>Beyond the Veil</strong>
          <span>101 Main St, Horton</span>
        </div>
        <div className="btv-top-actions">
          <button
            type="button"
            className={'btv-chip-btn' + (soundOn ? ' is-on' : '')}
            aria-pressed={soundOn}
            onClick={() => {
              setSoundOn(prev => {
                const next = !prev
                if (next) {
                  setTimeout(() => playTone('bell'), 20)
                }
                return next
              })
            }}
          >
            {soundOn ? 'Sound: On' : 'Sound: Off'}
          </button>
          <button
            type="button"
            className={'btv-chip-btn' + (stillMode ? ' is-on' : '')}
            aria-pressed={stillMode}
            onClick={() =>
              setStillMode(
                v =>
                  (typeof window !== 'undefined' &&
                    window.matchMedia('(prefers-reduced-motion: reduce)').matches) ||
                  !v,
              )
            }
          >
            {stillMode ? 'Still: On' : 'Still'}
          </button>
          <button type="button" className="btv-chip-btn btv-skip" onClick={onSkip}>
            Skip
          </button>
        </div>
      </header>

      <div className={'btv-pins-layer' + (gliding ? ' is-gliding' : '')}>
        {station.hotspots.map(h => (
          <button
            key={station.id + '-' + h.label}
            type="button"
            className="btv-pin"
            style={{ left: `${h.x}%`, top: `${h.y}%` }}
            onClick={() => {
              stopTour()
              if (h.action === 'station') {
                const targetIdx = BTV_BOUTIQUE_STATIONS.findIndex(s => s.id === h.target)
                if (targetIdx >= 0) goToStation(targetIdx)
              } else {
                playTone('step')
                setActiveShelfId(h.target)
              }
            }}
          >
            <span className="btv-pin-dot" aria-hidden="true" />
            <span>{h.label}</span>
          </button>
        ))}
      </div>

      <button
        type="button"
        className="btv-turn-btn btv-turn-prev"
        aria-label="Turn left around the shoppe"
        onClick={() => goToStation(stationIdx - 1)}
      >
        &#8249;
      </button>
      <button
        type="button"
        className="btv-turn-btn btv-turn-next"
        aria-label="Turn right around the shoppe"
        onClick={() => goToStation(stationIdx + 1)}
      >
        &#8250;
      </button>

      <section className="btv-bottom" aria-live="polite">
        <div className="btv-station-card">
          <div className="btv-kicker-row">
            <p className="btv-station-kicker">
              {stationIdx + 1} of {BTV_BOUTIQUE_STATIONS.length} · {station.label}
            </p>
            {(touring || gliding) && (
              <span className="btv-walk-status">
                {touring ? 'We are walking through the room.' : 'We are turning to another corner.'}
              </span>
            )}
          </div>
          <h2 className="btv-station-title">{station.title}</h2>
          <p className="btv-station-caption">{station.caption}</p>
          <div className="btv-station-cta-row">
            <button
              type="button"
              className="btv-primary-btn"
              onClick={() => {
                stopTour()
                playTone('step')
                setActiveShelfId(station.shelfId)
              }}
            >
              Browse {station.categoryLabel.toLowerCase()}
            </button>
            <button
              type="button"
              className={'btv-secondary-btn' + (touring ? ' is-on' : '')}
              onClick={toggleTour}
            >
              {touring ? 'Pause walk' : allowVideo && videoReady ? 'Walk the room' : 'Next corner'}
            </button>
          </div>
        </div>

        <nav className="btv-room-strip" aria-label="Areas of Beyond the Veil">
          {BTV_BOUTIQUE_STATIONS.map((st, idx) => (
            <button
              key={st.id}
              type="button"
              className={'btv-room-tab' + (idx === stationIdx ? ' is-active' : '')}
              onClick={() => goToStation(idx)}
            >
              {st.label}
            </button>
          ))}
        </nav>
      </section>

      <div
        className={'btv-drawer-backdrop' + (activeShelfStation ? ' is-open' : '')}
        onClick={() => setActiveShelfId(null)}
        aria-hidden={!activeShelfStation}
      />
      <section
        className={'btv-drawer' + (activeShelfStation ? ' is-open' : '')}
        role="dialog"
        aria-modal="true"
        aria-label={activeShelfStation ? activeShelfStation.categoryLabel : 'Shelf'}
      >
        <div className="btv-drawer-handle" />
        {activeShelfStation && (
          <>
            <div className="btv-drawer-head">
              <div>
                <h3>{activeShelfStation.categoryLabel}</h3>
                <p>{activeShelfStation.caption}</p>
              </div>
              <button
                type="button"
                className="btv-chip-btn"
                onClick={() => setActiveShelfId(null)}
              >
                Close
              </button>
            </div>

            <div className="btv-drawer-body">
              {shelfProducts.map(p => (
                <article key={p.id} className="btv-item-card">
                  <button
                    type="button"
                    className="btv-item-thumb"
                    aria-label={'Hold ' + p.title + ' up to the light'}
                    onClick={() => setInspectProduct(p)}
                  >
                    {p.photos[0] ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img src={p.photos[0]} alt={p.title} loading="lazy" />
                    ) : (
                      <span className="btv-thumb-empty">Photo coming soon</span>
                    )}
                  </button>
                  <div className="btv-item-info">
                    <h4 className="btv-item-title">{p.title}</h4>
                    <span className="btv-item-meta">{p.makerName || 'Beyond the Veil'}</span>
                    <span className="btv-item-price">{formatBtvScenePrice(p)}</span>
                    <a className="btv-scene-product-link" href={'/beyond-the-veil/p/' + encodeURIComponent(p.slug)}>
                      View product page
                    </a>
                    <button
                      type="button"
                      className="btv-hold-btn"
                      onClick={() => setInspectProduct(p)}
                    >
                      Hold up to light
                    </button>
                  </div>
                </article>
              ))}
            </div>

            <div className="btv-drawer-foot">
              <button
                type="button"
                className="btv-primary-btn"
                onClick={() => {
                  const cat = activeShelfStation.categoryLabel
                  const stId = activeShelfStation.id
                  setActiveShelfId(null)
                  if (onSelectCategory) onSelectCategory(cat, stId)
                  else onSkip()
                }}
              >
                Browse all of the shop shelves
              </button>
            </div>
          </>
        )}
      </section>

      {inspectProduct && (
        <HoldItUpToTheLight
          product={inspectProduct}
          initialStillMode={stillMode}
          savedInWishlist={wishlistIds.includes(inspectProduct.id)}
          renderModelViewer={renderModelViewer}
          onInquireOrReserve={onSelectProduct}
          onToggleWishlist={onToggleWishlist}
          onClose={() => setInspectProduct(null)}
        />
      )}
    </div>
  )
}

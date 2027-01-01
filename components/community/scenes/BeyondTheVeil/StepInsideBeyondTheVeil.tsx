'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import HoldItUpToTheLight from './HoldItUpToTheLight'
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
  /** Public base directory where optimized boutique WebP assets live. */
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
  const [lookOffset, setLookOffset] = useState({ x: 0, y: 0 })

  const audioCtxRef = useRef<AudioContext | null>(null)
  const dragStartXRef = useRef<number | null>(null)
  const dragLastXRef = useRef<number | null>(null)

  const station = BTV_BOUTIQUE_STATIONS[stationIdx]

  useEffect(() => {
    return () => {
      if (audioCtxRef.current) void audioCtxRef.current.close()
    }
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setStillMode(media.matches)
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])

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

  const goToStation = useCallback(
    (next: number) => {
      setStationIdx((next + BTV_BOUTIQUE_STATIONS.length) % BTV_BOUTIQUE_STATIONS.length)
      setLookOffset({ x: 0, y: 0 })
      playTone('step')
    },
    [playTone],
  )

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
    if (!stillMode) {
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
                    isActive && !stillMode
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
            onClick={() => setStillMode(v => window.matchMedia('(prefers-reduced-motion: reduce)').matches || !v)}
          >
            {stillMode ? 'Still: On' : 'Still'}
          </button>
          <button type="button" className="btv-chip-btn btv-skip" onClick={onSkip}>
            Skip
          </button>
        </div>
      </header>

      <div className="btv-pins-layer">
        {station.hotspots.map(h => (
          <button
            key={station.id + '-' + h.label}
            type="button"
            className="btv-pin"
            style={{ left: `${h.x}%`, top: `${h.y}%` }}
            onClick={() => {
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
          <p className="btv-station-kicker">
            {stationIdx + 1} of {BTV_BOUTIQUE_STATIONS.length} · {station.label}
          </p>
          <h2 className="btv-station-title">{station.title}</h2>
          <p className="btv-station-caption">{station.caption}</p>
          <div className="btv-station-cta-row">
            <button
              type="button"
              className="btv-primary-btn"
              onClick={() => {
                playTone('step')
                setActiveShelfId(station.shelfId)
              }}
            >
              Browse {station.categoryLabel.toLowerCase()}
            </button>
            <button
              type="button"
              className="btv-secondary-btn"
              onClick={() => goToStation(stationIdx + 1)}
            >
              Next corner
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

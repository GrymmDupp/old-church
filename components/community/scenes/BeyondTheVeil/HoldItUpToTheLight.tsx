'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import { formatBtvScenePrice, type BtvSceneProduct } from './types'
import SceneBackLink from '@/components/beyond-the-veil/SceneBackLink'
import './scene.css'

export interface HoldItUpToTheLightProps {
  product: BtvSceneProduct
  initialPhotoIndex?: number
  savedInWishlist?: boolean
  /** Optional V2 3D renderer hook when product.modelGlbUrl is present. */
  renderModelViewer?: (args: {
    modelGlbUrl: string
    posterUrl?: string | null
    title: string
  }) => React.ReactNode
  onInquireOrReserve?: (product: BtvSceneProduct) => void
  onToggleWishlist?: (product: BtvSceneProduct) => void
  onClose: () => void
  /** Products available to compare on the private preview page. */
  previewChoices?: BtvSceneProduct[]
}

export default function HoldItUpToTheLight(props: HoldItUpToTheLightProps) {
  const [selected, setSelected] = useState(props.product)
  return <HoldItUpViewer key={selected.id} {...props} product={selected} onChoose={setSelected} />
}

function HoldItUpViewer({
  product,
  initialPhotoIndex = 0,
  savedInWishlist = false,
  renderModelViewer,
  onInquireOrReserve,
  onToggleWishlist,
  onClose,
  previewChoices,
  onChoose,
}: HoldItUpToTheLightProps & { onChoose: (product: BtvSceneProduct) => void }) {
  const photos = product.photos.length > 0 ? product.photos : []
  const [photoIdx, setPhotoIdx] = useState(() =>
    photos.length > 0 ? Math.min(Math.max(0, initialPhotoIndex), photos.length - 1) : 0,
  )
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [tilt, setTilt] = useState({ x: 0, y: 0 })
  const [candleOn, setCandleOn] = useState(true)
  const [stillMode, setStillMode] = useState(false)
  const [compactSheet, setCompactSheet] = useState(false)
  const [mode3d, setMode3d] = useState(false)

  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map())
  const pinchDistRef = useRef<number | null>(null)
  const lastSingleRef = useRef<{ x: number; y: number } | null>(null)
  const swipeStartRef = useRef<{ x: number; t: number } | null>(null)
  const lastTapRef = useRef(0)

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setStillMode(media.matches)
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (photos.length > 1 && !mode3d) {
        if (e.key === 'ArrowRight') setPhotoIdx(i => (i + 1) % photos.length)
        if (e.key === 'ArrowLeft') setPhotoIdx(i => (i - 1 + photos.length) % photos.length)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, photos.length, mode3d])

  const resetView = useCallback(() => {
    setZoom(1)
    setPan({ x: 0, y: 0 })
    setTilt({ x: 0, y: 0 })
  }, [])

  const selectPhoto = useCallback(
    (next: number) => {
      if (photos.length === 0) return
      setPhotoIdx((next + photos.length) % photos.length)
      resetView()
    },
    [photos.length, resetView],
  )

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (mode3d) return
    const map = pointersRef.current
    map.set(e.pointerId, { x: e.clientX, y: e.clientY })
    e.currentTarget.setPointerCapture(e.pointerId)

    if (map.size === 1) {
      const now = Date.now()
      if (now - lastTapRef.current < 280) {
        setZoom(z => {
          const next = z > 1.2 ? 1 : 2.2
          if (next === 1) setPan({ x: 0, y: 0 })
          return next
        })
        lastTapRef.current = 0
      } else {
        lastTapRef.current = now
      }
      lastSingleRef.current = { x: e.clientX, y: e.clientY }
      swipeStartRef.current = { x: e.clientX, t: now }
      pinchDistRef.current = null
    } else if (map.size === 2) {
      const pts = Array.from(map.values())
      pinchDistRef.current = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)
      lastSingleRef.current = null
    }
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const map = pointersRef.current
    if (!map.has(e.pointerId) || mode3d) return
    map.set(e.pointerId, { x: e.clientX, y: e.clientY })

    if (map.size === 2 && pinchDistRef.current) {
      const pts = Array.from(map.values())
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)
      const ratio = dist / pinchDistRef.current
      pinchDistRef.current = dist
      setZoom(prev => {
        const next = Math.max(1, Math.min(3.2, prev * ratio))
        if (next <= 1.03) setPan({ x: 0, y: 0 })
        return next
      })
      return
    }

    if (map.size === 1 && lastSingleRef.current) {
      const dx = e.clientX - lastSingleRef.current.x
      const dy = e.clientY - lastSingleRef.current.y
      lastSingleRef.current = { x: e.clientX, y: e.clientY }

      if (zoom > 1.06) {
        const limit = 160 * (zoom - 0.8)
        setPan(p => ({
          x: Math.max(-limit, Math.min(limit, p.x + dx)),
          y: Math.max(-limit, Math.min(limit, p.y + dy)),
        }))
      } else {
        setTilt(t => ({
          x: Math.max(-13, Math.min(13, t.x - dy * 0.16)),
          y: Math.max(-18, Math.min(18, t.y + dx * 0.19)),
        }))
      }
    }
  }

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const map = pointersRef.current
    if (map.size === 1 && swipeStartRef.current && zoom <= 1.06 && photos.length > 1) {
      const dx = e.clientX - swipeStartRef.current.x
      const dt = Date.now() - swipeStartRef.current.t
      if (dt < 320 && Math.abs(dx) > 65) {
        selectPhoto(photoIdx + (dx < 0 ? 1 : -1))
      }
    }
    map.delete(e.pointerId)
    if (map.size < 2) pinchDistRef.current = null
    if (map.size === 0) {
      lastSingleRef.current = null
      swipeStartRef.current = null
      if (zoom <= 1.06) {
        setTilt(t => ({ x: t.x * 0.35, y: t.y * 0.35 }))
      }
    }
  }

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (mode3d) return
    setZoom(prev => {
      const next = Math.max(1, Math.min(3.2, prev + (e.deltaY < 0 ? 0.22 : -0.22)))
      if (next <= 1.03) setPan({ x: 0, y: 0 })
      return next
    })
  }

  const rx = stillMode ? 0 : tilt.x
  const ry = stillMode ? 0 : tilt.y
  const gx = 50 + ry * 2.5
  const gy = 44 - rx * 2.5
  const has3dModel = Boolean(product.modelGlbUrl)
  const priceLabel = formatBtvScenePrice(product)

  return (
    <div
      className={'btv-light-root' + (stillMode ? ' is-still' : '')}
      role="dialog"
      aria-modal="true"
      aria-label={'Hold ' + product.title + ' up to the light'}
    >
      <header className="btv-light-head">
        <SceneBackLink />
        <div className="btv-brand-pill">
          <strong>Hold It Up to the Light</strong>
          <span>Beyond the Veil · 101 Main St</span>
        </div>
        <div className="btv-top-actions">
          <button
            type="button"
            className={'btv-chip-btn' + (candleOn ? ' is-on' : '')}
            aria-pressed={candleOn}
            onClick={() => setCandleOn(v => !v)}
          >
            Candlelight
          </button>
          {has3dModel && (
            <button
              type="button"
              className={'btv-chip-btn' + (mode3d ? ' is-on' : '')}
              aria-pressed={mode3d}
              onClick={() => setMode3d(v => !v)}
            >
              {mode3d ? 'Photos' : '3D Turn'}
            </button>
          )}
          <button
            type="button"
            className={'btv-chip-btn' + (stillMode ? ' is-on' : '')}
            aria-pressed={stillMode}
            onClick={() => setStillMode(v => window.matchMedia('(prefers-reduced-motion: reduce)').matches || !v)}
          >
            {stillMode ? 'Still: On' : 'Still'}
          </button>
          <button type="button" className="btv-chip-btn btv-skip" onClick={onClose}>
            Skip
          </button>
        </div>
      </header>

      <div
        className="btv-light-stage"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onWheel={handleWheel}
      >
        <div
          className={
            'btv-candle-aura btv-tint-' + (product.glowTint || 'amber') + (candleOn ? '' : ' is-dim')
          }
          aria-hidden="true"
        />
        <div className={'btv-candle-flame' + (candleOn ? '' : ' is-dim')} aria-hidden="true" />

        {!mode3d && photos.length > 1 && (
          <>
            <button
              type="button"
              className="btv-turn-btn btv-turn-prev"
              aria-label="Previous photo"
              onClick={() => selectPhoto(photoIdx - 1)}
            >
              &#8249;
            </button>
            <button
              type="button"
              className="btv-turn-btn btv-turn-next"
              aria-label="Next photo"
              onClick={() => selectPhoto(photoIdx + 1)}
            >
              &#8250;
            </button>
          </>
        )}

        {mode3d && product.modelGlbUrl ? (
          <div className="btv-3d-host">
            {renderModelViewer ? (
              renderModelViewer({
                modelGlbUrl: product.modelGlbUrl,
                posterUrl: product.modelPosterUrl ?? photos[0] ?? null,
                title: product.title,
              })
            ) : (
              <div className="btv-3d-fallback">
                <p>3D model ready: {product.title}</p>
                <button type="button" className="btv-chip-btn is-on" onClick={() => setMode3d(false)}>
                  Return to photos
                </button>
              </div>
            )}
          </div>
        ) : photos.length > 0 ? (
          <div
            className="btv-light-card"
            style={{
              transform: `translate3d(${pan.x.toFixed(1)}px, ${pan.y.toFixed(1)}px, 0) scale(${zoom.toFixed(2)}) rotateX(${rx.toFixed(1)}deg) rotateY(${ry.toFixed(1)}deg)`,
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photos[photoIdx]} alt={product.title} draggable={false} />
            <div
              className="btv-light-sheen"
              aria-hidden="true"
              style={{
                opacity: candleOn ? 0.85 : 0.14,
                background: `radial-gradient(circle at ${gx.toFixed(0)}% ${gy.toFixed(0)}%, rgba(255,228,176,0.40), rgba(255,196,120,0.09) 40%, transparent 70%)`,
              }}
            />
            <div className="btv-light-rim" aria-hidden="true" />
          </div>
        ) : (
          <div className="btv-3d-fallback">
            <p>The maker will share a photo of this piece soon.</p>
          </div>
        )}
      </div>

      {previewChoices && previewChoices.length > 1 && (
        <nav className="btv-preview-choices" aria-label="Choose a piece to look at">
          {previewChoices.map(choice => (
            <button
              key={choice.id}
              type="button"
              className={'btv-chip-btn' + (choice.id === product.id ? ' is-on' : '')}
              aria-pressed={choice.id === product.id}
              onClick={() => onChoose(choice)}
            >
              {choice.title}
            </button>
          ))}
        </nav>
      )}

      <section className={'btv-light-sheet' + (compactSheet ? ' is-compact' : '')}>
        <div className="btv-light-toolbar">
          <div className="btv-light-dots">
            {photos.length > 1 &&
              photos.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  className={'btv-light-dot' + (idx === photoIdx ? ' is-active' : '')}
                  aria-label={'Photo ' + (idx + 1) + ' of ' + photos.length}
                  onClick={() => selectPhoto(idx)}
                />
              ))}
          </div>
          <div className="btv-zoom-group">
            <button
              type="button"
              className="btv-chip-btn"
              aria-label="Zoom out"
              onClick={() =>
                setZoom(z => {
                  const next = Math.max(1, +(z - 0.45).toFixed(2))
                  if (next <= 1.03) setPan({ x: 0, y: 0 })
                  return next
                })
              }
            >
              -
            </button>
            <button type="button" className="btv-chip-btn" onClick={resetView}>
              {zoom.toFixed(1)}x
            </button>
            <button
              type="button"
              className="btv-chip-btn"
              aria-label="Zoom in"
              onClick={() => setZoom(z => Math.min(3.2, +(z + 0.45).toFixed(2)))}
            >
              +
            </button>
            <button
              type="button"
              className="btv-chip-btn"
              aria-expanded={!compactSheet}
              onClick={() => setCompactSheet(v => !v)}
            >
              {compactSheet ? 'Details' : 'Hide'}
            </button>
          </div>
        </div>

        <p className="btv-hint-line">
          Drag the photo to turn it in the candlelight, or pinch and double-tap to zoom in.
        </p>

        <div className="btv-light-meta-head">
          <div>
            <h2>{product.title}</h2>
            <p className="btv-light-sub">
              {(product.makerName || 'Beyond the Veil') +
                ' · ' +
                product.category +
                (product.pricePending ? '' : ' · Reserve online and pick up at the shop')}
            </p>
          </div>
          <span className="btv-price-pill">{priceLabel}</span>
        </div>

        <div className="btv-station-cta-row btv-scene-links">
            <a
              className="btv-primary-btn btv-scene-open"
              href={'/beyond-the-veil/p/' + encodeURIComponent(product.slug)}
            >
              View product page
            </a>
            {onInquireOrReserve && (
              <button
                type="button"
                className="btv-primary-btn"
                onClick={() => onInquireOrReserve(product)}
              >
                {product.pricePending ? 'Ask about this piece' : 'Reserve at the shop'}
              </button>
            )}
            {onToggleWishlist && (
              <button
                type="button"
                className="btv-secondary-btn"
                onClick={() => onToggleWishlist(product)}
              >
                {savedInWishlist ? 'Saved in Wishlist' : 'Save to Wishlist'}
              </button>
            )}
          </div>
        {product.story && <p className="btv-light-story">{product.story}</p>}

      </section>
    </div>
  )
}

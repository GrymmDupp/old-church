'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { formatBtvScenePrice, type BtvSceneProduct } from './types'
import SceneBackLink from '@/components/beyond-the-veil/SceneBackLink'
import './scene.css'

export type BtvLightPreset = 'candle' | 'window' | 'moon'

export interface HoldItUpToTheLightProps {
  product: BtvSceneProduct
  initialPhotoIndex?: number
  savedInWishlist?: boolean
  /** Optional V2 3D renderer hook when product.modelGlbUrl is present. */
  renderModelViewer?: (args: {
    modelGlbUrl: string
    posterUrl?: string | null
    title: string
    lightPreset: BtvLightPreset
    stillMode: boolean
  }) => React.ReactNode
  onInquireOrReserve?: (product: BtvSceneProduct) => void
  onToggleWishlist?: (product: BtvSceneProduct) => void
  onClose: () => void
  /** Products available to compare on the private preview page. */
  previewChoices?: BtvSceneProduct[]
  initialStillMode?: boolean
}

function inferGlowTint(product: BtvSceneProduct): 'amber' | 'moonlight' | 'emerald' | 'violet' {
  if (product.glowTint) return product.glowTint
  const hay = (product.title + ' ' + product.category + ' ' + (product.story || '')).toLowerCase()
  if (hay.includes('uranium')) return 'emerald'
  if (hay.includes('moonstone') || hay.includes('amulet') || hay.includes('opalite')) return 'moonlight'
  if (hay.includes('lavender') || hay.includes('amethyst') || hay.includes('violet')) return 'violet'
  return 'amber'
}

const LIGHT_LABELS: Record<BtvLightPreset, string> = {
  candle: 'Candlelight',
  window: 'Window light',
  moon: 'Moonlight',
}

export default function HoldItUpToTheLight(props: HoldItUpToTheLightProps) {
  const [selected, setSelected] = useState(props.product)
  const [stillChoice, setStillChoice] = useState(Boolean(props.initialStillMode))
  return <HoldItUpViewer key={selected.id} {...props} initialStillMode={stillChoice} onStillChange={setStillChoice} product={selected} onChoose={setSelected} />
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
  initialStillMode = false,
  onStillChange,
}: HoldItUpToTheLightProps & { onChoose: (product: BtvSceneProduct) => void; onStillChange: (value: boolean) => void }) {
  const photos = product.photos.length > 0 ? product.photos : []
  const [photoIdx, setPhotoIdx] = useState(() =>
    photos.length > 0 ? Math.min(Math.max(0, initialPhotoIndex), photos.length - 1) : 0,
  )
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [displayTilt, setDisplayTilt] = useState({ x: 0, y: 0 })
  const [lightPreset, setLightPreset] = useState<BtvLightPreset>('candle')
  const [stillMode, setStillMode] = useState(initialStillMode)
  const [compactSheet, setCompactSheet] = useState(false)
  const [mode3d, setMode3d] = useState(false)

  const stageRef = useRef<HTMLDivElement | null>(null)
  const targetTiltRef = useRef({ x: 0, y: 0 })
  const currentTiltRef = useRef({ x: 0, y: 0 })
  const rafRef = useRef<number | null>(null)

  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map())
  const pinchDistRef = useRef<number | null>(null)
  const lastSingleRef = useRef<{ x: number; y: number } | null>(null)
  const swipeStartRef = useRef<{ x: number; t: number } | null>(null)
  const lastTapRef = useRef<{ t: number; x: number; y: number }>({ t: 0, x: 0, y: 0 })

  const pieceTint = useMemo(() => inferGlowTint(product), [product])

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => {
      setStillMode(media.matches)
      onStillChange(media.matches)
    }
    if (media.matches) update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])

  // Smooth spring-damped tilt physics (completely bypassed in Still / reduced-motion mode)
  const scheduleSpring = useCallback(() => {
    if (stillMode || rafRef.current !== null) return
    const step = () => {
      const cur = currentTiltRef.current
      const tgt = targetTiltRef.current
      const nx = cur.x + (tgt.x - cur.x) * 0.18
      const ny = cur.y + (tgt.y - cur.y) * 0.18
      currentTiltRef.current = { x: nx, y: ny }
      setDisplayTilt({ x: nx, y: ny })
      if (Math.abs(tgt.x - nx) > 0.06 || Math.abs(tgt.y - ny) > 0.06) {
        rafRef.current = window.requestAnimationFrame(step)
      } else {
        currentTiltRef.current = { x: tgt.x, y: tgt.y }
        setDisplayTilt({ x: tgt.x, y: tgt.y })
        rafRef.current = null
      }
    }
    rafRef.current = window.requestAnimationFrame(step)
  }, [stillMode])

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current)
    }
  }, [])

  useEffect(() => {
    if (stillMode) {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
      targetTiltRef.current = { x: 0, y: 0 }
      currentTiltRef.current = { x: 0, y: 0 }
      setDisplayTilt({ x: 0, y: 0 })
    }
  }, [stillMode])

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
    targetTiltRef.current = { x: 0, y: 0 }
    if (stillMode) {
      currentTiltRef.current = { x: 0, y: 0 }
      setDisplayTilt({ x: 0, y: 0 })
    } else {
      scheduleSpring()
    }
  }, [stillMode, scheduleSpring])

  const selectPhoto = useCallback(
    (next: number) => {
      if (photos.length === 0) return
      setPhotoIdx((next + photos.length) % photos.length)
      resetView()
    },
    [photos.length, resetView],
  )

  const cycleLightPreset = () => {
    setLightPreset(prev => (prev === 'candle' ? 'window' : prev === 'window' ? 'moon' : 'candle'))
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (mode3d) return
    const map = pointersRef.current
    map.set(e.pointerId, { x: e.clientX, y: e.clientY })
    e.currentTarget.setPointerCapture(e.pointerId)

    if (map.size === 1) {
      const now = Date.now()
      const prevTap = lastTapRef.current
      const tapDist = Math.hypot(e.clientX - prevTap.x, e.clientY - prevTap.y)
      if (now - prevTap.t < 290 && tapDist < 42) {
        if (zoom > 1.2) {
          resetView()
        } else {
          const rect = stageRef.current?.getBoundingClientRect()
          const targetZoom = 2.4
          if (rect) {
            const offsetX = (rect.left + rect.width / 2 - e.clientX) * 0.72
            const offsetY = (rect.top + rect.height / 2 - e.clientY) * 0.72
            const limit = 175
            setPan({
              x: Math.max(-limit, Math.min(limit, offsetX)),
              y: Math.max(-limit, Math.min(limit, offsetY)),
            })
          }
          targetTiltRef.current = { x: 0, y: 0 }
          if (!stillMode) scheduleSpring()
          setZoom(targetZoom)
        }
        lastTapRef.current = { t: 0, x: 0, y: 0 }
      } else {
        lastTapRef.current = { t: now, x: e.clientX, y: e.clientY }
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
        const next = Math.max(1, Math.min(3.5, prev * ratio))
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
        const limit = 165 * (zoom - 0.75)
        setPan(p => ({
          x: Math.max(-limit, Math.min(limit, p.x + dx)),
          y: Math.max(-limit, Math.min(limit, p.y + dy)),
        }))
      } else if (!stillMode) {
        targetTiltRef.current = {
          x: Math.max(-14, Math.min(14, targetTiltRef.current.x - dy * 0.17)),
          y: Math.max(-20, Math.min(20, targetTiltRef.current.y + dx * 0.2)),
        }
        scheduleSpring()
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
      if (zoom <= 1.06 && !stillMode) {
        targetTiltRef.current = {
          x: targetTiltRef.current.x * 0.25,
          y: targetTiltRef.current.y * 0.25,
        }
        scheduleSpring()
      }
    }
  }

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (mode3d) return
    setZoom(prev => {
      const next = Math.max(1, Math.min(3.5, prev + (e.deltaY < 0 ? 0.24 : -0.24)))
      if (next <= 1.03) setPan({ x: 0, y: 0 })
      return next
    })
  }

  const rx = stillMode ? 0 : displayTilt.x
  const ry = stillMode ? 0 : displayTilt.y
  const gx = Math.max(10, Math.min(90, 50 + ry * 2.3))
  const gy = Math.max(10, Math.min(90, 42 - rx * 2.4))
  const glintX = Math.max(8, Math.min(92, 50 + ry * 3.1))
  const glintY = Math.max(8, Math.min(92, 34 - rx * 3.1))
  const shadowX = (-ry * 1.15).toFixed(1)
  const shadowY = (26 + rx * 1.05).toFixed(1)

  const sheenBg =
    lightPreset === 'window'
      ? `radial-gradient(circle at ${gx.toFixed(0)}% ${gy.toFixed(0)}%, rgba(244,249,255,0.34), rgba(220,235,252,0.09) 42%, transparent 72%)`
      : lightPreset === 'moon'
        ? `radial-gradient(circle at ${gx.toFixed(0)}% ${gy.toFixed(0)}%, rgba(222,216,255,0.34), rgba(178,166,238,0.10) 42%, transparent 72%)`
        : `radial-gradient(circle at ${gx.toFixed(0)}% ${gy.toFixed(0)}%, rgba(255,224,166,0.42), rgba(255,186,102,0.11) 42%, transparent 72%)`

  const glintBg =
    lightPreset === 'window'
      ? `radial-gradient(circle at ${glintX.toFixed(0)}% ${glintY.toFixed(0)}%, rgba(255,255,255,0.28), transparent 28%)`
      : lightPreset === 'moon'
        ? `radial-gradient(circle at ${glintX.toFixed(0)}% ${glintY.toFixed(0)}%, rgba(238,234,255,0.30), transparent 28%)`
        : `radial-gradient(circle at ${glintX.toFixed(0)}% ${glintY.toFixed(0)}%, rgba(255,246,214,0.36), transparent 28%)`

  const rimColor =
    lightPreset === 'window'
      ? 'rgba(224, 236, 250, 0.28)'
      : lightPreset === 'moon'
        ? 'rgba(202, 194, 244, 0.28)'
        : 'rgba(242, 190, 114, 0.30)'

  const has3dModel = Boolean(product.modelGlbUrl)
  const priceLabel = formatBtvScenePrice(product)

  return (
    <div
      className={
        'btv-light-root btv-light-mode-' + lightPreset + (stillMode ? ' is-still' : '')
      }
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
            className="btv-chip-btn is-on"
            onClick={cycleLightPreset}
            title="Switch between candlelight, window light, and moonlight"
          >
            {LIGHT_LABELS[lightPreset]}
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
            onClick={() => {
              const next =
                (typeof window !== 'undefined' &&
                  window.matchMedia('(prefers-reduced-motion: reduce)').matches) ||
                !stillMode
              setStillMode(next)
              onStillChange(next)
            }}
          >
            {stillMode ? 'Still: On' : 'Still'}
          </button>
          <button type="button" className="btv-chip-btn btv-skip" onClick={onClose}>
            Skip
          </button>
        </div>
      </header>

      <div
        ref={stageRef}
        className="btv-light-stage"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onWheel={handleWheel}
      >
        <div
          className={
            'btv-candle-aura btv-tint-' +
            (lightPreset === 'candle' ? pieceTint : lightPreset)
          }
          style={
            !stillMode
              ? {
                  transform: `translate3d(${(ry * 1.4).toFixed(1)}px, ${(-rx * 1.1).toFixed(1)}px, 0)`,
                }
              : undefined
          }
          aria-hidden="true"
        />

        {lightPreset === 'candle' && !stillMode && (
          <div className="btv-light-embers" aria-hidden="true">
            <span className="btv-ember btv-ember-1" />
            <span className="btv-ember btv-ember-2" />
            <span className="btv-ember btv-ember-3" />
            <span className="btv-ember btv-ember-4" />
          </div>
        )}

        <div
          className={'btv-taper-prop' + (lightPreset === 'candle' ? '' : ' is-dim')}
          aria-hidden="true"
        >
          <span className="btv-candle-flame" />
          <span className="btv-candle-wick" />
          <span className="btv-candle-wax" />
        </div>

        {!mode3d && photos.length > 1 && (
          <>
            <span className="btv-photo-counter" aria-live="polite">
              {photoIdx + 1} / {photos.length}
            </span>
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
                lightPreset,
                stillMode,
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
              boxShadow: `${shadowX}px ${shadowY}px 64px rgba(0, 0, 0, 0.8), 0 0 0 1px ${rimColor}, 0 0 42px ${rimColor}`,
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photos[photoIdx]} alt={product.title} draggable={false} />
            <div
              className="btv-light-sheen"
              aria-hidden="true"
              style={{ background: sheenBg }}
            />
            <div
              className="btv-light-glint"
              aria-hidden="true"
              style={{ background: glintBg }}
            />
            <div
              className="btv-light-rim"
              aria-hidden="true"
              style={{ boxShadow: `inset 0 0 28px ${rimColor}` }}
            />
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
        {photos.length > 1 && !mode3d && (
          <div className="btv-thumb-strip" role="tablist" aria-label="Piece photos">
            {photos.map((src, idx) => (
              <button
                key={src + idx}
                type="button"
                role="tab"
                aria-selected={idx === photoIdx}
                className={'btv-mini-thumb' + (idx === photoIdx ? ' is-active' : '')}
                onClick={() => selectPhoto(idx)}
                aria-label={'Photo ' + (idx + 1) + ' of ' + photos.length}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt="" loading="lazy" />
              </button>
            ))}
          </div>
        )}

        <div className="btv-light-toolbar">
          <div className="btv-light-presets" role="group" aria-label="Lighting">
            {(['candle', 'window', 'moon'] as BtvLightPreset[]).map(preset => (
              <button
                key={preset}
                type="button"
                className={'btv-preset-pill' + (lightPreset === preset ? ' is-active' : '')}
                aria-pressed={lightPreset === preset}
                onClick={() => setLightPreset(preset)}
              >
                {preset === 'candle' ? 'Candle' : preset === 'window' ? 'Window' : 'Moon'}
              </button>
            ))}
          </div>
          <div className="btv-zoom-group">
            <button
              type="button"
              className="btv-chip-btn"
              aria-label="Zoom out"
              onClick={() =>
                setZoom(z => {
                  const next = Math.max(1, +(z - 0.5).toFixed(2))
                  if (next <= 1.03) setPan({ x: 0, y: 0 })
                  return next
                })
              }
            >
              -
            </button>
            <button type="button" className="btv-chip-btn" onClick={resetView} title="Reset turn and zoom">
              {zoom.toFixed(1)}x
            </button>
            <button
              type="button"
              className="btv-chip-btn"
              aria-label="Zoom in"
              onClick={() => setZoom(z => Math.min(3.5, +(z + 0.5).toFixed(2)))}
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
          Drag the photo to turn it, double-tap a spot to zoom in, or switch between candlelight, window light, and moonlight.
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

'use client'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

export type FlipFile = { key: string; label: string; href: string; kind: string; pageCount: number; pages: string[] }

type Props = { title: string; files: FlipFile[] }

// Views: desktop spreads are [cover], [2,3], [4,5] ... ; mobile shows one page per view.
function spreadsFor(n: number): [number | null, number | null][] {
  const out: [number | null, number | null][] = [[null, 0]]
  for (let i = 1; i < n; i += 2) out.push([i, i + 1 < n ? i + 1 : null])
  return out
}
const spreadOfPage = (p: number) => (p <= 0 ? 0 : Math.ceil(p / 2))

export default function Flipbook({ title, files }: Props) {
  const [fileKey, setFileKey] = useState(files[0]?.key)
  const file = files.find(f => f.key === fileKey) ?? files[0]
  const n = file.pages.length
  const [page, setPage] = useState(0) // left-most visible page index (0-based)
  const [mobile, setMobile] = useState(false)
  const [zoom, setZoom] = useState(1)
  const [thumbs, setThumbs] = useState(false)
  const [flip, setFlip] = useState<null | { dir: 1 | -1; from: number }>(null)
  const [full, setFull] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const touch = useRef<{ x: number; y: number; t: number } | null>(null)

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)')
    const on = () => setMobile(mq.matches)
    on(); mq.addEventListener('change', on)
    const fs = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', fs)
    return () => { mq.removeEventListener('change', on); document.removeEventListener('fullscreenchange', fs) }
  }, [])

  // Deep link ?file=<key>&page=<n>
  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    const fk = q.get('file'); if (fk && files.some(f => f.key === fk)) setFileKey(fk)
    const p = Number(q.get('page')); if (p >= 1) setPage(p - 1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const spreads = useMemo(() => spreadsFor(n), [n])
  const spread = mobile ? 0 : spreadOfPage(page)
  const lastSpread = spreads.length - 1

  const goTo = useCallback((target: number, dir?: 1 | -1) => {
    const t = Math.max(0, Math.min(n - 1, target))
    if (!mobile && dir && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setFlip({ dir, from: spreadOfPage(page) })
      window.setTimeout(() => setFlip(null), 650)
    }
    setPage(mobile ? t : (spreadOfPage(t) === 0 ? 0 : spreadOfPage(t) * 2 - 1))
  }, [mobile, n, page])

  const next = useCallback(() => {
    if (mobile) { if (page < n - 1) goTo(page + 1, 1) }
    else if (spread < lastSpread) goTo((spread + 1) * 2 - 1, 1)
  }, [mobile, page, n, spread, lastSpread, goTo])
  const prev = useCallback(() => {
    if (mobile) { if (page > 0) goTo(page - 1, -1) }
    else if (spread > 0) { const s = spread - 1; goTo(s === 0 ? 0 : s * 2 - 1, -1) }
  }, [mobile, page, spread, goTo])
  const first = useCallback(() => goTo(0), [goTo])
  const last = useCallback(() => goTo(n - 1), [goTo, n])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return
      if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); next() }
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); prev() }
      else if (e.key === 'Home') { e.preventDefault(); first() }
      else if (e.key === 'End') { e.preventDefault(); last() }
      else if (e.key === '+' || e.key === '=') setZoom(z => Math.min(3, +(z + 0.25).toFixed(2)))
      else if (e.key === '-') setZoom(z => Math.max(1, +(z - 0.25).toFixed(2)))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [next, prev, first, last])

  // Preload neighbours.
  useEffect(() => {
    for (const i of [page - 2, page - 1, page + 1, page + 2, page + 3]) if (i >= 0 && i < n) { const im = new Image(); im.src = file.pages[i] }
  }, [page, n, file])

  const toggleFull = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await rootRef.current?.requestFullscreen()
    } catch { /* fullscreen not available */ }
  }

  const onTouchStart = (e: React.TouchEvent) => { const t = e.touches[0]; touch.current = { x: t.clientX, y: t.clientY, t: Date.now() } }
  const onTouchEnd = (e: React.TouchEvent) => {
    const s = touch.current; touch.current = null
    if (!s || zoom > 1) return
    const t = e.changedTouches[0]
    const dx = t.clientX - s.x, dy = t.clientY - s.y
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.3) { if (dx < 0) next(); else prev() }
  }

  const switchFile = (k: string) => { setFileKey(k); setPage(0); setFlip(null) }

  const cur = spreads[spread] ?? [null, 0]
  const atStart = mobile ? page === 0 : spread === 0
  const atEnd = mobile ? page >= n - 1 : spread >= lastSpread
  const label = mobile ? 'Page ' + (page + 1) + ' of ' + n
    : spread === 0 ? 'Cover · page 1 of ' + n
    : cur[1] == null ? 'Page ' + (cur[0]! + 1) + ' of ' + n
    : 'Pages ' + (cur[0]! + 1) + '–' + (cur[1]! + 1) + ' of ' + n

  const PageImg = ({ i, side }: { i: number | null; side: 'left' | 'right' | 'single' }) => i == null
    ? <div className={'fb-page fb-blank fb-' + side} aria-hidden="true" />
    : <img className={'fb-page fb-' + side} src={file.pages[i]} alt={title + ', page ' + (i + 1)} draggable={false} decoding="async" />

  // Turning leaf: front shows the page being turned away, back shows the page revealed on the other side.
  let leaf: React.ReactNode = null
  if (flip && !mobile) {
    const from = spreads[flip.from]
    const to = spreads[flip.from + flip.dir] ?? from
    if (flip.dir === 1) {
      leaf = (
        <div className="fb-leaf fb-leaf-right fb-turn-next" key={'n' + flip.from}>
          <div className="fb-face fb-front">{from[1] != null ? <img src={file.pages[from[1]]} alt="" draggable={false} /> : null}</div>
          <div className="fb-face fb-back">{to[0] != null ? <img src={file.pages[to[0]]} alt="" draggable={false} /> : null}</div>
        </div>
      )
    } else {
      leaf = (
        <div className="fb-leaf fb-leaf-left fb-turn-prev" key={'p' + flip.from}>
          <div className="fb-face fb-front">{from[0] != null ? <img src={file.pages[from[0]]} alt="" draggable={false} /> : null}</div>
          <div className="fb-face fb-back">{to[1] != null ? <img src={file.pages[to[1]]} alt="" draggable={false} /> : null}</div>
        </div>
      )
    }
  }
  // While turning forward, the right half underneath already shows the destination's right page.
  const shown: [number | null, number | null] = flip && !mobile
    ? (flip.dir === 1 ? [spreads[flip.from][0], (spreads[flip.from + 1] ?? spreads[flip.from])[1]] : [(spreads[flip.from - 1] ?? spreads[flip.from])[0], spreads[flip.from][1]])
    : cur

  return (
    <div ref={rootRef} className={'fb-root' + (full ? ' fb-full' : '')}>
      <div className="fb-toolbar" role="toolbar" aria-label="Flipbook controls">
        {files.length > 1 ? (
          <label className="fb-files">Version{' '}
            <select value={file.key} onChange={e => switchFile(e.target.value)} aria-label="Choose which file to read">
              {files.map(f => <option key={f.key} value={f.key}>{f.label} · {f.pageCount} pages</option>)}
            </select>
          </label>
        ) : null}
        <button type="button" onClick={() => setThumbs(t => !t)} aria-pressed={thumbs}>Pages</button>
        <button type="button" onClick={() => setZoom(z => Math.max(1, +(z - 0.25).toFixed(2)))} disabled={zoom <= 1} aria-label="Zoom out">−</button>
        <span className="fb-zoom" aria-live="polite">{Math.round(zoom * 100)}%</span>
        <button type="button" onClick={() => setZoom(z => Math.min(3, +(z + 0.25).toFixed(2)))} disabled={zoom >= 3} aria-label="Zoom in">+</button>
        <button type="button" onClick={toggleFull}>{full ? 'Exit full screen' : 'Full screen'}</button>
        <a href={file.href} target="_blank" rel="noreferrer" className="fb-pdf">Open {file.kind === 'doc' ? 'Doc' : 'PDF'}</a>
      </div>

      <div className="fb-body">
        {thumbs ? (
          <nav className="fb-thumbs" aria-label="Page thumbnails">
            {file.pages.map((src, i) => (
              <button type="button" key={src} className={'fb-thumb' + ((mobile ? i === page : spreadOfPage(i) === spread) ? ' fb-thumb-on' : '')} onClick={() => { goTo(i); if (mobile) setThumbs(false) }} aria-label={'Go to page ' + (i + 1)}>
                <img src={src} alt="" loading="lazy" decoding="async" />
                <span>{i + 1}</span>
              </button>
            ))}
          </nav>
        ) : null}

        <div className="fb-stage" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
          <button type="button" className="fb-edge fb-edge-left" onClick={prev} disabled={atStart} aria-label="Previous page"><span>‹</span></button>
          <div className="fb-scroll">
            <div className="fb-zoomwrap" style={{ transform: 'scale(' + zoom + ')', width: (100 / zoom) + '%', height: (100 / zoom) + '%' }}
              onDoubleClick={() => setZoom(z => (z > 1 ? 1 : 2))}>
              {mobile ? (
                <div className="fb-book fb-book-single">
                  <PageImg i={page} side="single" />
                </div>
              ) : spread === 0 && !flip ? (
                <div className="fb-book fb-book-cover">
                  <PageImg i={0} side="single" />
                </div>
              ) : (
                <div className="fb-book fb-book-spread">
                  {flip && flip.from === 0 ? <div className="fb-page fb-blank fb-left" aria-hidden="true" /> : <PageImg i={shown[0]} side="left" />}
                  <PageImg i={shown[1]} side="right" />
                  <div className="fb-spine" aria-hidden="true" />
                  {leaf}
                </div>
              )}
            </div>
          </div>
          <button type="button" className="fb-edge fb-edge-right" onClick={next} disabled={atEnd} aria-label="Next page"><span>›</span></button>
        </div>
      </div>

      <div className="fb-controls">
        <button type="button" onClick={prev} disabled={atStart}>‹ Previous</button>
        <label className="fb-scrub">
          <input type="range" min={1} max={n} value={page + 1} onChange={e => goTo(Number(e.target.value) - 1)} aria-label="Jump to page" />
          <select value={page + 1} onChange={e => goTo(Number(e.target.value) - 1)} aria-label="Jump to page number">
            {file.pages.map((_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
          </select>
        </label>
        <span className="fb-label" aria-live="polite">{label}</span>
        <button type="button" onClick={next} disabled={atEnd}>Next ›</button>
      </div>
      <p className="fb-hint">Use the arrows, click the page edges, swipe, or press ← → (Home / End for the first and last page). Double-click or double-tap the page to zoom.</p>
    </div>
  )
}

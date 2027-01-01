'use client'

import { useEffect, useRef, useState } from 'react'
import type { LivingSkyData } from '@/lib/community/living-sky'
import './living-sky.css'

const STARS = [
  [8, 16], [18, 38], [27, 12], [36, 58], [44, 22], [52, 74], [61, 18], [69, 46],
  [77, 14], [86, 34], [92, 62], [14, 72], [31, 84], [58, 88], [73, 78], [84, 86],
  [22, 54], [48, 40], [66, 64], [90, 20],
]

function stillPreferred() {
  if (typeof window === 'undefined') return false
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return true
  return !!document.querySelector('[data-reduce-motion="true"]')
}

function drawMoon(canvas: HTMLCanvasElement, fraction: number, south: boolean, dim: number) {
  const size = canvas.width
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const img = ctx.createImageData(size, size)
  const data = img.data
  const r = size * 0.46
  const cx = size / 2
  const cy = size / 2
  const chi = fraction * Math.PI * 2
  let sx = Math.sin(chi)
  const sz = -Math.cos(chi)
  if (south) sx = -sx

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x + 0.5 - cx) / r
      const dy = (y + 0.5 - cy) / r
      const rr = dx * dx + dy * dy
      const i = (y * size + x) * 4
      if (rr > 1) {
        data[i + 3] = 0
        continue
      }
      const dz = Math.sqrt(Math.max(0, 1 - rr))
      const lit = dx * sx + dz * sz > 0
      const limb = Math.pow(dz, 0.35)
      const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453
      const grain = (n - Math.floor(n) - 0.5) * 16
      const crater = Math.sin(dx * 18 + dy * 7) * Math.cos(dy * 15 - dx * 4) * 10
      if (lit) {
        const base = 214 + grain + crater
        data[i] = Math.min(255, base * limb * dim + 18)
        data[i + 1] = Math.min(255, (base - 18) * limb * dim + 12)
        data[i + 2] = Math.min(255, (base - 28) * limb * dim + 16)
      } else {
        const base = 42 + grain * 0.3 + crater * 0.25
        data[i] = base + 18
        data[i + 1] = base + 8
        data[i + 2] = base + 16
      }
      const edge = rr > 0.92 ? (1 - rr) / 0.08 : 1
      data[i + 3] = Math.round(255 * Math.max(0, Math.min(1, edge)))
    }
  }
  ctx.putImageData(img, 0, 0)
}

function moonTop(altitude: number | null) {
  if (altitude == null) return null
  const clamped = Math.max(-8, Math.min(72, altitude))
  const t = (clamped + 8) / 80
  return 62 - t * 46
}

export default function LivingSky({
  sky,
  hemisphere,
  phase,
}: {
  sky: LivingSkyData
  hemisphere: 'north' | 'south'
  phase: string
}) {
  const root = useRef<HTMLDivElement>(null)
  const moon = useRef<HTMLCanvasElement>(null)
  const weather = useRef<HTMLCanvasElement>(null)
  const [still, setStill] = useState(true)

  const south = hemisphere === 'south'
  const dim = sky.mood === 'cloudy' || sky.mood === 'snow' || sky.mood === 'rain' ? 0.62 : sky.mood === 'partly' ? 0.86 : 1
  const top = moonTop(sky.altitude)

  useEffect(() => {
    const update = () => setStill(stillPreferred())
    update()
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    mq.addEventListener?.('change', update)
    const obs = new MutationObserver(update)
    const host = document.querySelector('[data-reduce-motion]')
    if (host) obs.observe(host, { attributes: true, attributeFilter: ['data-reduce-motion'] })
    return () => {
      mq.removeEventListener?.('change', update)
      obs.disconnect()
    }
  }, [])

  useEffect(() => {
    const canvas = moon.current
    if (!canvas) return
    const css = Math.min(220, canvas.clientWidth || 180)
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = Math.round(css * dpr)
    canvas.height = Math.round(css * dpr)
    drawMoon(canvas, sky.phaseFraction, south, dim)
  }, [sky.phaseFraction, south, dim])

  useEffect(() => {
    const canvas = weather.current
    const host = root.current
    if (!canvas || !host) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let raf = 0
    let running = false
    let visible = true
    const particles: { x: number; y: number; s: number; v: number; drift: number }[] = []
    const kind = sky.mood === 'snow' ? 'snow' : sky.mood === 'rain' ? 'rain' : null
    const count = kind === 'snow' ? 34 : kind === 'rain' ? 26 : 0

    const resize = () => {
      const rect = host.getBoundingClientRect()
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      canvas.width = Math.max(1, Math.round(rect.width * dpr))
      canvas.height = Math.max(1, Math.round(rect.height * dpr))
      canvas.style.width = rect.width + 'px'
      canvas.style.height = rect.height + 'px'
    }
    resize()

    const seed = () => {
      particles.length = 0
      for (let i = 0; i < count; i++) {
        particles.push({
          x: Math.random() * canvas.width,
          y: Math.random() * canvas.height,
          s: kind === 'snow' ? 1.2 + Math.random() * 1.8 : 0.8 + Math.random() * 0.6,
          v: kind === 'snow' ? 0.35 + Math.random() * 0.45 : 2.2 + Math.random() * 1.6,
          drift: (Math.random() - 0.5) * 0.6,
        })
      }
    }
    seed()

    const paint = (advance: boolean) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      if (!kind) return
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      for (const p of particles) {
        if (advance) {
          p.y += p.v * dpr
          p.x += p.drift * dpr
          if (p.y > canvas.height) { p.y = -4; p.x = Math.random() * canvas.width }
        }
        if (kind === 'snow') {
          ctx.fillStyle = 'rgba(252, 244, 243, 0.85)'
          ctx.beginPath()
          ctx.arc(p.x, p.y, p.s * dpr, 0, Math.PI * 2)
          ctx.fill()
        } else {
          ctx.strokeStyle = 'rgba(212, 196, 210, 0.7)'
          ctx.lineWidth = dpr
          ctx.beginPath()
          ctx.moveTo(p.x, p.y)
          ctx.lineTo(p.x - 1.2 * dpr, p.y + 8 * dpr)
          ctx.stroke()
        }
      }
    }

    const tick = () => {
      if (!running) return
      paint(true)
      raf = requestAnimationFrame(tick)
    }
    const start = () => {
      if (running || still || !kind || !visible || document.hidden) return
      running = true
      raf = requestAnimationFrame(tick)
    }
    const stop = () => {
      running = false
      cancelAnimationFrame(raf)
    }

    paint(false)
    if (still) {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
    } else {
      start()
    }

    const io = new IntersectionObserver(entries => {
      visible = entries[0]?.isIntersecting ?? true
      if (visible) start()
      else stop()
    }, { threshold: 0.05 })
    io.observe(host)
    const onVis = () => { if (document.hidden) stop(); else start() }
    document.addEventListener('visibilitychange', onVis)
    const onResize = () => { resize(); paint(!still) }
    window.addEventListener('resize', onResize)
    return () => {
      stop()
      io.disconnect()
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('resize', onResize)
    }
  }, [sky.mood, still])

  const label = phase + (sky.period === 'day' ? ' today' : ' tonight')

  return (
    <div
      ref={root}
      className={
        'living-sky is-' + sky.period +
        ' mood-' + sky.mood +
        (still ? ' is-still' : '') +
        (top == null ? ' is-rise' : '')
      }
      data-mood={sky.mood}
      data-period={sky.period}
      data-still={still ? 'true' : 'false'}
    >
      <div className="living-sky-stage" role="img" aria-label={label}>
        <div className="living-sky-stars" aria-hidden="true">
          {STARS.map(([x, y], i) => (
            <span key={i} style={{ left: x + '%', top: y + '%', animationDelay: (i % 7) * 0.45 + 's' }} />
          ))}
        </div>
        <div
          className="living-sky-moonwrap"
          style={top == null ? undefined : { top: top + '%' }}
        >
          <span className="living-sky-halo" aria-hidden="true" />
          <canvas ref={moon} className="living-sky-moon" width={220} height={220} />
        </div>
        <div className="living-sky-clouds" aria-hidden="true">
          <span className="living-cloud c1" />
          <span className="living-cloud c2" />
          <span className="living-cloud c3" />
          <span className="living-cloud c4" />
        </div>
        <canvas ref={weather} className="living-sky-particles" aria-hidden="true" />
      </div>
      <p className="living-sky-line">{sky.line}</p>
    </div>
  )
}

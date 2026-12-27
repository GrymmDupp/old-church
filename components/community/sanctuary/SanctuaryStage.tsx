'use client'
import { useEffect, useRef } from 'react'
import {
  FAMILIAR_OPTIONS,
  SABBAT_CENTERPIECE,
  VIEWPOINT_META,
  getArchetype,
  resolveAltarAccent,
  resolveCurrentSabbatKey,
  resolveEffectiveWeather,
  type SanctuarySettings,
  type ViewpointId,
} from '@/lib/community/sanctuary/archetypes'
import type { SkySnapshot } from '@/lib/community/sky'

interface SanctuaryStageProps {
  settings: SanctuarySettings
  bosTheme: string
  sky: SkySnapshot
  viewpoint: ViewpointId
  reduceMotion: boolean
  sitMode?: boolean
  onWalkTo: (vp: ViewpointId) => void
  onToggleCandle: () => void
}

export default function SanctuaryStage({
  settings,
  bosTheme,
  sky,
  viewpoint,
  reduceMotion,
  sitMode = false,
  onWalkTo,
  onToggleCandle,
}: SanctuaryStageProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const arch = getArchetype(settings.archetypeId)
  const accent = resolveAltarAccent(settings.altarAccent, settings.archetypeId, bosTheme)
  const lighting = settings.lightingStyle === 'archetype_default' ? arch.defaultLighting : settings.lightingStyle
  const weather = resolveEffectiveWeather(settings.weatherOverride)
  const sabbatKey =
    settings.seasonalMode === 'off'
      ? null
      : settings.seasonalMode === 'pinned' && settings.seasonalPin
        ? settings.seasonalPin
        : resolveCurrentSabbatKey()
  const sabbatInfo = sabbatKey ? SABBAT_CENTERPIECE[sabbatKey] : null
  const familiar = FAMILIAR_OPTIONS.find(f => f.id === settings.familiarId)

  // Gentle drifting motes / weather canvas (pauses on document.hidden or reduceMotion)
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const w = 960
    const h = 540
    canvas.width = w
    canvas.height = h

    const count = 48
    const motes = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 0.9 + Math.random() * 1.9,
      vx: (Math.random() - 0.5) * 0.18,
      vy: -0.06 - Math.random() * 0.18,
      alpha: 0.16 + Math.random() * 0.34,
    }))

    const drawStatic = () => {
      ctx.clearRect(0, 0, w, h)
      const moteColor =
        arch.moteStyle === 'pollen'
          ? '207, 225, 160'
          : arch.moteStyle === 'firefly'
            ? '242, 214, 128'
            : '236, 204, 146'
      for (const m of motes) {
        ctx.fillStyle = `rgba(${moteColor}, ${m.alpha * 0.65})`
        ctx.beginPath()
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    if (reduceMotion) {
      drawStatic()
      return
    }

    let rafId = 0
    const tick = () => {
      if (document.hidden) {
        rafId = requestAnimationFrame(tick)
        return
      }
      ctx.clearRect(0, 0, w, h)
      const moteColor =
        arch.moteStyle === 'pollen'
          ? '207, 225, 160'
          : arch.moteStyle === 'firefly'
            ? '242, 214, 128'
            : '236, 204, 146'

      for (const m of motes) {
        m.x += m.vx
        m.y += m.vy
        if (m.y < -6) m.y = h + 6
        if (m.x < -6) m.x = w + 6
        if (m.x > w + 6) m.x = -6
        ctx.fillStyle = `rgba(${moteColor}, ${m.alpha})`
        ctx.beginPath()
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2)
        ctx.fill()
      }

      // Weather overlay inside window region (centered x:370..590, y:55..255)
      if (weather === 'rain' || weather === 'storm') {
        ctx.strokeStyle = 'rgba(185, 208, 235, 0.25)'
        ctx.lineWidth = 1
        for (let i = 0; i < 24; i++) {
          const rx = 375 + ((i * 37 + Date.now() * 0.08) % 210)
          const ry = 60 + ((i * 53 + Date.now() * 0.28) % 190)
          ctx.beginPath()
          ctx.moveTo(rx, ry)
          ctx.lineTo(rx - 3, ry + 11)
          ctx.stroke()
        }
      } else if (weather === 'snow') {
        ctx.fillStyle = 'rgba(235, 242, 255, 0.42)'
        for (let i = 0; i < 22; i++) {
          const sx = 375 + ((i * 41 + Math.sin(Date.now() * 0.001 + i) * 14) % 210)
          const sy = 60 + ((i * 29 + Date.now() * 0.04) % 190)
          ctx.beginPath()
          ctx.arc(sx, sy, 1.5, 0, Math.PI * 2)
          ctx.fill()
        }
      }

      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [arch.moteStyle, reduceMotion, weather])

  // Viewpoint camera transform (zoom softly toward station)
  const cameraTransform =
    viewpoint === 'altar'
      ? 'scale(1.16) translate(9%, -4%)'
      : viewpoint === 'shelf'
        ? 'scale(1.16) translate(-9%, 2%)'
        : viewpoint === 'desk'
          ? 'scale(1.15) translate(0%, -10%)'
          : viewpoint === 'window'
            ? 'scale(1.22) translate(0%, 10%)'
            : 'scale(1) translate(0%, 0%)'

  const glowOpacity = lighting === 'calm_minimal' ? 0.24 : settings.candleLit ? 0.48 : 0.3

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        aspectRatio: sitMode ? undefined : '16 / 9',
        height: sitMode ? '100%' : undefined,
        minHeight: sitMode ? '100vh' : 300,
        overflow: 'hidden',
        borderRadius: sitMode ? 0 : 'var(--radius)',
        border: sitMode ? 'none' : '1px solid var(--line)',
        background: `linear-gradient(180deg, ${arch.palette.wallTop} 0%, ${arch.palette.wallBottom} 100%)`,
      }}
    >
      {/* Panning/zooming architectural SVG room layer */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          transform: cameraTransform,
          transition: reduceMotion ? 'opacity 200ms ease' : 'transform 700ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <svg
          viewBox="0 0 960 540"
          preserveAspectRatio="xMidYMid slice"
          style={{ width: '100%', height: '100%', display: 'block' }}
          aria-hidden="true"
        >
          <defs>
            <radialGradient id="sanctuary-ambient-glow" cx="50%" cy="46%" r="58%">
              <stop offset="0%" stopColor={arch.palette.glow} stopOpacity={glowOpacity} />
              <stop offset="65%" stopColor={arch.palette.accent} stopOpacity={0.08} />
              <stop offset="100%" stopColor="#000000" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="candle-halo" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#ffd88a" stopOpacity={settings.candleLit ? 0.85 : 0.12} />
              <stop offset="55%" stopColor={arch.palette.glow} stopOpacity={settings.candleLit ? 0.32 : 0.04} />
              <stop offset="100%" stopColor="#000000" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="night-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={weather === 'storm' ? '#0d101b' : '#11162b'} />
              <stop offset="100%" stopColor={weather === 'fog' ? '#2c313f' : '#1e2742'} />
            </linearGradient>
          </defs>

          {/* Back wall & floor */}
          <rect x="0" y="0" width="960" height="390" fill={arch.palette.wallTop} />
          <rect x="0" y="388" width="960" height="152" fill={arch.palette.wood} />
          <line x1="0" y1="388" x2="960" y2="388" stroke={arch.palette.accent} strokeOpacity="0.28" strokeWidth="2" />

          {/* Exposed beams / rafters */}
          <rect x="0" y="0" width="960" height="22" fill={arch.palette.wood} />
          <rect x="115" y="0" width="22" height="390" fill={arch.palette.wood} opacity="0.72" />
          <rect x="823" y="0" width="22" height="390" fill={arch.palette.wood} opacity="0.72" />

          {/* Archetype-specific subtle signature architectural details */}
          {arch.id === 'purple_door_house' && (
            <g opacity="0.9">
              {/* Small purple door motif on far left */}
              <path d="M 32 388 L 32 230 Q 66 198 100 230 L 100 388 Z" fill="#3a204a" stroke="#c6a15b" strokeWidth="2" strokeOpacity="0.55" />
              <circle cx="88" cy="316" r="3.5" fill="#c6a15b" />
            </g>
          )}
          {arch.id === 'nature_witch' && (
            <g opacity="0.8">
              {/* Hanging ivy & greenhouse mullions */}
              <path d="M 140 22 Q 160 88 152 145 M 168 22 Q 186 70 174 118 M 792 22 Q 775 85 786 140" stroke="#5b8451" strokeWidth="3" fill="none" />
              <circle cx="152" cy="145" r="7" fill="#4f7a47" />
              <circle cx="174" cy="118" r="6" fill="#6d995c" />
              <circle cx="786" cy="140" r="7" fill="#4f7a47" />
            </g>
          )}
          {arch.id === 'kitchen_witch' && (
            <g opacity="0.85">
              {/* Drying herb bundles from rafters & cast iron kettle */}
              <line x1="250" y1="22" x2="250" y2="74" stroke="#8a7456" strokeWidth="1.5" />
              <ellipse cx="250" cy="84" rx="10" ry="18" fill="#5e7045" />
              <line x1="300" y1="22" x2="300" y2="68" stroke="#8a7456" strokeWidth="1.5" />
              <ellipse cx="300" cy="78" rx="9" ry="16" fill="#8b6d4a" />
              <circle cx="290" cy="360" r="22" fill="#1e1b19" stroke="#d48c54" strokeOpacity="0.4" strokeWidth="2" />
              <path d="M 274 342 Q 290 322 306 342" stroke="#66584b" strokeWidth="2.5" fill="none" />
            </g>
          )}

          {/* THE WINDOW (center-top) */}
          <g>
            {arch.id === 'purple_door_house' ? (
              <path d="M 380 260 L 380 120 Q 480 35 580 120 L 580 260 Z" fill="url(#night-sky)" stroke={arch.palette.windowFrame} strokeWidth="10" />
            ) : (
              <rect x="374" y="66" width="212" height="194" rx="6" fill="url(#night-sky)" stroke={arch.palette.windowFrame} strokeWidth="10" />
            )}
            {/* Stars in clear sky */}
            {weather === 'clear' && (
              <g fill="#f4ebd0" opacity="0.72">
                <circle cx="412" cy="112" r="1.4" />
                <circle cx="448" cy="96" r="1.1" />
                <circle cx="534" cy="108" r="1.5" />
                <circle cx="552" cy="144" r="1.2" />
                <circle cx="426" cy="166" r="1.0" />
              </g>
            )}
            {/* Live Moon in window */}
            <circle cx="508" cy="134" r="24" fill="#f3e6c2" opacity="0.92" />
            {sky.moon.illuminationPct < 92 && (
              <circle
                cx={508 + (sky.moon.illuminationPct > 50 ? 14 : -14)}
                cy="134"
                r="22"
                fill="#151c33"
                opacity="0.88"
              />
            )}
            {/* Window mullions */}
            <line x1="480" y1="68" x2="480" y2="260" stroke={arch.palette.windowFrame} strokeWidth="5" />
            <line x1="378" y1="168" x2="582" y2="168" stroke={arch.palette.windowFrame} strokeWidth="5" />
            {/* Window sill */}
            <rect x="364" y="258" width="232" height="12" rx="3" fill={arch.palette.wood} />
          </g>

          {/* ALTAR & KEEPSAKE MANTLE (left) */}
          <g>
            <rect x="148" y="308" width="196" height="86" rx="4" fill="#241a15" stroke={arch.palette.accent} strokeOpacity="0.35" strokeWidth="1.5" />
            {/* Altar cloth in chosen accent */}
            <path d="M 152 310 L 340 310 L 334 352 L 158 352 Z" fill={accent.cloth} />
            <line x1="156" y1="348" x2="336" y2="348" stroke={accent.trim} strokeWidth="2.5" strokeOpacity="0.85" />
            {/* Candle + halo */}
            <circle cx="218" cy="272" r="56" fill="url(#candle-halo)" />
            <rect x="211" y="276" width="14" height="34" rx="2" fill="#ede2c8" />
            {settings.candleLit && (
              <path d="M 218 258 Q 224 268 218 275 Q 212 268 218 258 Z" fill="#ffd978" />
            )}
            {/* Singing bowl on altar */}
            <path d="M 268 308 Q 284 316 300 308 L 296 296 L 272 296 Z" fill="#c6a15b" opacity="0.88" />
          </g>

          {/* APOTHECARY & COMPENDIUM SHELF (right) */}
          <g>
            <rect x="646" y="138" width="166" height="250" rx="4" fill="#211813" stroke={arch.palette.accent} strokeOpacity="0.3" strokeWidth="1.5" />
            <line x1="650" y1="196" x2="808" y2="196" stroke={arch.palette.wood} strokeWidth="5" />
            <line x1="650" y1="258" x2="808" y2="258" stroke={arch.palette.wood} strokeWidth="5" />
            <line x1="650" y1="322" x2="808" y2="322" stroke={arch.palette.wood} strokeWidth="5" />
            {/* Jars & book spines */}
            <rect x="664" y="162" width="18" height="32" rx="4" fill="#5e7f5a" opacity="0.8" />
            <rect x="690" y="168" width="16" height="26" rx="4" fill="#9c6b4e" opacity="0.8" />
            <rect x="716" y="156" width="14" height="38" rx="2" fill="#4f2d5e" />
            <rect x="734" y="160" width="12" height="34" rx="2" fill="#8b6f3d" />
            <rect x="750" y="154" width="16" height="40" rx="2" fill="#2c4438" />
            <rect x="666" y="218" width="14" height="38" rx="2" fill="#6b3a3a" />
            <rect x="684" y="222" width="16" height="34" rx="2" fill="#3a4c6b" />
            <polygon points="736,256 746,232 756,256" fill="#9d7cc7" opacity="0.85" />
            <polygon points="762,256 770,238 778,256" fill="#77b39d" opacity="0.85" />
          </g>

          {/* WRITING DESK & WORKING TABLE (center-foreground) */}
          <g>
            <rect x="368" y="382" width="234" height="96" rx="5" fill="#2b1e16" stroke={arch.palette.accent} strokeOpacity="0.38" strokeWidth="1.5" />
            {/* Open Book of Shadows */}
            <rect x="440" y="394" width="84" height="54" rx="3" fill="#41244d" stroke="#c6a15b" strokeWidth="1.5" />
            <rect x="445" y="398" width="35" height="46" fill="#ece2cc" opacity="0.92" />
            <rect x="484" y="398" width="35" height="46" fill="#e6dabf" opacity="0.92" />
            {/* Working cloth & storage hint */}
            <rect x="380" y="398" width="46" height="36" rx="3" fill={accent.cloth} opacity="0.78" />
            <rect x="540" y="396" width="48" height="40" rx="3" fill="#3b2b1e" stroke={arch.palette.accent} strokeOpacity="0.45" />
          </g>

          {/* Ambient lighting wash */}
          <rect x="0" y="0" width="960" height="540" fill="url(#sanctuary-ambient-glow)" />
        </svg>

        {/* Animated motes & weather canvas */}
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
        />

        {/* Subtle seasonal badge & companion overlay */}
        {sabbatInfo && !sitMode && (
          <div
            style={{
              position: 'absolute',
              left: '16%',
              top: '56%',
              fontSize: 12,
              padding: '3px 8px',
              borderRadius: 999,
              background: 'rgba(18, 16, 14, 0.72)',
              border: '1px solid rgba(212, 164, 150, 0.35)',
              color: '#f1e6cf',
              pointerEvents: 'none',
            }}
          >
            {sabbatInfo.emoji} {sabbatInfo.label}
          </div>
        )}

        {familiar && familiar.id !== 'none' && (
          <div
            title={familiar.id === 'spider_corner' ? undefined : `${familiar.label} — ${familiar.hint}`}
            aria-hidden="true"
            style={{
              position: 'absolute',
              right: familiar.id === 'spider_corner' ? '40%' : '26%',
              top: familiar.id === 'spider_corner' ? '14%' : '68%',
              fontSize: familiar.id === 'spider_corner' ? 14 : 24,
              opacity: familiar.id === 'spider_corner' ? 0.55 : 0.88,
              pointerEvents: 'none',
              filter: 'drop-shadow(0 2px 6px rgba(0,0,0,0.6))',
            }}
          >
            {familiar.glyph}
          </div>
        )}

        {/* Interactive Hotspots (Overview & Altar candle) */}
        {!sitMode && viewpoint === 'overview' && (
          <>
            {(['altar', 'window', 'shelf', 'desk'] as ViewpointId[]).map(vp => {
              const meta = VIEWPOINT_META[vp]
              return (
                <button
                  key={vp}
                  type="button"
                  onClick={() => onWalkTo(vp)}
                  aria-label={`Walk to ${meta.label}`}
                  style={{
                    position: 'absolute',
                    left: `${meta.hotspot.x}%`,
                    top: `${meta.hotspot.y}%`,
                    transform: 'translate(-50%, -50%)',
                    minWidth: 44,
                    minHeight: 44,
                    padding: '6px 12px',
                    borderRadius: 999,
                    border: `1px solid ${accent.trim}`,
                    background: 'rgba(18, 16, 14, 0.78)',
                    color: '#f5ecd9',
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: 'pointer',
                    boxShadow: `0 0 18px ${arch.palette.glow}44`,
                    backdropFilter: 'blur(4px)',
                  }}
                >
                  ✦ {meta.shortLabel}
                </button>
              )
            })}
          </>
        )}

        {!sitMode && viewpoint === 'altar' && (
          <button
            type="button"
            onClick={onToggleCandle}
            aria-pressed={settings.candleLit}
            aria-label={settings.candleLit ? 'Snuff Sanctuary candle' : 'Light Sanctuary candle'}
            style={{
              position: 'absolute',
              left: '28%',
              top: '50%',
              transform: 'translate(-50%, -50%)',
              minWidth: 44,
              minHeight: 44,
              padding: '8px 14px',
              borderRadius: 999,
              border: `1px solid ${accent.trim}`,
              background: settings.candleLit ? 'rgba(240, 184, 101, 0.25)' : 'rgba(18, 16, 14, 0.82)',
              color: '#f5ecd9',
              fontSize: 13,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            🕯 {settings.candleLit ? 'Candle Lit · Tap to Snuff' : 'Light Candle'}
          </button>
        )}
      </div>
    </div>
  )
}

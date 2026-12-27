'use client'
import { useEffect, useRef, useState } from 'react'
import { useAtmosphere } from './AtmosphereProvider'
import { supportsHaptics } from '@/lib/community/atmosphere/haptics'
import type { AtmosphereMode } from '@/lib/community/sanctuary/archetypes'

const MODES: { id: AtmosphereMode; label: string; short: string; desc: string }[] = [
  { id: 'silent', label: 'Silent', short: 'Silent', desc: 'Zero audio (default)' },
  { id: 'asmr_light', label: 'ASMR Light', short: 'ASMR', desc: 'Soft tactile micro-sounds only' },
  { id: 'full_sanctuary', label: 'Full Sanctuary', short: 'Sanctuary', desc: 'Gentle room soundscape across pages' },
]

export default function AtmosphereToggle({ neutralInApp = false }: { neutralInApp?: boolean }) {
  const {
    settings,
    soundActive,
    isDucked,
    effectiveReduceMotion,
    osReduceMotion,
    setAtmosphereMode,
    setAtmosphereVolume,
    setReduceMotion,
    setHapticsEnabled,
  } = useAtmosphere()

  const [open, setOpen] = useState(false)
  const [hasHaptics, setHasHaptics] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setHasHaptics(supportsHaptics())
  }, [])

  useEffect(() => {
    if (!open) return
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDocClick)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDocClick)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  const activeMode = MODES.find(m => m.id === settings.atmosphereMode) ?? MODES[0]
  const glyph = settings.atmosphereMode === 'silent' ? '○' : settings.atmosphereMode === 'asmr_light' ? '✧' : '🕯'

  return (
    <div ref={wrapRef} className="atmos-toggle" style={{ position: 'relative', display: 'inline-flex' }}>
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`Atmosphere: ${activeMode.label}`}
        title="App-wide Atmosphere, Sound & Motion"
        style={{
          background: settings.atmosphereMode === 'silent' ? 'transparent' : 'rgba(212, 164, 150, 0.14)',
          color: settings.atmosphereMode === 'silent' ? 'var(--muted)' : 'var(--accent)',
          border: '1px solid var(--line)',
          borderRadius: 'var(--radius)',
          padding: '4px 8px',
          fontSize: 12,
          cursor: 'pointer',
          whiteSpace: 'nowrap',
          display: 'inline-flex',
          alignItems: 'center',
          gap: 5,
        }}
      >
        <span aria-hidden="true">{glyph}</span>
        <span>{neutralInApp ? 'Sound' : activeMode.short}</span>
        {isDucked && soundActive && (
          <span style={{ fontSize: 10, opacity: 0.85 }} title="Ducked while voice audio plays">
            (ducked)
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Atmosphere settings"
          className="atmos-menu"
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            right: 0,
            zIndex: 60,
            width: 280,
            padding: 14,
            borderRadius: 'var(--radius)',
            border: '1px solid var(--line)',
            background: 'var(--surface, #191614)',
            color: 'var(--fg, #f1ece2)',
            boxShadow: '0 14px 36px rgba(0,0,0,0.45)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <strong style={{ fontSize: 13, letterSpacing: '0.03em' }}>Atmosphere</strong>
            <a
              href="/community/sanctuary"
              onClick={() => setOpen(false)}
              style={{ fontSize: 12, color: 'var(--accent)', textDecoration: 'none' }}
            >
              {neutralInApp ? 'Open Quiet Room →' : 'Open Sanctuary →'}
            </a>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 12 }}>
            {MODES.map(m => {
              const selected = settings.atmosphereMode === m.id
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => void setAtmosphereMode(m.id)}
                  aria-pressed={selected}
                  style={{
                    textAlign: 'left',
                    padding: '8px 10px',
                    borderRadius: 'var(--radius)',
                    border: selected ? '1px solid var(--accent)' : '1px solid var(--line)',
                    background: selected ? 'rgba(212, 164, 150, 0.14)' : 'transparent',
                    color: 'var(--fg)',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ fontSize: 13, fontWeight: 600, color: selected ? 'var(--accent)' : 'var(--fg)' }}>
                    {m.label}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--muted)' }}>{m.desc}</div>
                </button>
              )
            })}
          </div>

          {settings.atmosphereMode === 'full_sanctuary' && (
            <div style={{ marginBottom: 12 }}>
              <label
                htmlFor="pd-atmos-vol"
                style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--muted)', marginBottom: 4 }}
              >
                <span>Soundscape Volume</span>
                <span>{settings.atmosphereVolume}%</span>
              </label>
              <input
                id="pd-atmos-vol"
                type="range"
                min={0}
                max={100}
                value={settings.atmosphereVolume}
                onChange={e => setAtmosphereVolume(Number(e.target.value))}
                style={{ width: '100%' }}
              />
              {isDucked && (
                <p style={{ margin: '4px 0 0', fontSize: 11, color: 'var(--accent)' }}>
                  Gently ducked while Audio Practices plays.
                </p>
              )}
            </div>
          )}

          <div style={{ borderTop: '1px solid var(--line)', paddingTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12, cursor: 'pointer' }}>
              <span>Reduce Motion {osReduceMotion ? '(OS on)' : ''}</span>
              <input
                type="checkbox"
                checked={effectiveReduceMotion}
                disabled={osReduceMotion}
                onChange={e => setReduceMotion(e.target.checked)}
              />
            </label>
            {hasHaptics && (
              <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12, cursor: 'pointer' }}>
                <span>Light Haptics</span>
                <input
                  type="checkbox"
                  checked={settings.hapticsEnabled}
                  onChange={e => setHapticsEnabled(e.target.checked)}
                />
              </label>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

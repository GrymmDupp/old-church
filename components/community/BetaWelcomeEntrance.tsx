'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { BETA_WELCOME_STORAGE_KEY } from '@/lib/community/beta-welcome'
import './beta-welcome.css'

type Stage = 'walk' | 'knock' | 'opening' | 'open'

const PLACES = ['The Purple Door Compendium', 'Guilds', 'Sky & Wheel', 'Book of Shadows', 'Foraging', 'Events', 'Sanctuary']

const MOTES = Array.from({ length: 22 }, (_, i) => ({
  left: (i * 37 + 11) % 100,
  size: 2 + ((i * 7) % 4),
  delay: -((i * 1.7) % 14),
  duration: 11 + ((i * 5) % 9),
}))

function readLocalSeen(): boolean {
  try { return localStorage.getItem(BETA_WELCOME_STORAGE_KEY) === '1' } catch { return false }
}
function writeLocalSeen() {
  try { localStorage.setItem(BETA_WELCOME_STORAGE_KEY, '1') } catch { /* private mode */ }
}

/** Sound is opt-in and respects the Sanctuary atmosphere: only on when the member already has atmosphere sound on. */
function atmosphereSoundOn(): boolean {
  try {
    const raw = localStorage.getItem('pd_atmosphere_v1')
    if (!raw) return false
    const parsed = JSON.parse(raw) as { atmosphereMode?: string }
    return parsed?.atmosphereMode === 'asmr_light' || parsed?.atmosphereMode === 'full_sanctuary'
  } catch { return false }
}

// Soft wooden knock synthesized with the Web Audio API (no audio file).
function playKnock() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return
    const ctx = new Ctx()
    const knock = (at: number) => {
      const t = ctx.currentTime + at
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(170, t)
      osc.frequency.exponentialRampToValueAtTime(70, t + 0.09)
      gain.gain.setValueAtTime(0.0001, t)
      gain.gain.exponentialRampToValueAtTime(0.55, t + 0.006)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16)
      osc.connect(gain).connect(ctx.destination)
      osc.start(t)
      osc.stop(t + 0.2)
      // short woody click
      const len = Math.floor(ctx.sampleRate * 0.03)
      const buf = ctx.createBuffer(1, len, ctx.sampleRate)
      const data = buf.getChannelData(0)
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len)
      const noise = ctx.createBufferSource()
      noise.buffer = buf
      const bp = ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.value = 900
      const ng = ctx.createGain()
      ng.gain.setValueAtTime(0.18, t)
      ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.03)
      noise.connect(bp).connect(ng).connect(ctx.destination)
      noise.start(t)
    }
    knock(0)
    knock(0.22)
    knock(0.44)
    window.setTimeout(() => { ctx.close().catch(() => {}) }, 1200)
  } catch { /* audio unavailable */ }
}

export default function BetaWelcomeEntrance({ serverSeen, revisit }: { serverSeen: boolean; revisit: boolean }) {
  const [stage, setStage] = useState<Stage>('walk')
  const [reduce, setReduce] = useState(false)
  const [sound, setSound] = useState(false)
  const [knocking, setKnocking] = useState(false)
  const [ripple, setRipple] = useState(0)
  const [leaving, setLeaving] = useState(false)
  const timers = useRef<number[]>([])
  const cardHeading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReduce(mq.matches)
    const onChange = () => setReduce(mq.matches)
    mq.addEventListener?.('change', onChange)
    setSound(atmosphereSoundOn())

    // Fallback when the account flag could not be saved: if this device already finished the welcome
    // and the visit is not an explicit revisit, go straight inside.
    if (!serverSeen && !revisit && readLocalSeen()) {
      window.location.replace('/community')
    }
    return () => {
      mq.removeEventListener?.('change', onChange)
      timers.current.forEach(t => window.clearTimeout(t))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (stage === 'open') cardHeading.current?.focus()
  }, [stage])

  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, reduce ? Math.min(ms, 60) : ms)) }

  const walkUp = () => { if (stage === 'walk') setStage('knock') }

  const knock = () => {
    if (stage !== 'knock' || knocking) return
    setKnocking(true)
    setRipple(n => n + 1)
    if (sound) playKnock()
    later(() => { setStage('opening'); setKnocking(false) }, 650)
    later(() => setStage('open'), 650 + 2100)
  }

  const finish = useCallback(async () => {
    if (leaving) return
    setLeaving(true)
    writeLocalSeen()
    try {
      await fetch('/api/community/welcome-complete', { method: 'POST', keepalive: true })
    } catch { /* localStorage fallback already written */ }
    window.location.assign('/community')
  }, [leaving])

  const stageIndex = stage === 'walk' ? 0 : stage === 'knock' ? 1 : 2

  return (
    <div className="bw-root" data-stage={stage} data-reduce={reduce ? 'true' : 'false'}>
      <div className={'bw-scene' + (knocking ? ' is-knocking' : '')} aria-hidden={stage === 'open'}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="bw-photo" src="/events/chapel-purple-doors.jpg" alt="The garden walkway and steps leading up to the brick archway and double purple doors of The Old Church" />
        <div className="bw-doorbox">
          <div className="bw-door-light" />
          <div className="bw-panel bw-panel-left" />
          <div className="bw-panel bw-panel-right" />
        </div>
        <div className="bw-knock-glow" />
        {ripple > 0 && <div key={ripple} className="bw-ripple is-on" />}
        <div className="bw-grade" />
        <div className="bw-grade-warm" />
      </div>
      <div className="bw-vignette" />
      <div className="bw-motes" aria-hidden="true">
        {MOTES.map((m, i) => (
          <span key={i} className="bw-mote" style={{ left: m.left + '%', width: m.size, height: m.size, animationDelay: m.delay + 's', animationDuration: m.duration + 's' }} />
        ))}
      </div>

      <div className="bw-topbar">
        <div className="bw-steps" aria-label={`Step ${stageIndex + 1} of 3`}>
          {[0, 1, 2].map(i => <span key={i} className={'bw-step' + (i <= stageIndex ? ' is-on' : '')} />)}
        </div>
        <button type="button" className="bw-sound" aria-pressed={sound} onClick={() => setSound(s => !s)}>
          {sound ? '🔔 Knock sound on' : '🔕 Knock sound off'}
        </button>
      </div>

      {stage !== 'open' && stage !== 'opening' && (
        <div className="bw-ui">
          <p className="bw-kicker">The Old Church with the Purple Door</p>
          {stage === 'walk' ? (
            <>
              <h1 className="bw-title">Welcome. The Purple Door is waiting for you.</h1>
              <button type="button" className="bw-primary" onClick={walkUp}>Step up to the Purple Door</button>
              <button type="button" className="bw-subtle" onClick={finish} disabled={leaving}>Skip straight inside</button>
            </>
          ) : (
            <>
              <h1 className="bw-title">You’re at the door.</h1>
              <button type="button" className="bw-primary" onClick={knock} disabled={knocking}>Knock to enter</button>
              <button type="button" className="bw-subtle" onClick={() => setStage('walk')}>Back down the path</button>
            </>
          )}
        </div>
      )}

      {(stage === 'opening' || stage === 'open') && (
        <div className="bw-card-wrap" hidden={stage !== 'open'}>
          <section className="bw-card" role="dialog" aria-modal="false" aria-labelledby="bw-welcome-title">
            <p className="bw-kicker">Welcome to our community</p>
            <h1 id="bw-welcome-title" ref={cardHeading} tabIndex={-1} style={{ outline: 'none' }}>Welcome to The Old Church with the Purple Door</h1>
            <p>We’re so glad you’re here. Inside you’ll find:</p>
            <ul className="bw-places">
              {PLACES.map(p => <li key={p}>{p}</li>)}
            </ul>

            <div className="bw-note">
              <h2>Help Us Grow</h2>
              <p style={{ margin: 0 }}>
                Welcome to our growing community app. Your honest feedback directly shapes
                what we finish and polish next, so please tell us what works, what doesn’t, and what you’d love to see.
              </p>
            </div>

            <div className="bw-privacy">
              <h2>Privacy &amp; Data Promise</h2>
              <ul>
                <li>We <strong>never</strong> harvest, sell, rent, or share your private data for resale or any outside purpose—period.</li>
                <li>We use basic information, such as which pages people visit, which Compendium searches find nothing, and any problems you report, <strong>strictly to enhance and improve the app</strong> for the community.</li>
                <li>Your personal Book of Shadows entries, journals, and private foraging logs and photos are never read, harvested, or shared.</li>
              </ul>
              <a href="/community/privacy">Read the full Privacy Promise →</a>
            </div>

            <div className="bw-tips">
              <div className="bw-tip">
                <strong>Keep the app on your phone</strong>
                On an iPhone, tap Share and then choose “Add to Home Screen.”<br />
                On an Android phone, open your browser’s menu and then choose “Install App.”
              </div>
              <div className="bw-tip">
                <strong>Your growing zone (optional)</strong>
                If you’d like, add your ZIP code or region and your gardening zone so our foraging and growing guides suit your area.{' '}
                <a href="/community/settings/practice">Set my location →</a>
              </div>
            </div>

            <div className="bw-actions">
              <button type="button" className="bw-primary" onClick={finish} disabled={leaving}>{leaving ? 'Opening…' : 'Step Inside'}</button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}

'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import { arrivalAudio, type ArrivalAudioZone, type ArrivalSoundMode } from './arrival-audio'
import { computeAgeFromBirthDate, createCommunityAccount, type SignupNotice } from '@/lib/auth/community-signup'
import './arrival-scene.css'

// Arrival & Knock-to-Enter signup scene. The parchment card calls the same shared
// sign-up function as the plain /signup form. The password only lives in component
// state while the visitor types; it is never stored or logged.

type WorldState = 'ready' | 'walking' | 'at_doors' | 'entering' | 'sanctuary'
const SOUND_MODES: ArrivalSoundMode[] = ['silent', 'asmr', 'full']
const SOUND_LABEL: Record<ArrivalSoundMode, string> = { silent: 'Sound: Silent', asmr: 'Sound: Light', full: 'Sound: Full' }

// Same storage key and shape as the global sound setting used across the community app.
const SOUND_LS_KEY = 'pd_atmosphere_v1'
const TO_GLOBAL: Record<ArrivalSoundMode, string> = { silent: 'silent', asmr: 'asmr_light', full: 'full_sanctuary' }

function readGlobalSound(): ArrivalSoundMode {
  try {
    const raw = localStorage.getItem(SOUND_LS_KEY)
    if (!raw) return 'silent'
    const parsed = JSON.parse(raw) as { atmosphereMode?: string }
    if (parsed?.atmosphereMode === 'asmr_light') return 'asmr'
    if (parsed?.atmosphereMode === 'full_sanctuary') return 'full'
    return 'silent'
  } catch {
    return 'silent'
  }
}

function writeGlobalSound(mode: ArrivalSoundMode) {
  try {
    const raw = localStorage.getItem(SOUND_LS_KEY)
    const prev = raw ? JSON.parse(raw) : {}
    const base = prev && typeof prev === 'object' ? prev : {}
    localStorage.setItem(SOUND_LS_KEY, JSON.stringify({ ...base, atmosphereMode: TO_GLOBAL[mode] }))
  } catch {
    // Storage unavailable: the choice simply lasts for this visit.
  }
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2)

const IMG = {
  approach: '/arrival/01-approach-winter.webp',
  approachSmall: '/arrival/01-approach-winter-640.webp',
  steps: '/arrival/02-steps-entry.webp',
  stepsSmall: '/arrival/02-steps-entry-640.webp',
  archFrame: '/arrival/03-arch-frame.webp',
  archFrameSmall: '/arrival/03-arch-frame-640.webp',
  doorLeft: '/arrival/03-door-left.webp',
  doorRight: '/arrival/03-door-right.webp',
  sanctuary: '/arrival/04-sanctuary-candlelit.webp',
  sanctuarySmall: '/arrival/04-sanctuary-candlelit-640.webp',
  logo: '/brand/logo-light.png',
}

export default function ArrivalKnockScene({ onSkip }: { onSkip: () => void }) {
  const [worldState, setWorldState] = useState<WorldState>('ready')
  const [zone, setZone] = useState<ArrivalAudioZone>('outside')
  const [soundMode, setSoundMode] = useState<ArrivalSoundMode>('silent')
  const [reduced, setReduced] = useState(false)
  const [knocks, setKnocks] = useState<number>(0)
  const [doorOpen, setDoorOpen] = useState(false)
  const [thudding, setThudding] = useState(false)
  const [whisper, setWhisper] = useState<{ title: string; sub: string }>({ title: '', sub: '' })

  const approachLayerRef = useRef<HTMLDivElement>(null)
  const approachImgRef = useRef<HTMLImageElement>(null)
  const stepsLayerRef = useRef<HTMLDivElement>(null)
  const stepsImgRef = useRef<HTMLImageElement>(null)
  const doorsLayerRef = useRef<HTMLDivElement>(null)
  const doorZoomRef = useRef<HTMLDivElement>(null)
  const sanctuaryLayerRef = useRef<HTMLDivElement>(null)
  const sanctuaryImgRef = useRef<HTMLImageElement>(null)
  const rafRef = useRef<number | null>(null)

  const [displayName, setDisplayName] = useState('')
  const [craftName, setCraftName] = useState('')
  const [birthDate, setBirthDate] = useState('')
  const [guardianEmail, setGuardianEmail] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [notice, setNotice] = useState<SignupNotice | null>(null)

  // Restore the visitor's saved global sound choice. With nothing saved it stays Silent.
  useEffect(() => {
    const saved = readGlobalSound()
    setSoundMode(saved)
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReduced(mq.matches)
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches)
    mq.addEventListener('change', onChange)
    return () => {
      mq.removeEventListener('change', onChange)
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      arrivalAudio.setMode('silent', 'outside')
    }
  }, [])

  const chooseSound = useCallback((next: ArrivalSoundMode, targetZone: ArrivalAudioZone) => {
    setSoundMode(next)
    writeGlobalSound(next)
    arrivalAudio.setMode(next, targetZone)
  }, [])

  const showStaticSanctuary = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    setWorldState('sanctuary')
    setZone('sanctuary')
  }, [])

  const enterSanctuary = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    setWorldState('sanctuary')
    setZone('sanctuary')
    arrivalAudio.setEnvironment('sanctuary')
    if (approachLayerRef.current) approachLayerRef.current.style.opacity = '0'
    if (stepsLayerRef.current) stepsLayerRef.current.style.opacity = '0'
    if (doorsLayerRef.current) doorsLayerRef.current.style.opacity = '0'
    if (sanctuaryLayerRef.current) sanctuaryLayerRef.current.style.opacity = '1'
    if (sanctuaryImgRef.current) sanctuaryImgRef.current.style.transform = 'scale(1.02)'
    window.setTimeout(() => arrivalAudio.playParchment(), 520)
  }, [])

  const startContinuousWalk = useCallback(() => {
    if (worldState !== 'ready') return
    if (reduced) {
      // Reduced motion: go straight to the still sanctuary with the signup card.
      arrivalAudio.setMode(soundMode, 'sanctuary')
      showStaticSanctuary()
      return
    }
    setWorldState('walking')
    setZone('outside')
    arrivalAudio.setMode(soundMode, 'outside')
    setWhisper({ title: '101 Main Street...', sub: 'You are walking up the quiet path.' })

    const duration = 7600
    const startTime = performance.now()
    const totalFootsteps = 11
    let lastStep = -1
    let emittedSteps = false
    let enteredPorch = false

    const frame = (now: number) => {
      const p = clamp01((now - startTime) / duration)
      const stepFloat = p * totalFootsteps
      const stepNum = Math.floor(stepFloat)
      const damp = 1 - clamp01((p - 0.86) / 0.14)
      const bobY = -Math.abs(Math.sin(stepFloat * Math.PI)) * 6.5 * damp
      const swayX = Math.sin(stepFloat * Math.PI) * 2.6 * damp

      if (stepNum > lastStep && stepNum < totalFootsteps) {
        lastStep = stepNum
        arrivalAudio.playStep(p < 0.42 ? 'snow' : p < 0.88 ? 'stone' : 'porch', stepNum)
      }

      if (p >= 0.38 && !emittedSteps) {
        emittedSteps = true
        setWhisper({ title: 'Up the front steps...', sub: 'The porch light is on.' })
      }
      if (p >= 0.72 && !enteredPorch) {
        enteredPorch = true
        setZone('porch')
        arrivalAudio.setEnvironment('porch')
      }

      if (approachLayerRef.current && approachImgRef.current) {
        approachLayerRef.current.style.opacity = (1 - clamp01((p - 0.3) / 0.22)).toFixed(3)
        approachImgRef.current.style.transform = `scale(${(1.02 + clamp01(p / 0.52) * 0.46).toFixed(4)}) translate3d(${swayX.toFixed(2)}px, ${bobY.toFixed(2)}px, 0)`
      }
      if (stepsLayerRef.current && stepsImgRef.current) {
        const alpha = Math.min(clamp01((p - 0.28) / 0.22), 1 - clamp01((p - 0.66) / 0.22))
        const sp = clamp01((p - 0.26) / 0.6)
        stepsLayerRef.current.style.opacity = alpha.toFixed(3)
        stepsImgRef.current.style.transform = `scale(${(1.01 + sp * 0.42).toFixed(4)}) translate3d(${swayX.toFixed(2)}px, ${(16 - sp * 28 + bobY).toFixed(2)}px, 0)`
      }
      if (doorsLayerRef.current && doorZoomRef.current) {
        const dp = clamp01((p - 0.64) / 0.36)
        doorsLayerRef.current.style.opacity = clamp01((p - 0.64) / 0.24).toFixed(3)
        doorZoomRef.current.style.transform = `scale(${(0.9 + easeInOut(dp) * 0.12).toFixed(4)}) translate3d(0, ${(bobY * (1 - dp)).toFixed(2)}px, 0)`
      }

      if (p < 1) {
        rafRef.current = requestAnimationFrame(frame)
      } else {
        setWorldState('at_doors')
        if (approachLayerRef.current) approachLayerRef.current.style.opacity = '0'
        if (stepsLayerRef.current) stepsLayerRef.current.style.opacity = '0'
        if (doorsLayerRef.current) doorsLayerRef.current.style.opacity = '1'
        if (doorZoomRef.current) doorZoomRef.current.style.transform = 'scale(1.02)'
        setWhisper({ title: 'Knock three times...', sub: 'Tap the purple doors, or press the Space bar.' })
      }
    }

    rafRef.current = requestAnimationFrame(frame)
  }, [worldState, reduced, soundMode, showStaticSanctuary])

  const glideThroughThreshold = useCallback(() => {
    const dur = 1750
    const t0 = performance.now()
    const tick = (now: number) => {
      const p = clamp01((now - t0) / dur)
      const ep = easeInOut(p)
      if (doorZoomRef.current) doorZoomRef.current.style.transform = `scale(${(1.02 + ep * 0.92).toFixed(4)})`
      if (doorsLayerRef.current) doorsLayerRef.current.style.opacity = (1 - clamp01((p - 0.36) / 0.54)).toFixed(3)
      if (sanctuaryLayerRef.current) sanctuaryLayerRef.current.style.opacity = clamp01((p - 0.16) / 0.62).toFixed(3)
      if (sanctuaryImgRef.current) sanctuaryImgRef.current.style.transform = `scale(${(1.12 - ep * 0.1).toFixed(4)})`
      if (p < 1) rafRef.current = requestAnimationFrame(tick)
      else enterSanctuary()
    }
    rafRef.current = requestAnimationFrame(tick)
  }, [enterSanctuary])

  const handleKnock = useCallback(() => {
    if (worldState !== 'at_doors' || knocks >= 3) return
    const next = (knocks + 1) as 1 | 2 | 3
    setKnocks(next)
    setThudding(true)
    window.setTimeout(() => setThudding(false), 240)
    arrivalAudio.playWoodKnock(next)

    if (next === 1) {
      setWhisper({ title: 'Once...', sub: 'Listen.' })
    } else if (next === 2) {
      setWhisper({ title: 'Twice...', sub: 'Footsteps are coming from inside.' })
      window.setTimeout(() => arrivalAudio.playStep('inside', 0), 420)
      window.setTimeout(() => arrivalAudio.playStep('inside', 1), 820)
    } else if (next === 3) {
      setWorldState('entering')
      setWhisper({ title: 'Come on in...', sub: 'The latch turns, and warm candlelight spills across the porch.' })
      window.setTimeout(() => {
        arrivalAudio.playDoorOpen()
        setZone('sanctuary')
        arrivalAudio.setEnvironment('sanctuary')
        setDoorOpen(true)
      }, 360)
      window.setTimeout(() => glideThroughThreshold(), 1050)
    }
  }, [worldState, knocks, glideThroughThreshold])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag && ['INPUT', 'TEXTAREA', 'BUTTON', 'A'].includes(tag)) return
      if (worldState === 'at_doors' && (e.code === 'Space' || e.code === 'Enter')) {
        e.preventDefault()
        handleKnock()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [worldState, handleKnock])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    setNotice(null)
    setBusy(true)
    try {
      // Same validation, errors and redirect as the plain signup form.
      const out = await createCommunityAccount({ name: displayName, craftName, birthDate, guardianEmail, email, password, confirm })
      if (out.redirectTo) {
        window.location.assign(out.redirectTo)
        return
      }
      if (out.done) {
        arrivalAudio.playParchment()
        setPassword('')
        setConfirm('')
      }
      setDone(out.done)
      setNotice(out.notice)
    } finally {
      setBusy(false)
    }
  }

  const staticView = reduced

  return (
    <main className={`oc-arrival-root${staticView ? ' oc-static' : ''}`} aria-live="polite">
      <div className="oc-controls">
        <button
          type="button"
          onClick={() => chooseSound(SOUND_MODES[(SOUND_MODES.indexOf(soundMode) + 1) % SOUND_MODES.length], zone)}
          className="oc-pill"
          aria-label={`${SOUND_LABEL[soundMode]}. Tap to change the sound.`}
        >
          {SOUND_LABEL[soundMode]}
        </button>
        <button type="button" onClick={onSkip} className="oc-pill oc-pill-skip">
          Skip to the signup form
        </button>
      </div>

      {!staticView && (
        <>
          <div ref={approachLayerRef} className="oc-cam-layer" style={{ opacity: 1, zIndex: 1 }}>
            <img ref={approachImgRef} src={IMG.approach} srcSet={`${IMG.approachSmall} 640w, ${IMG.approach} 960w`} sizes="100vw" alt="101 Main Street viewed from the snowy sidewalk at dusk" className="oc-cam-img" style={{ transformOrigin: '41% 58%' }} />
            <div className="oc-twilight-vignette" />
          </div>

          <div ref={stepsLayerRef} className="oc-cam-layer" style={{ opacity: 0, zIndex: 2 }}>
            <img ref={stepsImgRef} src={IMG.steps} srcSet={`${IMG.stepsSmall} 640w, ${IMG.steps} 1040w`} sizes="100vw" alt="Climbing the front steps toward the brick archway of 101 Main Street" className="oc-cam-img" style={{ transformOrigin: '50% 44%' }} />
            <div className="oc-twilight-vignette" />
          </div>

          <div ref={doorsLayerRef} className="oc-cam-layer" style={{ opacity: 0, zIndex: 3, pointerEvents: worldState === 'at_doors' ? 'auto' : 'none' }}>
            <div ref={doorZoomRef} className="oc-fullbleed-arch-wrap">
              <div className={`oc-arch-cover ${doorOpen ? 'is-open' : ''} ${thudding ? 'oc-thud' : ''}`}>
                <div className="oc-door-peek">
                  <img src={IMG.sanctuary} srcSet={`${IMG.sanctuarySmall} 640w, ${IMG.sanctuary} 1120w`} sizes="40vw" alt="" />
                </div>
                <div className="oc-door-3d">
                  <div className="oc-door-leaf oc-door-leaf-left"><img src={IMG.doorLeft} alt="" /></div>
                  <div className="oc-door-leaf oc-door-leaf-right"><img src={IMG.doorRight} alt="" /></div>
                </div>
                <img src={IMG.archFrame} srcSet={`${IMG.archFrameSmall} 640w, ${IMG.archFrame} 960w`} sizes="100vw" alt="Brick archway and closed double purple doors at 101 Main Street" className="oc-arch-fg" />
                {worldState === 'at_doors' && (
                  <button
                    type="button"
                    onClick={handleKnock}
                    aria-label={`Knock on the closed double purple doors (${knocks} of 3 knocks)`}
                    className="oc-knock-target"
                  />
                )}
              </div>
            </div>
            <div className="oc-twilight-vignette" style={{ opacity: 0.72 }} />
          </div>
        </>
      )}

      <div ref={sanctuaryLayerRef} className="oc-cam-layer" style={{ opacity: staticView ? 1 : 0, zIndex: 4 }}>
        <img ref={sanctuaryImgRef} src={IMG.sanctuary} srcSet={`${IMG.sanctuarySmall} 640w, ${IMG.sanctuary} 1120w`} sizes="100vw" alt="Warm candlelit sanctuary inside 101 Main Street" className="oc-cam-img" />
        <div className="oc-sanctuary-shade" />
      </div>

      {worldState === 'ready' && (
        <div className="oc-invite">
          <div className="oc-invite-top">
            <img src={IMG.logo} alt="The Old Church With The Purple Door" className="oc-logo" />
            <p className="oc-eyebrow">101 Main Street · Horton, Michigan</p>
          </div>
          <div className="oc-invite-bottom">
            <h1 className="oc-arrival-display oc-invite-title">Welcome to The Old Church with the Purple Door</h1>
            <p className="oc-invite-sub">Come on up. Our doors are always open.</p>
            <button type="button" onClick={startContinuousWalk} className="oc-primary">Step onto the walk</button>
          </div>
        </div>
      )}

      {(worldState === 'walking' || worldState === 'at_doors' || worldState === 'entering') && (
        <div className="sr-only">
          <p>{whisper.title} {whisper.sub}</p>
        </div>
      )}

      {worldState === 'sanctuary' && (
        <div className="oc-card-wrap">
          <div className="oc-parchment-card">
            <div className="oc-card-head">
              <p className="oc-card-eyebrow">The Old Church With The Purple Door</p>
              <h2 className="oc-arrival-display oc-card-title">We&apos;re so glad you&apos;re here.</h2>
              <p className="oc-card-sub">Create your free account to join our guilds, gatherings and classes.</p>
            </div>
            {!done && (
              <form onSubmit={handleSubmit} className="oc-form" noValidate>
                <label htmlFor="arrival-name" className="oc-label">Your name <span className="oc-hint">(optional)</span></label>
                <input id="arrival-name" autoComplete="name" maxLength={80} value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="oc-input" />
                <label htmlFor="arrival-craft" className="oc-label">Craft name or @handle <span className="oc-hint">(optional, 3 to 30 characters)</span></label>
                <input id="arrival-craft" autoComplete="username" maxLength={30} value={craftName} onChange={(e) => setCraftName(e.target.value)} className="oc-input" />
                <label htmlFor="arrival-bday" className="oc-label">Date of birth <span className="oc-hint">(kept private; keeps youth spaces safe)</span></label>
                <input id="arrival-bday" type="date" autoComplete="bday" required value={birthDate} onChange={(e) => setBirthDate(e.target.value)} className="oc-input" />
                {(() => {
                  const age = computeAgeFromBirthDate(birthDate)
                  if (age !== null && age < 14) {
                    return <p className="oc-notice oc-notice-info" role="status">Members under 14 cannot create an account on their own. Please ask a parent or guardian to create an adult account and guide your Witchling Guild journey together.</p>
                  }
                  if (age !== null && age < 18) {
                    return (
                      <>
                        <label htmlFor="arrival-guardian" className="oc-label">Parent or guardian email <span className="oc-hint">(required for ages 14–17)</span></label>
                        <input id="arrival-guardian" type="email" required placeholder="parent@example.com" value={guardianEmail} onChange={(e) => setGuardianEmail(e.target.value)} className="oc-input" />
                      </>
                    )
                  }
                  return null
                })()}
                <label htmlFor="arrival-email" className="oc-label">Email</label>
                <input id="arrival-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="oc-input" />
                <div className="oc-two">
                  <div>
                    <label htmlFor="arrival-password" className="oc-label">Password <span className="oc-hint">(8+ characters)</span></label>
                    <input id="arrival-password" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} className="oc-input" />
                  </div>
                  <div>
                    <label htmlFor="arrival-confirm" className="oc-label">Confirm password</label>
                    <input id="arrival-confirm" type="password" autoComplete="new-password" minLength={8} required value={confirm} onChange={(e) => setConfirm(e.target.value)} className="oc-input" />
                  </div>
                </div>
                <button type="submit" disabled={busy} className="oc-primary oc-submit">
                  {busy ? 'Creating your account...' : 'Create my community account'}
                </button>
              </form>
            )}
            {notice && (
              <p className="oc-notice" role={notice.kind === 'error' ? 'alert' : 'status'}>
                {notice.text}{' '}
                {notice.action && <a href={notice.action.href}>{notice.action.label}</a>}
              </p>
            )}
            <div className="oc-card-foot">
              <span>Already have an account? <a href="/login">Sign in</a></span>
              <span>101 Main St, Horton</span>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}

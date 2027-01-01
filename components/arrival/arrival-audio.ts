// Layered client-side Web Audio world synthesizer for Arrival & Knock-to-Enter (v2).
// Matches GrymmDupp/old-church AtmosphereAudioEngine conventions:
// - Zero external MP3/WAV files
// - Lazy AudioContext initialized only on explicit user gesture
// - Surface-aware footsteps (snow -> concrete steps -> wood porch -> interior hardwood)
// - Environmental beds (Michigan night breeze outside -> crackling hearth fire inside)
// - Resonant oak double-door knocks with interior room tail + brass latch + wooden hinge creak

export type ArrivalSoundMode = 'silent' | 'asmr' | 'full'
export type ArrivalAudioZone = 'outside' | 'porch' | 'sanctuary'
export type ArrivalStepSurface = 'snow' | 'stone' | 'porch' | 'inside'

class ArrivalWorldAudio {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private windGain: GainNode | null = null
  private hearthGain: GainNode | null = null
  private noiseBuf: AudioBuffer | null = null
  private bedsStarted = false
  private mode: ArrivalSoundMode = 'silent'
  private crackleTimer: number | null = null

  private ensure(): AudioContext | null {
    if (typeof window === 'undefined') return null
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {})
      }
      return this.ctx
    }
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return null
    try {
      const ctx = new Ctx()
      const master = ctx.createGain()
      master.gain.value = 0.85
      master.connect(ctx.destination)

      const len = ctx.sampleRate * 4
      const buf = ctx.createBuffer(1, len, ctx.sampleRate)
      const d = buf.getChannelData(0)
      let last = 0
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1
        last = (last + 0.03 * w) / 1.03
        d[i] = Math.max(-1, Math.min(1, last * 2.8))
      }

      this.ctx = ctx
      this.master = master
      this.noiseBuf = buf
      return ctx
    } catch {
      return null
    }
  }

  private startBeds(): void {
    if (this.bedsStarted) return
    const ctx = this.ensure()
    if (!ctx || !this.master || !this.noiseBuf) return

    const windSrc = ctx.createBufferSource()
    windSrc.buffer = this.noiseBuf
    windSrc.loop = true
    const windFilter = ctx.createBiquadFilter()
    windFilter.type = 'bandpass'
    windFilter.frequency.value = 260
    windFilter.Q.value = 1.6
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 0.14
    const lfoGain = ctx.createGain()
    lfoGain.gain.value = 95
    lfo.connect(lfoGain).connect(windFilter.frequency)
    lfo.start()
    const windGain = ctx.createGain()
    windGain.gain.value = 0.0001
    windSrc.connect(windFilter).connect(windGain).connect(this.master)
    windSrc.start()

    const hearthSrc = ctx.createBufferSource()
    hearthSrc.buffer = this.noiseBuf
    hearthSrc.loop = true
    const hearthLp = ctx.createBiquadFilter()
    hearthLp.type = 'lowpass'
    hearthLp.frequency.value = 240
    const hearthGain = ctx.createGain()
    hearthGain.gain.value = 0.0001
    hearthSrc.connect(hearthLp).connect(hearthGain).connect(this.master)
    hearthSrc.start()

    this.windGain = windGain
    this.hearthGain = hearthGain
    this.bedsStarted = true
    this.scheduleCrackle()
  }

  private scheduleCrackle(): void {
    if (typeof window === 'undefined') return
    if (this.crackleTimer !== null) window.clearTimeout(this.crackleTimer)
    this.crackleTimer = window.setTimeout(() => {
      if (this.mode === 'full' && this.ctx && this.hearthGain && this.hearthGain.gain.value > 0.02) {
        this.playFireCrackle()
      }
      this.scheduleCrackle()
    }, 260 + Math.random() * 900)
  }

  private playFireCrackle(): void {
    if (!this.ctx || !this.master) return
    const ctx = this.ctx
    const now = ctx.currentTime
    const len = Math.floor(ctx.sampleRate * (0.012 + Math.random() * 0.02))
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const d = buf.getChannelData(0)
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.004))
    }
    const src = ctx.createBufferSource()
    src.buffer = buf
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 1800 + Math.random() * 2400
    bp.Q.value = 1.8
    const g = ctx.createGain()
    g.gain.value = 0.03 + Math.random() * 0.045
    src.connect(bp).connect(g).connect(this.master)
    src.start(now)
  }

  setMode(next: ArrivalSoundMode, zone: ArrivalAudioZone): void {
    this.mode = next
    if (next !== 'silent') {
      this.ensure()
      this.startBeds()
    }
    this.setEnvironment(zone)
  }

  setEnvironment(zone: ArrivalAudioZone): void {
    if (!this.ctx || !this.bedsStarted || !this.windGain || !this.hearthGain) return
    const now = this.ctx.currentTime
    const full = this.mode === 'full'
    const windTarget = !full ? 0.0001 : zone === 'outside' ? 0.14 : zone === 'porch' ? 0.055 : 0.008
    const hearthTarget = !full ? 0.0001 : zone === 'sanctuary' ? 0.19 : zone === 'porch' ? 0.018 : 0.0001
    this.windGain.gain.cancelScheduledValues(now)
    this.windGain.gain.setTargetAtTime(windTarget, now, 0.55)
    this.hearthGain.gain.cancelScheduledValues(now)
    this.hearthGain.gain.setTargetAtTime(hearthTarget, now, 0.65)
  }

  playStep(surface: ArrivalStepSurface, stepIndex: number): void {
    if (this.mode === 'silent') return
    const ctx = this.ensure()
    if (!ctx || !this.master) return
    const now = ctx.currentTime
    const alt = stepIndex % 2 === 0 ? 1 : 0.92

    if (surface === 'snow') {
      const len = Math.floor(ctx.sampleRate * 0.13)
      const buf = ctx.createBuffer(1, len, ctx.sampleRate)
      const d = buf.getChannelData(0)
      for (let i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.pow(Math.sin((i / len) * Math.PI), 0.75)
      }
      const src = ctx.createBufferSource()
      src.buffer = buf
      const bp = ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.value = 1350 * alt
      bp.Q.value = 0.85
      const g = ctx.createGain()
      g.gain.setValueAtTime(0.001, now)
      g.gain.linearRampToValueAtTime(0.11, now + 0.025)
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.13)
      src.connect(bp).connect(g).connect(this.master)
      src.start(now)

      const thud = ctx.createOscillator()
      thud.type = 'sine'
      thud.frequency.setValueAtTime(86 * alt, now)
      thud.frequency.exponentialRampToValueAtTime(42, now + 0.08)
      const tg = ctx.createGain()
      tg.gain.setValueAtTime(0.08, now)
      tg.gain.exponentialRampToValueAtTime(0.001, now + 0.085)
      thud.connect(tg).connect(this.master)
      thud.start(now)
      thud.stop(now + 0.09)
    } else if (surface === 'stone') {
      const thud = ctx.createOscillator()
      thud.type = 'triangle'
      thud.frequency.setValueAtTime(132 * alt, now)
      thud.frequency.exponentialRampToValueAtTime(58, now + 0.065)
      const tg = ctx.createGain()
      tg.gain.setValueAtTime(0.16, now)
      tg.gain.exponentialRampToValueAtTime(0.001, now + 0.07)
      thud.connect(tg).connect(this.master)
      thud.start(now)
      thud.stop(now + 0.075)
    } else if (surface === 'porch') {
      const osc = ctx.createOscillator()
      osc.type = 'sawtooth'
      osc.frequency.setValueAtTime(92, now)
      osc.frequency.linearRampToValueAtTime(76, now + 0.28)
      const bp = ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.value = 260
      bp.Q.value = 4.5
      const g = ctx.createGain()
      g.gain.setValueAtTime(0.001, now)
      g.gain.linearRampToValueAtTime(0.032, now + 0.05)
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.3)
      osc.connect(bp).connect(g).connect(this.master)
      osc.start(now)
      osc.stop(now + 0.32)
    } else {
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(104 * alt, now)
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.09)
      const lp = ctx.createBiquadFilter()
      lp.type = 'lowpass'
      lp.frequency.value = 220
      const g = ctx.createGain()
      g.gain.setValueAtTime(0.11, now)
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.1)
      osc.connect(lp).connect(g).connect(this.master)
      osc.start(now)
      osc.stop(now + 0.11)
    }
  }

  playWoodKnock(knockCount: 1 | 2 | 3): void {
    if (this.mode === 'silent') return
    const ctx = this.ensure()
    if (!ctx || !this.master) return
    const now = ctx.currentTime
    const shift = 1 + (knockCount - 1) * 0.03

    const body = ctx.createOscillator()
    body.type = 'triangle'
    body.frequency.setValueAtTime(142 * shift, now)
    body.frequency.exponentialRampToValueAtTime(56, now + 0.13)
    const bg = ctx.createGain()
    bg.gain.setValueAtTime(0.001, now)
    bg.gain.linearRampToValueAtTime(0.46, now + 0.004)
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.16)
    body.connect(bg).connect(this.master)
    body.start(now)
    body.stop(now + 0.17)

    const len = Math.floor(ctx.sampleRate * 0.055)
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const d = buf.getChannelData(0)
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.01))
    }
    const hit = ctx.createBufferSource()
    hit.buffer = buf
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 640 * shift
    bp.Q.value = 2.8
    const hg = ctx.createGain()
    hg.gain.setValueAtTime(0.36, now)
    hg.gain.exponentialRampToValueAtTime(0.001, now + 0.055)
    hit.connect(bp).connect(hg).connect(this.master)
    hit.start(now)

    ;[0.07, 0.15].forEach((delay, idx) => {
      const echo = ctx.createOscillator()
      echo.type = 'sine'
      echo.frequency.setValueAtTime(124 * shift, now + delay)
      echo.frequency.exponentialRampToValueAtTime(62, now + delay + 0.12)
      const eg = ctx.createGain()
      eg.gain.setValueAtTime(idx === 0 ? 0.09 : 0.035, now + delay)
      eg.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.14)
      echo.connect(eg).connect(this.master!)
      echo.start(now + delay)
      echo.stop(now + delay + 0.15)
    })
  }

  playDoorOpen(): void {
    if (this.mode === 'silent') return
    const ctx = this.ensure()
    if (!ctx || !this.master) return
    const now = ctx.currentTime

    const click = ctx.createOscillator()
    click.type = 'square'
    click.frequency.setValueAtTime(1120, now)
    click.frequency.exponentialRampToValueAtTime(280, now + 0.035)
    const clp = ctx.createBiquadFilter()
    clp.type = 'bandpass'
    clp.frequency.value = 1400
    const cg = ctx.createGain()
    cg.gain.setValueAtTime(0.11, now)
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.045)
    click.connect(clp).connect(cg).connect(this.master)
    click.start(now)
    click.stop(now + 0.05)

    const creak = ctx.createOscillator()
    creak.type = 'sawtooth'
    creak.frequency.setValueAtTime(108, now + 0.1)
    creak.frequency.linearRampToValueAtTime(138, now + 0.56)
    creak.frequency.linearRampToValueAtTime(96, now + 1.15)
    const cbp = ctx.createBiquadFilter()
    cbp.type = 'bandpass'
    cbp.frequency.value = 310
    cbp.Q.value = 5.2
    const crg = ctx.createGain()
    crg.gain.setValueAtTime(0.0001, now + 0.1)
    crg.gain.linearRampToValueAtTime(0.055, now + 0.3)
    crg.gain.exponentialRampToValueAtTime(0.0001, now + 1.2)
    creak.connect(cbp).connect(crg).connect(this.master)
    creak.start(now + 0.1)
    creak.stop(now + 1.22)

    ;[220, 330].forEach((freq, i) => {
      const bowl = ctx.createOscillator()
      bowl.type = 'sine'
      bowl.frequency.value = freq
      const bg = ctx.createGain()
      bg.gain.setValueAtTime(0.0001, now + 0.25)
      bg.gain.linearRampToValueAtTime(i === 0 ? 0.045 : 0.022, now + 1.1)
      bg.gain.exponentialRampToValueAtTime(0.0001, now + 3.2)
      bowl.connect(bg).connect(this.master!)
      bowl.start(now + 0.25)
      bowl.stop(now + 3.25)
    })
  }

  playParchment(): void {
    if (this.mode === 'silent') return
    const ctx = this.ensure()
    if (!ctx || !this.master) return
    const now = ctx.currentTime
    const len = Math.floor(ctx.sampleRate * 0.26)
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const d = buf.getChannelData(0)
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI) * 0.32
    }
    const src = ctx.createBufferSource()
    src.buffer = buf
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 1750
    bp.Q.value = 1.1
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.075, now)
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26)
    src.connect(bp).connect(g).connect(this.master)
    src.start(now)
  }
}

export const arrivalAudio = new ArrivalWorldAudio()

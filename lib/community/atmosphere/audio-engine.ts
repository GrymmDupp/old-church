// 100% client-side Web Audio API synthesized Sanctuary Soundscape & ASMR Light Micro-Sound Engine.
// Zero external audio files. Lazy AudioContext created only on explicit user gesture.

import {
  VIEWPOINT_PROXIMITY,
  type SoundLayerKey,
  type SoundLevels,
  type ViewpointId,
} from '@/lib/community/sanctuary/archetypes'

export type MicroSoundKind = 'parchment' | 'chime' | 'match' | 'snuff' | 'bowl' | 'footstep'

type ContinuousLayer = 'fire' | 'rain' | 'wind' | 'kettle'

class AtmosphereAudioEngine {
  private ctx: AudioContext | null = null
  private masterGain: GainNode | null = null
  private bedBus: GainNode | null = null
  private duckGain: GainNode | null = null
  private microBus: GainNode | null = null

  private layerGains: Partial<Record<ContinuousLayer, GainNode>> = {}
  private brownBuffer: AudioBuffer | null = null
  private whiteBuffer: AudioBuffer | null = null

  private bedRunning = false
  private bedActive = false
  private ducked = false
  private masterVolume = 0.4
  private viewpoint: ViewpointId = 'overview'
  private weather: 'clear' | 'rain' | 'snow' | 'fog' | 'storm' = 'clear'
  private floor: 'stone' | 'wood' | 'tile' | 'rug' = 'wood'
  private levels: SoundLevels = {
    fire: 0.55,
    rain: 0.35,
    wind: 0.25,
    kettle: 0,
    chimes: 0.2,
    bowl: 0.3,
    thunder: 0.45,
    foley: 0.5,
  }

  private timers: number[] = []
  private lastMicroAt: Record<string, number> = {}

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null
    if (this.ctx) return this.ctx
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return null
    try {
      const ctx = new Ctx()
      const master = ctx.createGain()
      master.gain.value = 0.0001
      master.connect(ctx.destination)

      const duck = ctx.createGain()
      duck.gain.value = 1
      duck.connect(master)

      const bed = ctx.createGain()
      bed.gain.value = 0.0001
      bed.connect(duck)

      const micro = ctx.createGain()
      micro.gain.value = 0.32
      micro.connect(master)

      this.ctx = ctx
      this.masterGain = master
      this.duckGain = duck
      this.bedBus = bed
      this.microBus = micro

      this.buildNoiseBuffers(ctx)
      return ctx
    } catch {
      return null
    }
  }

  private buildNoiseBuffers(ctx: AudioContext) {
    const sampleRate = ctx.sampleRate
    const length = sampleRate * 4 // 4s seamless-ish loop

    // White noise buffer
    const white = ctx.createBuffer(1, length, sampleRate)
    const wData = white.getChannelData(0)
    for (let i = 0; i < length; i++) {
      wData[i] = Math.random() * 2 - 1
    }
    this.whiteBuffer = white

    // Brown noise buffer (integrated white noise with gentle leak)
    const brown = ctx.createBuffer(1, length, sampleRate)
    const bData = brown.getChannelData(0)
    let lastOut = 0
    for (let i = 0; i < length; i++) {
      const w = Math.random() * 2 - 1
      lastOut = (lastOut + 0.02 * w) / 1.02
      bData[i] = lastOut * 3.2
    }
    this.brownBuffer = brown
  }

  private startContinuousNodes() {
    if (!this.ctx || !this.bedBus || !this.brownBuffer || !this.whiteBuffer) return
    if (this.bedRunning) return
    this.bedRunning = true
    const ctx = this.ctx

    // 1. Hearth Fire (low rumble brown noise)
    const fireSrc = ctx.createBufferSource()
    fireSrc.buffer = this.brownBuffer
    fireSrc.loop = true
    const fireFilter = ctx.createBiquadFilter()
    fireFilter.type = 'lowpass'
    fireFilter.frequency.value = 460
    const fireGain = ctx.createGain()
    fireGain.gain.value = 0.0001
    fireSrc.connect(fireFilter)
    fireFilter.connect(fireGain)
    fireGain.connect(this.bedBus)
    fireSrc.start()
    this.layerGains.fire = fireGain

    // 2. Rain on Glass (bandpassed + lowpassed white noise)
    const rainSrc = ctx.createBufferSource()
    rainSrc.buffer = this.whiteBuffer
    rainSrc.loop = true
    const rainBp = ctx.createBiquadFilter()
    rainBp.type = 'bandpass'
    rainBp.frequency.value = 2100
    rainBp.Q.value = 0.55
    const rainLp = ctx.createBiquadFilter()
    rainLp.type = 'lowpass'
    rainLp.frequency.value = 5200
    const rainGain = ctx.createGain()
    rainGain.gain.value = 0.0001
    rainSrc.connect(rainBp)
    rainBp.connect(rainLp)
    rainLp.connect(rainGain)
    rainGain.connect(this.bedBus)
    rainSrc.start()
    this.layerGains.rain = rainGain

    // 3. Forest Wind (brown noise through LFO-modulated bandpass)
    const windSrc = ctx.createBufferSource()
    windSrc.buffer = this.brownBuffer
    windSrc.loop = true
    const windBp = ctx.createBiquadFilter()
    windBp.type = 'bandpass'
    windBp.frequency.value = 380
    windBp.Q.value = 2.8
    const windLfo = ctx.createOscillator()
    windLfo.frequency.value = 0.07
    const windLfoGain = ctx.createGain()
    windLfoGain.gain.value = 140
    windLfo.connect(windLfoGain)
    windLfoGain.connect(windBp.frequency)
    windLfo.start()
    const windGain = ctx.createGain()
    windGain.gain.value = 0.0001
    windSrc.connect(windBp)
    windBp.connect(windGain)
    windGain.connect(this.bedBus)
    windSrc.start()
    this.layerGains.wind = windGain

    // 4. Simmering Kettle (warm low brown noise + subtle steam)
    const kettleSrc = ctx.createBufferSource()
    kettleSrc.buffer = this.brownBuffer
    kettleSrc.loop = true
    const kettleLp = ctx.createBiquadFilter()
    kettleLp.type = 'lowpass'
    kettleLp.frequency.value = 290
    const kettleGain = ctx.createGain()
    kettleGain.gain.value = 0.0001
    kettleSrc.connect(kettleLp)
    kettleLp.connect(kettleGain)
    kettleGain.connect(this.bedBus)
    kettleSrc.start()
    this.layerGains.kettle = kettleGain

    this.startStochasticLoops()
  }

  private startStochasticLoops() {
    this.clearTimers()

    // Hearth crackles & kettle bubbles (~450ms cadence, probabilistic)
    const crackleId = window.setInterval(() => {
      if (!this.bedActive || !this.ctx || this.ctx.state !== 'running') return
      const prox = VIEWPOINT_PROXIMITY[this.viewpoint]
      const fireLvl = this.levels.fire * (prox.fire ?? 0.85)
      if (fireLvl > 0.05 && Math.random() < 0.62) {
        this.spawnCrackle(fireLvl)
        if (Math.random() < 0.45) this.spawnCrackle(fireLvl * 0.7)
      }
      const kettleLvl = this.levels.kettle * (prox.kettle ?? 0.8)
      if (kettleLvl > 0.05 && Math.random() < 0.25) {
        this.spawnKettleBubble(kettleLvl)
      }
    }, 450)
    this.timers.push(crackleId)

    // Raindrops on glass: short bright taps over a quieter rain bed.
    const dropId = window.setInterval(() => {
      if (!this.bedActive || !this.ctx || this.ctx.state !== 'running') return
      const rainLvl = this.levels.rain
      if (rainLvl > 0.05 && Math.random() < 0.7) {
        this.spawnRaindrop(rainLvl)
      }
    }, 180)
    this.timers.push(dropId)

    // Wind chimes (every ~9s, probabilistic)
    const chimeId = window.setInterval(() => {
      if (!this.bedActive || !this.ctx || this.ctx.state !== 'running') return
      const prox = VIEWPOINT_PROXIMITY[this.viewpoint]
      const chimeLvl = this.levels.chimes * (prox.chimes ?? 0.8)
      if (chimeLvl > 0.05 && Math.random() < 0.5) {
        this.spawnWindChimes(chimeLvl)
      }
    }, 9000)
    this.timers.push(chimeId)

    // Ambient singing bowl (every ~38s, probabilistic)
    const bowlId = window.setInterval(() => {
      if (!this.bedActive || !this.ctx || this.ctx.state !== 'running') return
      const prox = VIEWPOINT_PROXIMITY[this.viewpoint]
      const bowlLvl = this.levels.bowl * (prox.bowl ?? 0.85)
      if (bowlLvl > 0.05 && Math.random() < 0.55) {
        this.spawnBowl(bowlLvl * 0.22, this.bedBus)
      }
    }, 38000)
    this.timers.push(bowlId)

    // Distant thunder (only in storm or rain, every ~26s)
    const thunderId = window.setInterval(() => {
      if (!this.bedActive || !this.ctx || this.ctx.state !== 'running') return
      if (this.weather !== 'storm' && this.weather !== 'rain') return
      const prox = VIEWPOINT_PROXIMITY[this.viewpoint]
      const tLvl = this.levels.thunder * (prox.thunder ?? 0.8)
      const chance = this.weather === 'storm' ? 0.55 : 0.2
      if (tLvl > 0.08 && Math.random() < chance) {
        this.spawnThunder(tLvl)
      }
    }, 26000)
    this.timers.push(thunderId)
  }

  private clearTimers() {
    for (const id of this.timers) window.clearInterval(id)
    this.timers = []
  }

  private spawnCrackle(level: number) {
    if (!this.ctx || !this.bedBus || !this.whiteBuffer) return
    const ctx = this.ctx
    const now = ctx.currentTime
    const src = ctx.createBufferSource()
    src.buffer = this.whiteBuffer
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 1800 + Math.random() * 2800
    bp.Q.value = 3.5
    const g = ctx.createGain()
    const dur = 0.02 + Math.random() * 0.045
    const amp = 0.07 * level * (0.4 + Math.random() * 0.6)
    g.gain.setValueAtTime(0.0001, now)
    g.gain.linearRampToValueAtTime(amp, now + 0.004)
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur)
    src.connect(bp)
    bp.connect(g)
    g.connect(this.bedBus)
    src.start(now, Math.random() * 2, dur + 0.01)
  }

  private spawnRaindrop(level: number) {
    if (!this.ctx || !this.bedBus) return
    const ctx = this.ctx
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(1400 + Math.random() * 2200, now)
    osc.frequency.exponentialRampToValueAtTime(700 + Math.random() * 400, now + 0.05)
    const g = ctx.createGain()
    const amp = 0.045 * level * (0.5 + Math.random() * 0.5)
    g.gain.setValueAtTime(0.0001, now)
    g.gain.exponentialRampToValueAtTime(amp, now + 0.004)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.055)
    osc.connect(g)
    g.connect(this.bedBus)
    osc.start(now)
    osc.stop(now + 0.07)
  }

  private spawnKettleBubble(level: number) {
    if (!this.ctx || !this.bedBus) return
    const ctx = this.ctx
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    const startFreq = 220 + Math.random() * 180
    osc.frequency.setValueAtTime(startFreq, now)
    osc.frequency.exponentialRampToValueAtTime(startFreq * 0.62, now + 0.08)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, now)
    g.gain.linearRampToValueAtTime(0.025 * level, now + 0.012)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.09)
    osc.connect(g)
    g.connect(this.bedBus)
    osc.start(now)
    osc.stop(now + 0.1)
  }

  private spawnWindChimes(level: number) {
    if (!this.ctx || !this.bedBus) return
    const ctx = this.ctx
    const notes = [784, 880, 1046.5, 1174.7, 1318.5, 1568]
    const count = 2 + Math.floor(Math.random() * 2)
    for (let i = 0; i < count; i++) {
      const start = ctx.currentTime + i * (0.08 + Math.random() * 0.14)
      const freq = notes[Math.floor(Math.random() * notes.length)]
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, start)
      const g = ctx.createGain()
      g.gain.setValueAtTime(0.0001, start)
      g.gain.linearRampToValueAtTime(0.022 * level, start + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, start + 2.2)
      osc.connect(g)
      g.connect(this.bedBus)
      osc.start(start)
      osc.stop(start + 2.3)
    }
  }

  private spawnBowl(peakGain: number, target: AudioNode | null) {
    if (!this.ctx || !target) return
    const ctx = this.ctx
    const now = ctx.currentTime
    const base = 228 + Math.random() * 34
    const partials = [
      { freq: base, amp: 1.0, dur: 6.2 },
      { freq: base + 1.8, amp: 0.7, dur: 5.8 },
      { freq: base * 2.756, amp: 0.25, dur: 3.4 },
    ]
    for (const p of partials) {
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(p.freq, now)
      const g = ctx.createGain()
      g.gain.setValueAtTime(0.0001, now)
      g.gain.linearRampToValueAtTime(peakGain * p.amp, now + 0.35)
      g.gain.exponentialRampToValueAtTime(0.0001, now + p.dur)
      osc.connect(g)
      g.connect(target)
      osc.start(now)
      osc.stop(now + p.dur + 0.1)
    }
  }

  private spawnThunder(level: number) {
    if (!this.ctx || !this.bedBus || !this.brownBuffer) return
    const ctx = this.ctx
    const now = ctx.currentTime
    const src = ctx.createBufferSource()
    src.buffer = this.brownBuffer
    src.loop = true
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 135
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, now)
    g.gain.linearRampToValueAtTime(0.16 * level, now + 0.5)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 5.8)
    src.connect(lp)
    lp.connect(g)
    g.connect(this.bedBus)
    src.start(now)
    src.stop(now + 6.0)
  }

  private applyGains() {
    if (!this.ctx || !this.masterGain || !this.bedBus || !this.duckGain) return
    const now = this.ctx.currentTime
    const safeMaster = Math.max(0.0001, Math.min(0.85, this.masterVolume))
    this.masterGain.gain.setTargetAtTime(safeMaster, now, 0.25)
    this.bedBus.gain.setTargetAtTime(this.bedActive ? 1.0 : 0.0001, now, 0.35)
    this.duckGain.gain.setTargetAtTime(this.ducked ? 0.14 : 1.0, now, this.ducked ? 0.25 : 0.45)

    const prox = VIEWPOINT_PROXIMITY[this.viewpoint]
    const weatherRainBoost = this.weather === 'rain' || this.weather === 'storm' ? 1.0 : 0.35
    const weatherWindBoost = this.weather === 'snow' || this.weather === 'fog' || this.weather === 'storm' ? 1.15 : 0.75

    const targets: Record<ContinuousLayer, number> = {
      fire: this.levels.fire * (prox.fire ?? 0.85) * 0.22,
      rain: this.levels.rain * (prox.rain ?? 0.75) * weatherRainBoost * 0.11,
      wind: this.levels.wind * (prox.wind ?? 0.7) * weatherWindBoost * 0.18,
      kettle: this.levels.kettle * (prox.kettle ?? 0.8) * 0.16,
    }
    for (const key of ['fire', 'rain', 'wind', 'kettle'] as ContinuousLayer[]) {
      const node = this.layerGains[key]
      if (node) {
        node.gain.setTargetAtTime(Math.max(0.0001, targets[key]), now, 0.35)
      }
    }
  }

  public async startBed(): Promise<boolean> {
    const ctx = this.ensureContext()
    if (!ctx) return false
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume()
      } catch {
        return false
      }
    }
    this.startContinuousNodes()
    this.bedActive = true
    this.applyGains()
    return true
  }

  public stopBed(): void {
    this.bedActive = false
    if (this.ctx && this.bedBus) {
      this.bedBus.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.25)
    }
  }

  public async suspendAll(): Promise<void> {
    if (!this.ctx) return
    try {
      if (this.masterGain) {
        this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.08)
      }
      if (this.ctx.state === 'running') {
        await this.ctx.suspend()
      }
    } catch {
      // ignore
    }
  }

  public async resumeIfActive(): Promise<void> {
    if (!this.ctx || !this.bedActive) return
    try {
      if (this.ctx.state === 'suspended') {
        await this.ctx.resume()
      }
      this.applyGains()
    } catch {
      // ignore
    }
  }

  public setVolume(vol0to100: number): void {
    this.masterVolume = Math.max(0, Math.min(100, vol0to100)) / 100
    this.applyGains()
  }

  public setLevels(levels: SoundLevels): void {
    this.levels = { ...levels }
    this.applyGains()
  }

  public setViewpoint(vp: ViewpointId): void {
    this.viewpoint = vp
    this.applyGains()
  }

  public setWeather(w: 'clear' | 'rain' | 'snow' | 'fog' | 'storm'): void {
    this.weather = w
    this.applyGains()
  }

  public setFloor(f: 'stone' | 'wood' | 'tile' | 'rug'): void {
    this.floor = f
  }

  public setDucked(ducked: boolean): void {
    this.ducked = ducked
    this.applyGains()
  }

  public isBedRunning(): boolean {
    return this.bedActive && !!this.ctx && this.ctx.state === 'running'
  }

  public playMicro(kind: MicroSoundKind): void {
    const nowMs = Date.now()
    if (nowMs - (this.lastMicroAt[kind] ?? 0) < 250) return
    this.lastMicroAt[kind] = nowMs

    const ctx = this.ensureContext()
    if (!ctx || !this.microBus || !this.whiteBuffer || !this.brownBuffer) return
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {})
    }
    this.applyGains()

    const now = ctx.currentTime
    const foleyScale = Math.max(0.2, this.levels.foley)

    if (kind === 'chime') {
      for (const [freq, amp] of [[1568, 0.09], [2093, 0.05]]) {
        const osc = ctx.createOscillator()
        osc.type = 'sine'
        osc.frequency.setValueAtTime(freq, now)
        const g = ctx.createGain()
        g.gain.setValueAtTime(0.0001, now)
        g.gain.linearRampToValueAtTime(amp * foleyScale, now + 0.008)
        g.gain.exponentialRampToValueAtTime(0.0001, now + 1.0)
        osc.connect(g)
        g.connect(this.microBus)
        osc.start(now)
        osc.stop(now + 1.05)
      }
      return
    }

    if (kind === 'parchment') {
      const src = ctx.createBufferSource()
      src.buffer = this.whiteBuffer
      const bp = ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.value = 2600
      bp.Q.value = 1.4
      const g = ctx.createGain()
      g.gain.setValueAtTime(0.0001, now)
      g.gain.linearRampToValueAtTime(0.09 * foleyScale, now + 0.04)
      g.gain.linearRampToValueAtTime(0.04 * foleyScale, now + 0.11)
      g.gain.linearRampToValueAtTime(0.07 * foleyScale, now + 0.16)
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.25)
      src.connect(bp)
      bp.connect(g)
      g.connect(this.microBus)
      src.start(now, Math.random(), 0.27)
      return
    }

    if (kind === 'match') {
      // Strike scrape
      const scrape = ctx.createBufferSource()
      scrape.buffer = this.whiteBuffer
      const bp = ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.value = 3200
      bp.Q.value = 2
      const sg = ctx.createGain()
      sg.gain.setValueAtTime(0.0001, now)
      sg.gain.linearRampToValueAtTime(0.11 * foleyScale, now + 0.025)
      sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.1)
      scrape.connect(bp)
      bp.connect(sg)
      sg.connect(this.microBus)
      scrape.start(now, 0, 0.12)

      // Soft warm ignition puff
      const puff = ctx.createBufferSource()
      puff.buffer = this.brownBuffer
      const lp = ctx.createBiquadFilter()
      lp.type = 'lowpass'
      lp.frequency.value = 420
      const pg = ctx.createGain()
      pg.gain.setValueAtTime(0.0001, now + 0.08)
      pg.gain.linearRampToValueAtTime(0.16 * foleyScale, now + 0.16)
      pg.gain.exponentialRampToValueAtTime(0.0001, now + 0.45)
      puff.connect(lp)
      lp.connect(pg)
      pg.connect(this.microBus)
      puff.start(now + 0.08, 0, 0.42)
      return
    }

    if (kind === 'snuff') {
      const puff = ctx.createBufferSource()
      puff.buffer = this.whiteBuffer
      const lp = ctx.createBiquadFilter()
      lp.type = 'lowpass'
      lp.frequency.value = 750
      const g = ctx.createGain()
      g.gain.setValueAtTime(0.0001, now)
      g.gain.linearRampToValueAtTime(0.07 * foleyScale, now + 0.03)
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18)
      puff.connect(lp)
      lp.connect(g)
      g.connect(this.microBus)
      puff.start(now, 0, 0.2)
      return
    }

    if (kind === 'bowl') {
      this.spawnBowl(0.16 * foleyScale, this.microBus)
      return
    }

    if (kind === 'footstep') {
      const cutoff = this.floor === 'stone' ? 180 : this.floor === 'tile' ? 280 : this.floor === 'rug' ? 130 : 230
      for (let i = 0; i < 2; i++) {
        const start = now + i * 0.19
        const src = ctx.createBufferSource()
        src.buffer = this.brownBuffer
        const lp = ctx.createBiquadFilter()
        lp.type = 'lowpass'
        lp.frequency.value = cutoff
        const g = ctx.createGain()
        g.gain.setValueAtTime(0.0001, start)
        g.gain.linearRampToValueAtTime(0.14 * foleyScale, start + 0.015)
        g.gain.exponentialRampToValueAtTime(0.0001, start + 0.095)
        src.connect(lp)
        lp.connect(g)
        g.connect(this.microBus)
        src.start(start, Math.random(), 0.11)
      }
    }
  }
}

let singleton: AtmosphereAudioEngine | null = null

export function getAtmosphereEngine(): AtmosphereAudioEngine {
  if (!singleton) singleton = new AtmosphereAudioEngine()
  return singleton
}

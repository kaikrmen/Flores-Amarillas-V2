// The garden is also a score. From left to right is time, from far to near is
// how high the note sounds. No recordings: every sound is made here.

const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19] // five notes that never fight
const ROOT = 261.63 // do

export const STEPS = 16
export const LOOP = 5.2 // seconds

export const stepOf = (across: number) => Math.round(((across + 1) / 2) * (STEPS - 1))
export const noteOf = (depth: number) => Math.round(((depth + 1) / 2) * (SCALE.length - 1))

export class Music {
  private ctx: AudioContext | null = null
  private out: GainNode | null = null

  /** Browsers only allow sound after a tap, so this is called from one. */
  start() {
    if (!this.ctx) {
      const ctx = new AudioContext()
      const out = ctx.createGain()
      out.gain.value = 0.5
      // A soft echo, like a courtyard.
      const delay = ctx.createDelay(1)
      const back = ctx.createGain()
      delay.delayTime.value = LOOP / STEPS
      back.gain.value = 0.28
      out.connect(ctx.destination)
      out.connect(delay)
      delay.connect(back).connect(delay)
      back.connect(ctx.destination)
      this.ctx = ctx
      this.out = out
    }
    void this.ctx.resume()
  }

  pause() {
    void this.ctx?.suspend()
  }

  dispose() {
    void this.ctx?.close()
    this.ctx = null
  }

  private voice(type: OscillatorType, from: number, to: number, seconds: number, loud: number, curve = 0.012) {
    const { ctx, out } = this
    if (!ctx || !out || ctx.state !== 'running') return
    const now = ctx.currentTime
    const tone = ctx.createOscillator()
    const gain = ctx.createGain()
    tone.type = type
    tone.frequency.setValueAtTime(from, now)
    tone.frequency.exponentialRampToValueAtTime(to, now + seconds * 0.7)
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(loud, now + curve)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds)
    tone.connect(gain).connect(out)
    tone.start(now)
    tone.stop(now + seconds + 0.05)
  }

  /** A thumb piano: one round tone and a short metal one on top. */
  note(step: number, loud = 1) {
    const pitch = ROOT * 2 ** (SCALE[step] / 12)
    this.voice('sine', pitch, pitch, 1.5, 0.5 * loud)
    this.voice('triangle', pitch * 2, pitch * 2, 0.5, 0.09 * loud, 0.006)
    this.voice('sine', pitch * 5.4, pitch * 5.4, 0.09, 0.07 * loud, 0.003)
  }

  drop() {
    const pitch = 700 + Math.random() * 900
    this.voice('sine', pitch, pitch * 1.7, 0.08, 0.05, 0.004)
  }

  meow() {
    this.voice('triangle', 520, 830, 0.22, 0.2, 0.05)
    setTimeout(() => this.voice('triangle', 830, 430, 0.4, 0.2, 0.03), 150)
  }
}

import * as THREE from 'three'
import { LOOP, Music, STEPS, noteOf, stepOf } from './music'
import { lampAt, paletteAt } from './palette'
import { chance, createPlants, type Uniforms } from './plants'
import { MAX_PLANTS } from './shaders'
import { LAST_STAGE, type Plant } from './store'
import { SPOUT, createBee, createCan, createCat, createDots, createLand } from './things'

export type Message = 'full' | 'close' | 'bloom' | 'planted' | 'watered' | 'meow' | 'grown'
export type Events = {
  /** The list of plants changed: save it and show it. */
  onPlants(plants: Plant[]): void
  onMessage(message: Message): void
}

type Living = { plant: Plant; growth: number; wet: number; glow: number; alive: number; leaving: boolean }
type Trip = { from: THREE.Vector3; to: THREE.Vector3; start: number; seconds: number; high: number; rest: number }
type Target =
  { kind: 'plant'; index: number } | { kind: 'cat' | 'none' } | { kind: 'soil'; x: number; z: number; across: number; depth: number }

const DROPS = 36
const FLIES = 18
const clamp = THREE.MathUtils.clamp
const ease = (t: number) => t * t * (3 - 2 * t)
const bell = (t: number) => 4 * t * (1 - t)

/** Same formula as groundHeight in shaders.ts. */
const ground = (x: number, z: number) =>
  0.16 * Math.sin(x * 0.55 + 0.6) * Math.cos(z * 0.5) - 0.012 * x * x - 0.03 * Math.max(0, -z - 1.5) ** 2

/** Reads a value from a list of steps, with a straight line between them. */
const between = (list: number[], at: number) => {
  const i = clamp(Math.floor(at), 0, list.length - 2)
  return list[i] + (list[i + 1] - list[i]) * clamp(at - i, 0, 1)
}

export class Garden {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(30, 1, 0.1, 80)
  private uniforms: Uniforms
  private living: Living[] = []
  private cat
  private bee
  private can
  private drops = createDots(DROPS, [1, 1, 1])
  private flies = createDots(FLIES, [1, 0.86, 0.35])
  private music = new Music()

  private time = 0
  private last = 0
  private frame = 0
  private slow = 0
  private ratio = 1
  private sharpest = 2
  private calm = false
  private dirty = true
  private playing = false
  private beat = 0
  private hour = 12
  private look = 2
  private half = { x: 4, near: 1.9, far: 2.3 }
  private pointer = new THREE.Vector2()
  private glance = new THREE.Vector2()
  private hover: { x: number; z: number } | null = null
  private queue: Living[] = []
  private pour: { target: Living; start: number; done: boolean } | null = null
  private canHome = new THREE.Vector3()
  private trip: Trip | null = null
  private errand: { start: number; from: THREE.Vector3; done: boolean; arrive(): void } | null = null
  private beeAt = new THREE.Vector3(3, 3, 1)
  private hop = -9
  private ray = new THREE.Raycaster()

  constructor(
    private canvas: HTMLCanvasElement,
    private events: Events,
  ) {
    THREE.ColorManagement.enabled = false // the shaders already speak in print colours
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' })
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace
    const vectors = () => ({ value: Array.from({ length: MAX_PLANTS }, () => new THREE.Vector4()) })
    const colour = () => ({ value: new THREE.Vector3() })
    this.uniforms = {
      uTime: { value: 0 },
      uWind: { value: 1 },
      uSun: { value: new THREE.Vector3(0, 1, 0) },
      uPointer: { value: new THREE.Vector3() },
      uRoot: vectors(),
      uHead: vectors(),
      uFace: vectors(),
      uGrow: vectors(),
      uInk: colour(),
      uTint: colour(),
      uPetal: colour(),
      uPetalDeep: colour(),
      uSeed: colour(),
      uLeaf: colour(),
      uEarth: colour(),
      uFar: colour(),
      uNear: colour(),
    }
    for (const face of this.uniforms.uFace.value as THREE.Vector4[]) face.set(0, 0, 1, 0)
    this.cat = createCat(this.uniforms)
    this.bee = createBee(this.uniforms)
    this.can = createCan(this.uniforms)
    this.scene.add(
      createLand(this.uniforms),
      createPlants(this.uniforms),
      this.cat.group,
      this.bee.group,
      this.can,
      this.drops.mesh,
      this.flies.mesh,
    )
    this.resize()
    this.setHour(12)
    document.addEventListener('visibilitychange', this.onVisibility)
    this.onVisibility()
  }

  // --------------------------------------------------- what the page can ask

  get plants(): Plant[] {
    return this.living.filter((l) => !l.leaving).map((l) => l.plant)
  }

  /** Replaces the garden. Everything grows again from the soil. */
  show(plants: Plant[]) {
    this.living = plants.map((plant, i) => ({
      plant: { ...plant },
      growth: this.calm ? plant.stage : -0.4 - i * 0.3,
      wet: 0,
      glow: 0,
      alive: 0,
      leaving: false,
    }))
    this.queue = []
    this.pour = null
    this.trip = null
    this.dirty = true
  }

  clear() {
    for (const l of this.living) l.leaving = true
    this.queue = []
    if (this.calm) this.living = []
    this.dirty = true
    this.events.onPlants([])
  }

  /** Plants a seed. Without a place, it looks for the one with most room. */
  plant(across?: number, depth?: number) {
    const plants = this.plants
    if (plants.length >= MAX_PLANTS) return this.events.onMessage('full')
    if (across === undefined || depth === undefined) {
      let best = -1
      for (let n = 0; n < 80; n++) {
        const a = chance(n * 3 + plants.length) * 1.9 - 0.95
        const d = chance(n * 7 + plants.length * 5) * 1.7 - 0.85
        const room = Math.min(9, ...plants.map((p) => this.apart(p, a, d)), this.fromCat(a, d))
        if (room > best) [best, across, depth] = [room, a, d]
      }
    } else {
      const a = across
      const d = depth
      if (plants.some((p) => this.apart(p, a, d) < 0.75)) return this.events.onMessage('close')
    }
    const plant = { across: across ?? 0, depth: depth ?? 0, stage: 0, seed: Math.floor(Math.random() * 36) }
    this.living = this.living.filter((l) => !l.leaving)
    this.living.push({ plant, growth: 0, wet: 0, glow: 0, alive: 0, leaving: false })
    if (this.playing) this.music.note(noteOf(plant.depth), 0.6)
    this.events.onPlants(this.plants)
    this.events.onMessage('planted')
    this.dirty = true
  }

  /** Sends the watering can to a plant. Each visit makes it grow one stage. */
  water(index: number) {
    const target = this.living.filter((l) => !l.leaving)[index]
    if (!target) return
    if (target.plant.stage >= LAST_STAGE) {
      target.glow = 1
      if (this.playing) this.music.note(noteOf(target.plant.depth))
      this.sendBee(target)
      this.dirty = true
      return this.events.onMessage('grown')
    }
    if (this.calm) return this.soak(target)
    if (this.queue.length < 4) this.queue.push(target)
  }

  setHour(hour: number) {
    this.hour = hour
    const inks = paletteAt(hour)
    const names = {
      uInk: inks.ink,
      uTint: inks.tint,
      uPetal: inks.petal,
      uPetalDeep: inks.petalDeep,
      uSeed: inks.seed,
      uLeaf: inks.leaf,
      uEarth: inks.earth,
      uFar: inks.far,
      uNear: inks.near,
    }
    for (const [name, colour] of Object.entries(names)) this.uniforms[name].value.set(...colour)
    const lamp = lampAt(hour)
    this.uniforms.uSun.value.set(lamp.x * 0.95, 0.3 + lamp.y * 0.75, 0.62).normalize()
    this.dirty = true
  }

  setPlaying(on: boolean) {
    this.playing = on
    if (on) this.music.start()
    else this.music.pause()
    this.beat = -0.4
    this.trip = null
    this.dirty = true
  }

  setCalm(calm: boolean) {
    this.calm = calm
    this.uniforms.uWind.value = calm ? 0 : 1
    if (calm) for (const l of this.living) l.growth = l.plant.stage
    this.dirty = true
  }

  /** The bee flies to the big letters at the top and calls you when it arrives. */
  beeToTitle(arrive: () => void) {
    if (this.calm || this.errand) return arrive()
    this.trip = null
    this.errand = { start: this.time, from: this.beeAt.clone(), done: false, arrive }
  }

  /** Draws one frame and gives you the canvas, to make a picture with it. */
  photo(width: number, height: number, draw: (canvas: HTMLCanvasElement) => void) {
    this.hover = null
    this.resize(width, height, 1)
    this.update(0)
    this.renderer.render(this.scene, this.camera)
    draw(this.canvas) // now: the browser wipes the canvas after this task
    this.resize()
    this.update(0)
    this.renderer.render(this.scene, this.camera)
  }

  resize(w = this.canvas.clientWidth, h = this.canvas.clientHeight, ratio?: number) {
    if (!w || !h) return
    // Sharp enough, but never more than about three million pixels.
    this.ratio = Math.min(window.devicePixelRatio || 1, this.sharpest, Math.sqrt(3.2e6 / (w * h)))
    this.renderer.setPixelRatio(ratio ?? this.ratio)
    this.renderer.setSize(w, h, false)
    const aspect = w / h
    // Wide screens see a wide field. Tall screens come closer.
    const wide = aspect > 1
    const width = wide ? Math.max(11.5, 6 * aspect) : 6.1
    const distance = width / aspect / (2 * Math.tan((this.camera.fov * Math.PI) / 360))
    this.camera.aspect = aspect
    this.camera.position.set(0, 1.4 + distance * 0.13, distance)
    this.look = (width / aspect) * (wide ? 0.345 : 0.5 - aspect * 0.16)
    this.camera.updateProjectionMatrix()
    this.half = { x: wide ? Math.min(width * 0.3, 5.2) : 2.1, near: wide ? 1.7 : 2, far: 2.2 }
    const cat = this.cat.group.position
    cat.set(wide ? -width * 0.365 : -1.85, 0, wide ? 1.1 : 2.3)
    this.canHome.set(wide ? width * 0.375 : 1.85, 0, wide ? 1.3 : 2.4)
    for (const thing of [cat, this.canHome]) thing.y = ground(thing.x, thing.z)
    this.canHome.y += 0.05
    this.cat.group.scale.setScalar(wide ? 1.05 : 0.95)
    this.dirty = true
  }

  // ------------------------------------------------------- pointer and touch

  /** x and y in pixels from the corner of the canvas. */
  point(x: number, y: number) {
    this.aim(x, y)
    const target = this.find(x, y)
    this.hover = target.kind === 'soil' && this.plants.length < MAX_PLANTS ? target : null
    this.dirty = true
    return target.kind
  }

  leave() {
    this.hover = null
    this.dirty = true
  }

  tap(x: number, y: number) {
    this.aim(x, y)
    const target = this.find(x, y)
    if (target.kind === 'plant') this.water(target.index)
    if (target.kind === 'soil') this.plant(target.across, target.depth)
    if (target.kind === 'cat') this.petCat()
    this.hover = null
  }

  petCat() {
    this.hop = this.time
    if (this.playing) this.music.meow()
    this.events.onMessage('meow')
    this.dirty = true
  }

  private aim(x: number, y: number) {
    this.pointer.set((x / this.canvas.clientWidth) * 2 - 1, 1 - (y / this.canvas.clientHeight) * 2)
  }

  private toScreen(x: number, y: number, z: number) {
    const v = new THREE.Vector3(x, y, z).project(this.camera)
    return [((v.x + 1) / 2) * this.canvas.clientWidth, ((1 - v.y) / 2) * this.canvas.clientHeight]
  }

  private find(x: number, y: number): Target {
    const cat = this.cat.group.position
    const top = this.toScreen(cat.x, cat.y + 1.45, cat.z)
    const foot = this.toScreen(cat.x, cat.y, cat.z)
    const onCat = Math.abs(x - foot[0]) < (foot[1] - top[1]) * 0.38 && y > top[1] && y < foot[1] + 6
    if (onCat) return { kind: 'cat' }

    // The closest plant, measured on the screen, with room for a finger.
    let best = { index: -1, far: 1 }
    const alive = this.living.filter((l) => !l.leaving)
    alive.forEach((l, index) => {
      const i = this.living.indexOf(l)
      const root = this.uniforms.uRoot.value[i] as THREE.Vector4
      const head = this.uniforms.uHead.value[i] as THREE.Vector4
      const [rx, ry] = this.toScreen(root.x, root.y, root.z)
      const [hx, hy] = this.toScreen(head.x, head.y, head.z)
      const [ex] = this.toScreen(head.x + head.w, head.y, head.z)
      const onHead = Math.hypot(x - hx, y - hy) / Math.max(26, Math.abs(ex - hx))
      const t = clamp((y - ry) / (hy - ry || 1), 0, 1)
      const onStem = Math.hypot(x - (rx + (hx - rx) * t), y - (ry + (hy - ry) * t)) / 24
      const far = Math.min(onHead, onStem)
      if (far < best.far) best = { index, far }
    })
    if (best.index >= 0) return { kind: 'plant', index: best.index }

    // Walk along the ray until it touches the soil.
    this.ray.setFromCamera(new THREE.Vector2((x / this.canvas.clientWidth) * 2 - 1, 1 - (y / this.canvas.clientHeight) * 2), this.camera)
    const { origin, direction } = this.ray.ray
    for (let t = 2; t < 50; t += 0.04) {
      const px = origin.x + direction.x * t
      const pz = origin.z + direction.z * t
      if (pz < -4) break
      if (origin.y + direction.y * t > ground(px, pz)) continue
      const across = px / this.half.x
      const depth = ((pz + this.half.far) / (this.half.near + this.half.far)) * 2 - 1
      if (Math.abs(across) > 1.06 || Math.abs(depth) > 1.18 || this.fromCat(across, depth) < 0.7) break
      const a = clamp(across, -1, 1)
      const d = clamp(depth, -1, 1)
      const [sx, sz] = this.spot(a, d)
      return { kind: 'soil', x: sx, z: sz, across: a, depth: d }
    }
    return { kind: 'none' }
  }

  private spot(across: number, depth: number): [number, number] {
    return [across * this.half.x, ((depth + 1) / 2) * (this.half.near + this.half.far) - this.half.far]
  }

  private apart(p: Plant, across: number, depth: number) {
    const [x, z] = this.spot(p.across, p.depth)
    const [x2, z2] = this.spot(across, depth)
    return Math.hypot(x - x2, z - z2)
  }

  private fromCat(across: number, depth: number) {
    const [x, z] = this.spot(across, depth)
    return Math.hypot(x - this.cat.group.position.x, z - this.cat.group.position.z)
  }

  // ------------------------------------------------------------- every frame

  private onVisibility = () => {
    cancelAnimationFrame(this.frame)
    if (document.hidden) return this.music.pause()
    if (this.playing) this.music.start()
    this.last = performance.now()
    this.frame = requestAnimationFrame(this.tick)
  }

  private tick = (now: number) => {
    this.frame = requestAnimationFrame(this.tick)
    const passed = now - this.last
    if (passed < 14) return // 60 frames per second are enough, also on faster screens
    this.last = now
    const dt = Math.min(passed / 1000, 0.06)
    this.time += dt
    if (this.calm && !this.playing && !this.dirty) return
    this.dirty = false
    this.measure(passed)
    this.update(dt)
    this.renderer.render(this.scene, this.camera)
  }

  /** If the phone cannot keep up, draw fewer pixels. */
  private measure(passed: number) {
    this.slow = passed > 22 && passed < 200 ? this.slow + 1 : Math.max(0, this.slow - 0.5)
    if (this.slow < 40 || this.ratio <= 1) return
    this.sharpest = Math.max(1, this.ratio - 0.3)
    this.slow = 0
    this.resize()
  }

  private update(dt: number) {
    const u = this.uniforms
    u.uTime.value = this.time
    u.uPointer.value.set(this.hover?.x ?? 0, this.hover?.z ?? 0, this.hover ? 1 : 0)
    this.living = this.living.filter((l) => !(l.leaving && l.alive < 0.02))

    // The camera leans a little towards the pointer, so that you feel the depth.
    if (!this.calm) this.glance.lerp(this.pointer, 1 - Math.exp(-dt * 3))
    this.camera.position.x = this.glance.x * 0.55
    this.camera.lookAt(this.glance.x * 0.12, this.look + this.glance.y * 0.06, 0)
    this.camera.updateMatrixWorld()

    for (let i = 0; i < MAX_PLANTS; i++) this.updatePlant(i, dt)
    if (this.playing) this.updateMusic(dt)
    this.updateCan()
    this.updateBee(dt)
    this.updateCat()
    this.updateFlies()
  }

  private updatePlant(i: number, dt: number) {
    const u = this.uniforms
    const root = u.uRoot.value[i] as THREE.Vector4
    const head = u.uHead.value[i] as THREE.Vector4
    const face = u.uFace.value[i] as THREE.Vector4
    const grow = u.uGrow.value[i] as THREE.Vector4
    const l = this.living[i]
    if (!l) {
      grow.set(0, 0, 0, 0)
      root.w = 0
      head.w = 0
      return
    }
    const { plant } = l
    l.alive += ((l.leaving ? 0 : 1) - l.alive) * (this.calm ? 1 : 1 - Math.exp(-dt * 5))
    const left = plant.stage - l.growth
    l.growth += this.calm ? left : clamp(left, -1, Math.min(1, 0.25 + left)) * dt * 0.95
    l.wet = Math.max(0, l.wet - dt * 0.12)
    l.glow = this.calm && !this.playing ? 0 : Math.max(0, l.glow - dt * 1.8)

    const g = Math.max(0, l.growth)
    const r = (n: number) => chance(plant.seed * 17 + n)
    const tall = between([0.03, 0.42, 1.05, 1.7, 2 + r(1) * 0.85], g) * l.alive
    const size = between([0, 0, 0.12, 0.62, 1], g) * (0.88 + r(2) * 0.2) * (this.camera.aspect < 1 ? 0.92 : 1) * l.alive
    const open = ease(clamp((g - 3.1) / 0.9, 0, 1))
    const [x, z] = this.spot(plant.across, plant.depth)
    const y = ground(x, z)
    const breeze = Math.sin(this.time * 1.1 + x * 0.8) + Math.sin(this.time * 2.3 + x) * 0.35
    const lean = (r(3) - 0.5) * 0.25 * tall + u.uWind.value * breeze * 0.05 * tall

    root.set(x, y + 0.02, z, 0.062)
    head.set(x + lean, y + tall + 0.05, z + 0.06 * tall, size)
    // Open flowers look at the sun, but not so much that you lose their face.
    const lamp = lampAt(this.hour)
    const turn = (r(4) - 0.5) * 0.3
    const gaze = lamp.day ? new THREE.Vector3(lamp.x * 0.55 + turn, 0.1 + lamp.y * 0.28, 1) : new THREE.Vector3(turn, -0.18, 1)
    gaze.lerp(new THREE.Vector3(0.1, 1, 0.35), 1 - open).normalize()
    face.set(gaze.x, gaze.y, gaze.z, open * (lamp.day ? 1 : 0.82)) // at night they close a little
    grow.set(g, l.wet, l.alive, l.glow)
  }

  private soak(l: Living) {
    if (l.plant.stage >= LAST_STAGE || l.leaving) return
    l.plant = { ...l.plant, stage: l.plant.stage + 1 }
    l.wet = 1
    if (this.playing) this.music.note(noteOf(l.plant.depth))
    this.events.onPlants(this.plants)
    this.events.onMessage(l.plant.stage === LAST_STAGE ? 'bloom' : 'watered')
    this.dirty = true
  }

  /** The spot in front of the seeds of a plant, where a bee can stand. */
  private headOf(l: Living) {
    const i = this.living.indexOf(l)
    const head = this.uniforms.uHead.value[i] as THREE.Vector4
    const face = this.uniforms.uFace.value[i] as THREE.Vector4
    const out = 0.24 * head.w + 0.06
    return new THREE.Vector3(head.x + face.x * out, head.y + face.y * out, head.z + face.z * out)
  }

  private updateMusic(dt: number) {
    const before = this.beat
    this.beat += dt
    for (const l of this.living) {
      if (l.leaving || l.plant.stage < 1) continue
      const when = (stepOf(l.plant.across) / STEPS) * LOOP
      // Has the needle passed over this plant since the last frame?
      const turns = (t: number) => Math.floor((t - when) / LOOP)
      if (this.beat < when || turns(this.beat) === turns(before)) continue
      l.glow = 1
      this.music.note(noteOf(l.plant.depth), l.plant.stage / LAST_STAGE)
    }
  }

  private updateCan() {
    const can = this.can
    if (!this.pour && this.queue.length) this.pour = { target: this.queue.shift()!, start: this.time, done: false }
    const data = this.drops.data.array as Float32Array
    const i = this.pour ? this.living.indexOf(this.pour.target) : -1
    if (!this.pour || i < 0) {
      this.pour = null
      can.position.copy(this.canHome)
      can.rotation.set(0, 0.35, 0)
      data.fill(0)
      this.drops.data.needsUpdate = true
      return
    }
    const t = this.time - this.pour.start
    const root = this.uniforms.uRoot.value[i] as THREE.Vector4
    const head = this.uniforms.uHead.value[i] as THREE.Vector4
    const over = new THREE.Vector3(root.x + 0.95, Math.max(head.y + 0.35, root.y + 1.1), root.z + 0.3)
    const go = ease(clamp(t / 0.7, 0, 1)) - ease(clamp((t - 2.15) / 0.7, 0, 1))
    const tilt = ease(clamp((t - 0.5) / 0.35, 0, 1)) - ease(clamp((t - 1.85) / 0.35, 0, 1))
    can.position.lerpVectors(this.canHome, over, go)
    can.position.y += bell(go) * 0.5
    can.rotation.set(0, 0.35 * (1 - go), tilt * 0.85)
    const spout = SPOUT.clone().applyEuler(can.rotation).add(can.position)
    for (let k = 0; k < DROPS; k++) {
      const age = t - 0.8 - (k / DROPS) * 1.05
      const y = spout.y - age * 0.6 - 4.2 * age * age
      const on = age > 0 && y > root.y
      if (on && age < 0.02 && k % 4 === 0 && this.playing) this.music.drop()
      const x = spout.x - age * (0.3 + chance(k) * 0.5)
      const z = spout.z + (chance(k + 50) - 0.5) * 0.24 - age * 0.35
      data.set([x, y, z, on ? 0.042 : 0], k * 4)
    }
    this.drops.data.needsUpdate = true
    if (t > 1.35 && !this.pour.done) {
      this.pour.done = true
      this.soak(this.pour.target)
    }
    if (t > 2.85) this.pour = null
  }

  private sendBee(l: Living) {
    const to = this.headOf(l)
    this.trip = { from: this.beeAt.clone(), to, start: this.time, seconds: 0.5 + this.beeAt.distanceTo(to) * 0.3, high: 0.7, rest: 4.5 }
  }

  private updateBee(dt: number) {
    const at = this.beeAt
    const was = at.x
    let flying = true
    const singers = this.living.filter((l) => l.plant.stage >= 1 && !l.leaving && l.alive > 0.5)
    if (this.errand) flying = this.flyToTitle(at)
    else if (this.playing && singers.length) this.flyWithMusic(at, singers)
    else if (this.trip) {
      const { from, to, start, seconds, high, rest } = this.trip
      const t = clamp((this.time - start) / seconds, 0, 1)
      at.lerpVectors(from, to, ease(t))
      at.y += bell(t) * high + Math.sin(this.time * 9) * 0.04 * (1 - t)
      at.z += bell(t) * 0.5
      flying = t < 1
      if (this.time > start + seconds + rest) this.trip = null
    } else {
      const blooms = this.living.filter((l) => l.plant.stage === LAST_STAGE && l.growth > 3.8 && !l.leaving)
      if (blooms.length) this.sendBee(blooms[Math.floor(Math.random() * blooms.length)])
      else {
        const t = this.time * 0.5
        const wander = new THREE.Vector3(Math.sin(t) * this.half.x * 0.7, 2 + Math.sin(t * 2.3) * 0.4, 0.8 + Math.cos(t * 1.3) * 0.8)
        at.lerp(wander, this.calm ? 1 : 1 - Math.exp(-dt * 1.5))
      }
    }
    const { group, wings } = this.bee
    group.position.copy(at)
    group.scale.setScalar(this.camera.aspect < 1 ? 1.15 : 1.05)
    const speed = (at.x - was) / Math.max(dt, 0.001)
    if (Math.abs(speed) > 0.15) group.rotation.y = speed > 0 ? 0.3 : Math.PI - 0.3
    group.rotation.z = flying ? 0.15 : Math.sin(this.time * 14) * 0.06
    const beat = flying && !this.calm ? 0.5 + Math.sin(this.time * 70) * 0.6 : 0.95
    wings.forEach((wing, k) => (wing.rotation.x = (k ? 1 : -1) * beat))
  }

  /** While the garden sings, the bee is the needle of the record player. */
  private flyWithMusic(at: THREE.Vector3, singers: Living[]) {
    const stops = singers.map((l) => ({ l, when: (stepOf(l.plant.across) / STEPS) * LOOP })).sort((a, b) => a.when - b.when)
    const now = ((this.beat % LOOP) + LOOP) % LOOP
    const n = stops.findIndex((s) => s.when > now)
    const next = stops[Math.max(0, n)]
    const prev = stops[(n <= 0 ? stops.length : n) - 1]
    const span = (next.when - prev.when + LOOP) % LOOP || LOOP
    const t = ((now - prev.when + LOOP) % LOOP) / span
    const a = this.headOf(prev.l)
    const b = this.headOf(next.l)
    at.lerpVectors(a, b, ease(t))
    at.y += bell(t) * (0.3 + a.distanceTo(b) * 0.22)
    at.z += bell(t) * 0.6
  }

  private flyToTitle(at: THREE.Vector3) {
    const { start, from, arrive, done } = this.errand!
    const t = clamp((this.time - start) / 2.4, 0, 1)
    const wide = this.half.x * 0.9
    const high = this.look * (this.camera.aspect < 1 ? 2 : 1.95)
    // Up to the first letter, along the whole word, and then back to work.
    if (t < 0.35) {
      at.lerpVectors(from, new THREE.Vector3(-wide, high, 0.5), ease(t / 0.35))
    } else {
      const k = (t - 0.35) / 0.65
      at.set(-wide + k * wide * 2, high + Math.sin(k * 14) * 0.16, 0.5)
    }
    if (t >= 0.35 && !done) {
      this.errand!.done = true
      arrive()
    }
    if (t >= 1) this.errand = null
    return true
  }

  private updateCat() {
    const { group, head, face, pupils, tail } = this.cat
    const since = this.time - this.hop
    const jump = since < 0.5 && !this.calm ? bell(since / 0.5) * 0.45 : 0
    group.position.y = ground(group.position.x, group.position.z) + jump
    group.rotation.y = 0.28
    // It follows the bee, unless your pointer is close.
    const [cx, cy] = this.toScreen(group.position.x, group.position.y + 1, group.position.z)
    const px = ((this.pointer.x + 1) / 2) * this.canvas.clientWidth
    const py = ((1 - this.pointer.y) / 2) * this.canvas.clientHeight
    const near = Math.hypot(px - cx, py - cy) < 260
    const dx = near ? (px - cx) / 130 : this.beeAt.x - group.position.x
    const dy = near ? (cy - py) / 130 : this.beeAt.y - group.position.y - 1
    head.rotation.y = clamp(dx * 0.22, -0.65, 0.65) - 0.2
    head.rotation.x = clamp(-dy * 0.16, -0.4, 0.3)
    pupils.position.set(clamp(dx * 0.02, -0.035, 0.035), clamp(dy * 0.012, -0.02, 0.025), 0)
    const blink = !this.calm && (this.time % 4.3 < 0.13 || (since < 1.6 && since > 0.5))
    face.scale.y = blink ? 0.12 : 1
    const speed = since < 2 ? 7 : 1.5
    tail.forEach((piece, i) => {
      const k = i / (tail.length - 1)
      const sway = this.calm ? 0.4 : Math.sin(this.time * speed - k * 1.8)
      piece.position.set(0.34 + k * 0.4 + sway * k * k * 0.2, 0.1 + k * k * 0.85 + Math.sin(k * 3) * 0.08, -0.12 - k * 0.1)
    })
  }

  private updateFlies() {
    const dark = this.hour < 5.5 || this.hour > 19.8
    const data = this.flies.data.array as Float32Array
    for (let k = 0; k < FLIES; k++) {
      const t = this.time * (0.2 + chance(k) * 0.2) + k * 9
      const on = dark ? (this.calm ? 0.8 : Math.max(0, Math.sin(this.time * 1.4 + k * 2))) : 0
      const x = Math.sin(t) * 2 * chance(k + 3) + (chance(k + 8) - 0.5) * this.half.x * 2.4
      const y = 0.7 + chance(k + 4) * 2.4 + Math.sin(t * 1.7) * 0.3
      data.set([x, y, Math.cos(t * 0.8) * 1.6 + 0.8, on * 0.05], k * 4)
    }
    this.flies.data.needsUpdate = true
  }

  dispose() {
    cancelAnimationFrame(this.frame)
    document.removeEventListener('visibilitychange', this.onVisibility)
    this.music.dispose()
    this.scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return
      o.geometry.dispose()
      ;(o.material as THREE.Material).dispose()
    })
    this.renderer.dispose()
  }
}

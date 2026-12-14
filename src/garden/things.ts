import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { SHADOW, material, type Uniforms, chance } from './plants'
import * as glsl from './shaders'

type Colour = [number, number, number]
const FUR: Colour = [-1, 0, 0] // the shader reads this as "black, with carved hairs"
const YELLOW: Colour = [1, 0.82, 0.1]
const PALE: Colour = [1, 0.95, 0.8]
const PINK: Colour = [1, 0.55, 0.55]
const INK: Colour = [0.06, 0.09, 0.2]

function paint(geometry: THREE.BufferGeometry, colour: Colour) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry
  const count = g.getAttribute('position').count
  g.deleteAttribute('uv')
  g.setAttribute(
    'aColour',
    new THREE.BufferAttribute(
      new Float32Array(count * 3).map((_, i) => colour[i % 3]),
      3,
    ),
  )
  return g
}

const ball = (x: number, y: number, z: number, sx: number, sy: number, sz: number, colour: Colour, detail = 14) =>
  paint(new THREE.SphereGeometry(1, detail, Math.ceil(detail * 0.7)).scale(sx, sy, sz).translate(x, y, z), colour)

/** A shape with its ink outline and its shadow on the ground. */
function solid(parts: THREE.BufferGeometry[], uniforms: Uniforms, { lines = 14, slant = 0.35, outline = 0.02, shadow = true } = {}) {
  const geometry = mergeGeometries(parts)
  const group = new THREE.Group()
  const make = (fat: number, extra: THREE.ShaderMaterialParameters, order: number) => {
    const mesh = new THREE.Mesh(
      geometry,
      material(
        glsl.solidVertex,
        glsl.solidFragment,
        { ...uniforms, uFat: { value: fat }, uLines: { value: lines }, uSlant: { value: slant } },
        extra,
      ),
    )
    mesh.frustumCulled = false
    mesh.renderOrder = order
    group.add(mesh)
  }
  make(0, {}, 2)
  make(outline, { side: THREE.BackSide }, 2)
  if (shadow) make(0, SHADOW, 1)
  return group
}

// --------------------------------------------------------------------- cat

export function createCat(uniforms: Uniforms) {
  const cat = new THREE.Group()
  const profile = [
    [0, 0],
    [0.34, 0],
    [0.42, 0.12],
    [0.41, 0.34],
    [0.31, 0.62],
    [0.2, 0.84],
    [0, 0.92],
  ].map(([x, y]) => new THREE.Vector2(x, y))
  const body = solid(
    [
      paint(new THREE.LatheGeometry(new THREE.SplineCurve(profile).getPoints(16), 18).scale(1, 1, 0.9), FUR),
      ball(-0.13, 0.2, 0.3, 0.1, 0.3, 0.1, FUR),
      ball(0.13, 0.2, 0.3, 0.1, 0.3, 0.1, FUR),
      ball(-0.13, 0.05, 0.4, 0.11, 0.07, 0.13, FUR),
      ball(0.13, 0.05, 0.4, 0.11, 0.07, 0.13, FUR),
    ],
    uniforms,
  )
  const ear = (side: number) =>
    paint(
      new THREE.ConeGeometry(0.13, 0.28, 4)
        .rotateY(0.8)
        .rotateZ(-side * 0.25)
        .translate(side * 0.2, 0.3, 0),
      FUR,
    )
  const inner = (side: number) => paint(new THREE.ConeGeometry(0.06, 0.15, 3).rotateZ(-side * 0.25).translate(side * 0.2, 0.3, 0.08), PINK)
  const head = solid(
    [ball(0, 0, 0, 0.36, 0.3, 0.3, FUR, 20), ear(-1), ear(1), inner(-1), inner(1), ball(0, -0.07, 0.3, 0.04, 0.028, 0.03, PINK, 8)],
    uniforms,
    { lines: 16 },
  )
  head.position.set(0, 1.02, 0.08)

  const eyes = new THREE.Group()
  const pupils = new THREE.Group()
  for (const side of [-1, 1]) {
    eyes.add(solid([ball(side * 0.145, 0.04, 0.245, 0.092, 0.092, 0.05, YELLOW)], uniforms, { lines: 0, outline: 0, shadow: false }))
    pupils.add(solid([ball(side * 0.145, 0.04, 0.287, 0.03, 0.075, 0.02, INK, 10)], uniforms, { lines: 0, outline: 0, shadow: false }))
  }
  const face = new THREE.Group()
  face.add(eyes, pupils)
  head.add(face)
  const whiskers = [-1, 1].flatMap((s) =>
    [-1, 0, 1].map((k) =>
      paint(
        new THREE.CylinderGeometry(0.006, 0.006, 0.34, 4).rotateZ(Math.PI / 2 + k * 0.14 * s).translate(s * 0.38, -0.08 + k * 0.04, 0.2),
        INK,
      ),
    ),
  )
  head.add(solid(whiskers, uniforms, { outline: 0, shadow: false }))

  // The tail is a tight row of balls pushed left and right by a sine wave.
  const tail: THREE.Object3D[] = []
  for (let i = 0; i < 18; i++) {
    const r = 0.088 - i * 0.0015
    const piece = solid([ball(0, 0, 0, r, r, r, FUR, 8)], uniforms, { lines: 0 })
    tail.push(piece)
    cat.add(piece)
  }
  cat.add(body, head)
  return { group: cat, head, face, pupils, tail }
}
export type Cat = ReturnType<typeof createCat>

// --------------------------------------------------------------------- bee

export function createBee(uniforms: Uniforms) {
  const group = new THREE.Group()
  group.add(
    solid(
      [
        ball(0.17, 0.01, 0, 0.115, 0.115, 0.115, INK, 12),
        ...[-1, 1].flatMap((s) => [
          ball(0.215, 0.035, s * 0.085, 0.034, 0.04, 0.03, PALE, 8),
          ball(0.228, 0.035, s * 0.108, 0.014, 0.02, 0.012, INK, 6),
          paint(new THREE.CylinderGeometry(0.008, 0.008, 0.15, 4).rotateZ(-0.6).translate(0.25, 0.14, s * 0.05), INK),
          ball(0.293, 0.205, s * 0.05, 0.02, 0.02, 0.02, INK, 6),
        ]),
        ball(0.05, 0, 0, 0.1, 0.12, 0.12, YELLOW, 10),
        ball(-0.04, 0, 0, 0.09, 0.135, 0.135, INK, 10),
        ball(-0.13, 0, 0, 0.1, 0.12, 0.12, YELLOW, 10),
        ball(-0.22, 0, 0, 0.08, 0.08, 0.08, INK, 10),
      ],
      uniforms,
      { lines: 0, outline: 0.016 },
    ),
  )
  const wings = [-1, 1].map((side) => {
    const wing = solid([ball(0, 0.13, 0, 0.075, 0.15, 0.015, PALE, 10)], uniforms, { lines: 0, outline: 0.013, shadow: false })
    wing.position.set(0.01, 0.07, side * 0.05)
    group.add(wing)
    return wing
  })
  return { group, wings }
}

// ------------------------------------------------------------ watering can

/** The tip of the spout, so the drops know where to start. */
export const SPOUT = new THREE.Vector3(-0.74, 0.62, 0)

export function createCan(uniforms: Uniforms) {
  const tube = (from: THREE.Vector3, to: THREE.Vector3, r0: number, r1: number) => {
    const g = new THREE.CylinderGeometry(r1, r0, from.distanceTo(to), 10)
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize()))
    const m = from.clone().add(to).multiplyScalar(0.5)
    return g.translate(m.x, m.y, m.z)
  }
  const rose = new THREE.Vector3(-0.64, 0.55, 0)
  return solid(
    [
      paint(new THREE.CylinderGeometry(0.28, 0.33, 0.5, 20).translate(0, 0.25, 0), PALE),
      paint(new THREE.TorusGeometry(0.325, 0.025, 6, 22).rotateX(Math.PI / 2).translate(0, 0.07, 0), YELLOW),
      paint(new THREE.TorusGeometry(0.285, 0.025, 6, 22).rotateX(Math.PI / 2).translate(0, 0.49, 0), YELLOW),
      paint(tube(new THREE.Vector3(-0.24, 0.14, 0), rose, 0.075, 0.04), PALE),
      paint(tube(rose, SPOUT, 0.04, 0.12), YELLOW),
      paint(new THREE.TorusGeometry(0.21, 0.035, 8, 18, Math.PI * 1.25).rotateZ(-Math.PI * 0.6).translate(0.3, 0.32, 0), YELLOW),
    ],
    uniforms,
    { lines: 13, slant: 0.06, outline: 0.022 },
  )
}

// ------------------------------------------------------- soil, hills, grass

export function createLand(uniforms: Uniforms) {
  const group = new THREE.Group()
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(44, 13, 120, 50).rotateX(-Math.PI / 2).translate(0, 0, 1.2),
    material(glsl.groundVertex, glsl.groundFragment, uniforms),
  )
  ground.frustumCulled = false
  group.add(ground)

  const hill = (z: number, y: number, seed: number, colour: THREE.IUniform) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(90, 14).translate(0, -5, 0),
      material(glsl.hillVertex, glsl.hillFragment, { ...uniforms, uHill: colour, uSeedHill: { value: seed } }),
    )
    mesh.position.set(0, y, z)
    mesh.renderOrder = -1
    group.add(mesh)
  }
  hill(-16, 0.1, 1.2, uniforms.uFar)
  hill(-10, -0.75, 4.1, uniforms.uNear)

  const blades: number[] = []
  for (let i = 0; i < 520; i++) {
    const front = i % 5 === 0
    blades.push(
      (chance(i) - 0.5) * 30,
      front ? 3.1 + chance(i + 900) * 1.6 : -3.4 - chance(i + 500) * 1.3,
      0.14 + chance(i + 99) * 0.3,
      chance(i + 7),
    )
  }
  const blade = new THREE.BufferGeometry().setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 0, 1, 0]), 3),
  )
  const grass = new THREE.InstancedBufferGeometry()
  grass.setAttribute('position', blade.getAttribute('position'))
  grass.setAttribute('aBlade', new THREE.InstancedBufferAttribute(new Float32Array(blades), 4))
  grass.instanceCount = blades.length / 4
  const mesh = new THREE.Mesh(grass, material(glsl.grassVertex, glsl.grassFragment, uniforms, { side: THREE.DoubleSide }))
  mesh.frustumCulled = false
  group.add(mesh)
  return group
}

/** Small flat circles that always look at you: water drops and fireflies. */
export function createDots(count: number, colour: Colour) {
  const geometry = new THREE.InstancedBufferGeometry()
  const circle = new THREE.CircleGeometry(1, 8)
  geometry.index = circle.index
  geometry.setAttribute('position', circle.getAttribute('position'))
  const data = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage)
  geometry.setAttribute('aDrop', data)
  geometry.instanceCount = count
  const mesh = new THREE.Mesh(geometry, material(glsl.dropVertex, glsl.dropFragment, { uDrop: { value: new THREE.Vector3(...colour) } }))
  mesh.frustumCulled = false
  mesh.renderOrder = 3
  return { mesh, data }
}

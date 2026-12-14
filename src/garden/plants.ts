import * as THREE from 'three'
import * as glsl from './shaders'

const { MAX_PLANTS } = glsl
export type Uniforms = Record<string, THREE.IUniform>

const PETALS = 21
const SEPALS = 13
const SEEDS = 170
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5)) // 137.5 degrees

/** The same "random" number every time, so that a flower keeps its face. */
export const chance = (n: number) => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453
  return s - Math.floor(s)
}

export function material(vertexShader: string, fragmentShader: string, uniforms: Uniforms, extra: THREE.ShaderMaterialParameters = {}) {
  return new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, ...extra })
}

/** The options of the shadow pass: the same shape, flattened on the soil. */
export const SHADOW: THREE.ShaderMaterialParameters = {
  defines: { SHADOW: 1 },
  side: THREE.DoubleSide,
  polygonOffset: true,
  polygonOffsetFactor: -2,
  polygonOffsetUnits: -4,
}

function instanced(base: THREE.BufferGeometry, count: number, attributes: Record<string, [number[], number]>) {
  const geometry = new THREE.InstancedBufferGeometry()
  geometry.index = base.index
  geometry.setAttribute('position', base.getAttribute('position'))
  if (base.getAttribute('normal')) geometry.setAttribute('normal', base.getAttribute('normal'))
  for (const [name, [values, size]] of Object.entries(attributes))
    geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(values), size))
  geometry.instanceCount = count
  return geometry
}

/** A grid that goes from -1 to 1 across and from 0 to 1 along. */
function sheet(across: number, along: number) {
  return new THREE.PlaneGeometry(2, 1, across, along).translate(0, 0.5, 0)
}

/**
 * The seven plants. They are always seven: the ones that are not planted yet
 * have size zero. Each part is one single draw call for the whole garden.
 */
export function createPlants(uniforms: Uniforms) {
  const group = new THREE.Group()
  const add = (geometry: THREE.BufferGeometry, m: THREE.Material, order = 0) => {
    const mesh = new THREE.Mesh(geometry, m)
    mesh.frustumCulled = false // the shaders move everything, three.js cannot know where
    mesh.renderOrder = order
    group.add(mesh)
  }
  const plants = [...Array(MAX_PLANTS).keys()]

  const petal: number[] = []
  const look: number[] = []
  const leaf: number[] = []
  const born: number[] = []
  const seed: number[] = []
  const turn: number[] = []
  for (const i of plants) {
    for (let k = 0; k < PETALS * 2; k++) {
      const back = k % 2
      const r = chance(i * 97 + k)
      petal.push(i, ((k + (r - 0.5) * 0.7) / (PETALS * 2)) * Math.PI * 2, 0.64 + r * 0.14 + back * 0.05, 0.125 + chance(k + i * 31) * 0.03)
      look.push(back, r, chance(i * 13 + k * 7))
    }
    for (let k = 0; k < SEPALS; k++) {
      petal.push(i, (k / SEPALS) * Math.PI * 2, 0.42, 0.15)
      look.push(2, chance(k * 5 + i), 0.5)
    }
    for (let k = 0; k < 6; k++) {
      leaf.push(i, 0.2 + k * 0.125, k * 2.4 + i * 1.7 + (k % 2 ? 0.2 : 0), 0.95 - k * 0.07 + chance(i * 5 + k) * 0.12)
      born.push(k < 2 ? 0.1 : 0.2 + k * 0.42)
    }
    for (let n = 0; n < SEEDS; n++) {
      seed.push(i, (n + 0.5) / SEEDS)
      turn.push(n * GOLDEN_ANGLE)
    }
  }

  const petalCount = petal.length / 4
  const petals = instanced(sheet(4, 9), petalCount, { aPetal: [petal, 4], aLook: [look, 3] })
  const leaves = instanced(sheet(2, 8), born.length, { aLeaf: [leaf, 4], aBorn: [born, 1] })
  const seeds = instanced(new THREE.OctahedronGeometry(1, 0), turn.length, { aSeed: [seed, 2], aTurn: [turn, 1] })
  const disc = instanced(new THREE.SphereGeometry(1, 20, 8), MAX_PLANTS, { aPlant: [plants, 1] })
  const tube = new THREE.CylinderGeometry(1, 1, 1, 7, 12, true).translate(0, 0.5, 0)
  const stems = instanced(tube, MAX_PLANTS, { aPlant: [plants, 1] })

  const thin = { ...uniforms, uFat: { value: 0 } }
  const fat = { ...uniforms, uFat: { value: 0.022 } }
  const both = { side: THREE.DoubleSide }

  add(petals, material(glsl.petalVertex, glsl.petalFragment, uniforms, SHADOW), 1)
  add(leaves, material(glsl.leafVertex, glsl.leafFragment, uniforms, SHADOW), 1)
  add(stems, material(glsl.stemVertex, glsl.stemFragment, { ...uniforms, uFat: { value: 0.02 } }, SHADOW), 1)
  add(disc, material(glsl.discVertex, glsl.discFragment, uniforms, SHADOW), 1)

  add(stems, material(glsl.stemVertex, glsl.stemFragment, fat, { side: THREE.BackSide }), 2)
  add(stems, material(glsl.stemVertex, glsl.stemFragment, thin), 2)
  add(leaves, material(glsl.leafVertex, glsl.leafFragment, uniforms, both), 2)
  add(petals, material(glsl.petalVertex, glsl.petalFragment, uniforms, both), 2)
  add(disc, material(glsl.discVertex, glsl.discFragment, uniforms), 2)
  add(seeds, material(glsl.seedVertex, glsl.seedFragment, uniforms), 2)
  return group
}

// The garden is a short list of plants. It lives in this browser, or inside a
// link when you give it to someone.

import { MAX_PLANTS } from './shaders'
import type { Language } from './words'

export const LAST_STAGE = 4
/** across and depth go from -1 to 1, so a garden fits on any screen. */
export type Plant = { across: number; depth: number; stage: number; seed: number }
export type Gift = { to: string; note: string; language: Language; plants: Plant[] }

export const LIMITS = { to: 24, note: 120 }
const KEY = 'siete-soles'

/** What you find on your first visit: somebody already started. */
export const FIRST_GARDEN: Plant[] = [
  { across: 0.24, depth: -0.05, stage: 4, seed: 3 },
  { across: -0.5, depth: -0.55, stage: 3, seed: 8 },
  { across: 0.74, depth: 0.5, stage: 1, seed: 21 },
]

const within = (value: unknown, min: number, max: number) =>
  typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max

function checkPlants(value: unknown): Plant[] | null {
  if (!Array.isArray(value) || value.length > MAX_PLANTS) return null
  const good = value.every(
    (p) =>
      p &&
      within(p.across, -1, 1) &&
      within(p.depth, -1, 1) &&
      Number.isInteger(p.stage) &&
      within(p.stage, 0, LAST_STAGE) &&
      Number.isInteger(p.seed) &&
      within(p.seed, 0, 35),
  )
  return good ? value.map(({ across, depth, stage, seed }) => ({ across, depth, stage, seed })) : null
}

export function loadGarden(): Plant[] | null {
  try {
    return checkPlants(JSON.parse(localStorage.getItem(KEY) ?? 'null'))
  } catch {
    return null
  }
}

export function saveGarden(plants: Plant[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(plants))
  } catch {
    // Private windows may refuse. The garden still works until you leave.
  }
}

/** Names and notes are text. Invisible control characters are dropped. */
export function cleanText(value: string | null, limit: number) {
  const visible = (value ?? '')
    .replace(/[\p{Cc}\p{Bidi_Control}\p{Zl}\p{Zp}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return [...visible].slice(0, limit).join('').trim()
}

// Each plant takes six letters: two for each position, one stage, one seed.
const pack = (n: number) =>
  Math.round(((n + 1) / 2) * 1295)
    .toString(36)
    .padStart(2, '0')
const unpack = (s: string) => (parseInt(s, 36) / 1295) * 2 - 1

export function giftLink(gift: Gift) {
  const data = new URLSearchParams({ para: gift.to })
  if (gift.note) data.set('nota', gift.note)
  data.set('idioma', gift.language)
  data.set('jardin', gift.plants.map((p) => pack(p.across) + pack(p.depth) + p.stage + p.seed.toString(36)).join(''))
  return `${location.origin}${location.pathname}#${data}`
}

export function readGift(hash: string): Gift | null {
  const data = new URLSearchParams(hash.slice(1, 4000))
  const to = cleanText(data.get('para'), LIMITS.to)
  const code = data.get('jardin') ?? ''
  if (!to || !/^([0-9a-z]{4}[0-4][0-9a-z]){1,7}$/.test(code)) return null
  const plants = checkPlants(
    (code.match(/.{6}/g) ?? []).map((c) => ({
      across: unpack(c.slice(0, 2)),
      depth: unpack(c.slice(2, 4)),
      stage: Number(c[4]),
      seed: parseInt(c[5], 36),
    })),
  )
  return plants && { to, note: cleanText(data.get('nota'), LIMITS.note), language: data.get('idioma') === 'es' ? 'es' : 'en', plants }
}

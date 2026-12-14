import type { Ref } from 'react'

const INK = '#17203d'
const turn = (n: number, of: number) => Math.round((n / of) * 3600) / 10

/** A sun with a face, carved like an old lottery card. */
export function Sun({ ref }: { ref?: Ref<SVGSVGElement> }) {
  return (
    <svg ref={ref} xmlns="http://www.w3.org/2000/svg" viewBox="-100 -100 200 200" aria-hidden="true">
      <g className="rays" stroke={INK} strokeWidth="3" strokeLinejoin="round">
        {[...Array(12)].map((_, i) => (
          <path
            key={i}
            fill={i % 2 ? '#ff8a3c' : '#ffd21c'}
            transform={`rotate(${turn(i, 12)})`}
            d={i % 2 ? 'M-11-56C-18-68 6-74-3-95C17-82-1-72 12-56Z' : 'M-13-54L0-97L13-54Z'}
          />
        ))}
      </g>
      <circle r="56" fill="#ffd21c" stroke={INK} strokeWidth="4" />
      <g fill="none" stroke={INK} strokeLinecap="round" strokeWidth="3.4">
        <path d="M-33-12Q-21-25-8-13M8-13Q21-25 33-12" />
        <path d="M-32-7Q-21 3-10-7M10-7Q21 3 32-7" strokeWidth="2.6" />
        <path d="M2-9C1 2 9 8 1 13C-2 14-5 13-6 11" />
        <path d="M-20 22Q0 41 20 22M-24 19l5 5M24 19l-5 5" />
        <path d="M-9 35Q0 39 9 35" strokeWidth="2.4" />
      </g>
      <g fill={INK}>
        <circle cx="-21" cy="-6" r="4.6" />
        <circle cx="21" cy="-6" r="4.6" />
      </g>
      <g stroke={INK} strokeWidth="2.2" strokeLinecap="round">
        {[0, 1, 2, 3].map((i) => (
          <path key={i} d={`M${-45 + i * 5} ${14 + i * 3}l7-6M${45 - i * 5} ${14 + i * 3}l-7-6`} />
        ))}
        <path d="M40 22l10-9M36 29l16-14M31 36l20-18M25 42l22-20" opacity="0.9" />
      </g>
    </svg>
  )
}

export function Moon({ ref }: { ref?: Ref<SVGSVGElement> }) {
  return (
    <svg ref={ref} xmlns="http://www.w3.org/2000/svg" viewBox="-100 -100 200 200" aria-hidden="true">
      <path
        d="M22-66A68 68 0 1 0 60 34C44 40 30 37 22 29C25 24 19 20 15 18C20 15 18 11 15 10C21 7 28 5 24-1C20-7 12-12 14-22C15-40 18-52 22-66Z"
        fill="#ffe9a8"
        stroke={INK}
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <g fill="none" stroke={INK} strokeLinecap="round" strokeWidth="3">
        <path d="M-14-13Q-5-5 5-12M-12-8l-4 5M-5-6l-1 6M2-8l3 5" />
        <path d="M-16-25Q-5-32 4-26" />
        <path d="M15 18Q6 20-1 15" />
        <path d="M-52-14Q-56 8-44 28M-43-26Q-50 6-34 34M-33-34Q-41 4-22 40" strokeWidth="2.2" />
      </g>
      <path d="M-22 10q6 5 12 0M-20 15q5 4 9 0" stroke="#e07f5f" strokeWidth="2.6" fill="none" strokeLinecap="round" />
    </svg>
  )
}

const STARS = [
  [6, 22, 9],
  [14, 58, 6],
  [23, 10, 7],
  [33, 40, 5],
  [41, 16, 8],
  [52, 6, 5],
  [59, 30, 7],
  [68, 12, 9],
  [76, 46, 5],
  [84, 24, 7],
  [93, 9, 6],
  [96, 52, 8],
]

export function Stars() {
  return (
    <svg className="stars" aria-hidden="true">
      {STARS.map(([x, y, r], i) => (
        <svg key={i} x={`${x}%`} y={`${y}%`} width={r * 3} height={r * 3} viewBox="-10 -10 20 20">
          <path d="M0-10L2-2L10 0L2 2L0 10L-2 2L-10 0L-2-2Z" fill="#ffe9a8" />
        </svg>
      ))}
    </svg>
  )
}

export function Cloud({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="0 0 220 90" aria-hidden="true">
      <path
        d="M22 78C2 76 4 50 26 50C22 26 56 16 70 34C80 6 128 6 134 34C154 20 182 32 178 52C206 50 210 76 190 78Z"
        fill="#fff6dc"
        stroke={INK}
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path d="M34 66h58M48 58h26M112 66h66M128 57h34M96 48h22M76 44h10" stroke={INK} strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

/** One plant in the list at the bottom. The drawing grows with it. */
export function Seedling({ stage }: { stage: number | null }) {
  const leaf = 'M20 44C10 44 6 37 5 32C14 31 20 36 20 44ZM20 38C30 38 34 31 35 26C26 25 20 30 20 38Z'
  return (
    <svg viewBox="0 0 40 52" aria-hidden="true">
      <path
        d="M4 50Q20 40 36 50Z"
        fill={stage === null ? 'none' : '#ee5a3c'}
        stroke="#ffe9a8"
        strokeWidth="1.8"
        strokeDasharray={stage === null ? '3 3' : undefined}
      />
      {stage === 0 && <ellipse cx="20" cy="45" rx="3" ry="4.5" fill="#ffd21c" transform="rotate(20 20 45)" />}
      {stage !== null && stage > 0 && (
        <g>
          <path d={`M20 46V${[0, 34, 24, 19, 16][stage]}`} stroke="#4fbf77" strokeWidth="3" />
          <path d={leaf} fill="#4fbf77" />
        </g>
      )}
      {stage === 2 && <path d="M20 32C12 32 9 26 9 21C16 21 20 25 20 32ZM20 28C27 28 30 22 30 17C23 17 20 21 20 28Z" fill="#4fbf77" />}
      {stage === 3 && <path d="M20 22C12 20 13 9 20 3C27 9 28 20 20 22Z" fill="#ffd21c" stroke="#4fbf77" strokeWidth="2.5" />}
      {stage === 4 && (
        <g>
          {[...Array(10)].map((_, i) => (
            <path
              key={i}
              d="M20 14C15 9 17 3 20 0C23 3 25 9 20 14Z"
              fill={i % 2 ? '#f59a16' : '#ffd21c'}
              transform={`rotate(${i * 36} 20 14)`}
            />
          ))}
          <circle cx="20" cy="14" r="5" fill="#7a3414" />
        </g>
      )}
    </svg>
  )
}

/** The cut edge of the soil, with someone who lives there. */
export function Underground() {
  return (
    <>
      <svg className="edge" viewBox="0 0 1200 40" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 40V17L38 11L90 20L150 9L214 18L262 12L330 22L402 10L455 17L520 8L590 19L655 11L718 21L790 9L846 17L905 12L970 22L1040 10L1100 18L1156 11L1200 16V40Z" />
      </svg>
      <svg className="worm" viewBox="0 0 120 50" aria-hidden="true">
        <path d="M6 44C16 20 30 20 40 34S64 46 74 26S98 8 108 18" fill="none" stroke="#ff9d8a" strokeWidth="13" strokeLinecap="round" />
        <path d="M20 23l7 10M34 26l-6 9M47 33l-2 10M60 36l5 9M69 25l10 6M82 12l7 10" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="105" cy="15" r="1.9" fill={INK} />
        <circle cx="111" cy="18" r="1.9" fill={INK} />
        <path d="M102 20q3 5 7 3" stroke={INK} strokeWidth="1.8" fill="none" strokeLinecap="round" />
      </svg>
    </>
  )
}

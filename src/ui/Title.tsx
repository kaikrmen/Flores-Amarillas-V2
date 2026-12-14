'use client'

import { useLayoutEffect, useRef } from 'react'

/**
 * The giant letters behind the hills. On wide screens the words share one
 * line and the sun rises between them. On tall ones each word takes its own
 * line and the sun stands next to the last one.
 */
export function Title({ lines }: { lines: string[] }) {
  const title = useRef<HTMLHeadingElement>(null)
  const text = lines.join(' ')

  useLayoutEffect(() => {
    const element = title.current!
    const room = element.parentElement!
    const fit = () => {
      const wide = room.clientWidth > room.clientHeight
      const words = [...element.querySelectorAll<HTMLElement>('.word')]
      element.classList.toggle('one-line', wide)
      for (const word of words) word.style.fontSize = '100px'
      const natural = words.map((word) => word.offsetWidth)
      const width = element.clientWidth
      const sun = wide ? Math.min(width * 0.18, room.clientHeight * 0.36) : width * 0.3
      const tallest = room.clientHeight * (wide ? 0.6 : 0.2)
      const line = natural.reduce((sum, w) => sum + w, 0)
      words.forEach((word, i) => {
        const space = wide ? (width - sun) / line : (width - (i ? sun : 0)) / natural[i]
        word.style.fontSize = `${Math.min(space * 100, tallest)}px`
      })
      const before = element.offsetLeft + (wide ? words[0].offsetWidth : words[words.length - 1].offsetWidth)
      const after = wide ? element.offsetLeft + width - words[words.length - 1].offsetWidth : room.clientWidth
      room.style.setProperty('--lamp-x', `${(before + after) / 2}px`)
      room.style.setProperty('--lamp-size', `${sun}px`)
    }
    fit()
    void document.fonts.ready.then(fit)
    const observer = new ResizeObserver(fit)
    observer.observe(room)
    return () => observer.disconnect()
  }, [text])

  return (
    <h1 ref={title} className="title" aria-label={text}>
      {/* A new key makes the letters drop in again, one after the other. */}
      {lines.map((word, i) => (
        <span key={word + i} className="word" aria-hidden="true">
          {[...word].map((letter, k) => (
            <span key={k} className="letter">
              {letter === ' ' ? ' ' : letter}
            </span>
          ))}
        </span>
      ))}
    </h1>
  )
}

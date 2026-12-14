'use client'

import { useEffect, useRef } from 'react'
import type { Garden, Message } from '@/garden/engine'
import { css, isDark, lampAt, paletteAt } from '@/garden/palette'
import { FIRST_GARDEN, LAST_STAGE, loadGarden, readGift, saveGarden, type Gift, type Plant } from '@/garden/store'
import { WORDS, firstLanguage, rememberLanguage, type Language } from '@/garden/words'
import { Cloud, Moon, Seedling, Stars, Sun, Underground } from './art'
import { GiftCard } from './GiftCard'
import { handOver, takePicture } from './picture'
import { box } from './store'
import { Title } from './Title'

const MAX = 7
const pad = (n: number) => String(Math.floor(n)).padStart(2, '0')

const clock = () => {
  const now = new Date()
  return now.getHours() + now.getMinutes() / 60
}

// What the page knows. Each box redraws the page when its value changes.
const language = box<Language>('en')
const titleLanguage = box<Language>('en') // it changes later: the bee brings it
const plants = box<Plant[]>([])
const gift = box<Gift | null>(null)
const hour = box(12)
const onClock = box(true) // false when you have moved the sun yourself
const playing = box(false)
const news = box<Message | 'photoDone' | 'photoFail' | null>(null)
const sure = box(false)
const broken = box(false)

let newsTimer = 0
function tell(text: ReturnType<typeof news.get>) {
  news.set(text)
  clearTimeout(newsTimer)
  newsTimer = window.setTimeout(() => news.set(null), 5000)
}

export function GardenPage() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const lamp = useRef<SVGSVGElement>(null)
  const card = useRef<HTMLDialogElement>(null)
  const garden = useRef<Garden>(null)

  const lang = language.use()
  const titleWords = WORDS[titleLanguage.use()]
  const list = plants.use()
  const present = gift.use()
  const time = hour.use()
  const clockTime = onClock.use()
  const singing = playing.use()
  const latest = news.use()
  const certain = sure.use()
  const failed = broken.use()
  const t = WORDS[lang]
  const blooms = list.filter((p) => p.stage === LAST_STAGE).length
  const day = lampAt(time).day
  const titleLines = present ? [titleWords.for, present.to] : titleWords.counts[blooms].split(' ')

  const setHour = (next: number, follow: boolean) => {
    onClock.set(follow)
    hour.set(next)
    garden.current?.setHour(next)
  }

  useEffect(() => {
    let alive = true
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)')

    const open = () => {
      const received = readGift(location.hash)
      gift.set(received)
      language.set(firstLanguage(received?.language ?? null))
      titleLanguage.set(language.get())
      plants.set(received?.plants ?? loadGarden() ?? FIRST_GARDEN)
      garden.current?.show(plants.get())
    }
    open()
    hour.set(clock())

    // three.js is heavy, so the letters and the sky do not wait for it.
    import('@/garden/engine')
      .then(({ Garden }) => {
        if (!alive || !canvas.current) return
        const g = new Garden(canvas.current, {
          onPlants(next) {
            plants.set(next)
            if (!gift.get()) saveGarden(next) // a present never replaces your own garden
          },
          onMessage: tell,
        })
        garden.current = g
        g.setCalm(calm.matches)
        g.setHour(hour.get())
        g.show(plants.get())
        stage.current?.classList.add('ready')
      })
      .catch(() => broken.set(true))

    const onCalm = () => garden.current?.setCalm(calm.matches)
    const tick = setInterval(() => {
      if (!onClock.get()) return
      hour.set(clock())
      garden.current?.setHour(hour.get())
    }, 30_000)
    const size = new ResizeObserver(() => garden.current?.resize())
    size.observe(canvas.current!)
    calm.addEventListener('change', onCalm)
    window.addEventListener('hashchange', open)
    return () => {
      alive = false
      clearInterval(tick)
      size.disconnect()
      calm.removeEventListener('change', onCalm)
      window.removeEventListener('hashchange', open)
      playing.set(false)
      garden.current?.dispose()
      garden.current = null
    }
  }, [])

  // The sky, the sun and the letters take the colours of the hour.
  useEffect(() => {
    const inks = paletteAt(time)
    const at = lampAt(time)
    const style = stage.current!.style
    style.setProperty('--sky', css(inks.sky))
    style.setProperty('--title', isDark(inks.sky) ? '#ffe9a8' : css(inks.ink))
    style.setProperty('--high', at.y.toFixed(3))
  }, [time])

  useEffect(() => {
    document.documentElement.lang = lang
    document.title = present ? `${t.for} ${present.to}` : t.title
    document.querySelector('meta[name="description"]')?.setAttribute('content', t.description)
  }, [lang, present, t])

  const speak = (next: Language) => {
    if (next === lang) return
    language.set(next)
    rememberLanguage(next)
    const arrive = () => titleLanguage.set(language.get())
    if (garden.current) garden.current.beeToTitle(arrive)
    else arrive()
  }

  const listen = () => {
    playing.set(!singing)
    garden.current?.setPlaying(!singing)
  }

  const startAgain = () => {
    if (certain) {
      sure.set(false)
      garden.current?.clear()
      return
    }
    sure.set(true)
    setTimeout(() => sure.set(false), 4000)
  }

  const goHome = () => {
    history.replaceState(null, '', location.pathname + location.search)
    gift.set(null)
    plants.set(loadGarden() ?? FIRST_GARDEN)
    garden.current?.show(plants.get())
  }

  const photograph = async () => {
    if (!garden.current || !lamp.current) return
    try {
      await handOver(await takePicture(garden.current, time, titleLines, lamp.current))
      tell('photoDone')
    } catch {
      tell('photoFail')
    }
  }

  const place = (event: React.MouseEvent) => {
    const box = canvas.current!.getBoundingClientRect()
    return [event.clientX - box.left, event.clientY - box.top] as const
  }

  const advice = () => {
    if (latest) return t[latest]
    if (singing) return t.listening
    if (blooms === MAX) return t.done
    if (list.length <= FIRST_GARDEN.length) return t.start
    return t.left(MAX - list.length)
  }

  const readable = `${pad(time)}:${pad((time % 1) * 60)}`

  return (
    <div className="stage" ref={stage}>
      <div className="sky">
        {!day && <Stars />}
        <div className="lamp">{day ? <Sun ref={lamp} /> : <Moon ref={lamp} />}</div>
        {day && <Cloud className="cloud one" />}
        {day && <Cloud className="cloud two" />}
        <Title lines={titleLines} />
        <canvas
          ref={canvas}
          role="img"
          aria-label={t.scene(list.length, blooms)}
          onPointerMove={(e) => {
            e.currentTarget.dataset.over = garden.current?.point(...place(e)) ?? 'none'
          }}
          onPointerLeave={() => garden.current?.leave()}
          onClick={(e) => garden.current?.tap(...place(e))}
        />
        {present?.note && <p className="note">{present.note}</p>}
        {failed && <p className="note broken">{t.noGl}</p>}
        <div className="languages" role="group" aria-label={t.language}>
          <button type="button" lang="en" aria-pressed={lang === 'en'} onClick={() => speak('en')}>
            English
          </button>
          <button type="button" lang="es" aria-pressed={lang === 'es'} onClick={() => speak('es')}>
            Español
          </button>
        </div>
      </div>

      <section className="soil">
        <Underground />
        <div className="tools">
          <p className="advice" role="status">
            {/* On a phone the words of a gift are here, because the sign would cover the flowers. */}
            {present?.note && !latest && !singing && <span className="gift-words">{present.note}</span>}
            <span>{advice()}</span>
          </p>
          <ul className="slots" aria-label={t.plantsList}>
            {[...Array(MAX).keys()].map((i) => {
              const plant = list[i]
              const action = plant?.stage === LAST_STAGE ? t.visitIt : t.waterIt
              const label = plant ? `${t.slot(i + 1, t.stages[plant.stage])} ${action}` : t.empty
              return (
                <li key={i}>
                  <button
                    type="button"
                    aria-label={label}
                    title={label}
                    onClick={() => (plant ? garden.current?.water(i) : garden.current?.plant())}
                  >
                    <Seedling stage={plant ? plant.stage : null} />
                  </button>
                </li>
              )
            })}
          </ul>
          <label className="hour">
            <span>
              {t.hour} <b>{readable}</b>
            </span>
            <input
              type="range"
              min="0"
              max="23.75"
              step="0.25"
              value={time}
              aria-valuetext={readable}
              onChange={(e) => setHour(Number(e.target.value), false)}
            />
          </label>
          {!clockTime && (
            <button type="button" className="quiet now" onClick={() => setHour(clock(), true)}>
              {t.now}
            </button>
          )}
        </div>
        <div className="actions">
          <button type="button" className="stamp" onClick={listen}>
            {singing ? t.silence : t.listen}
          </button>
          <button type="button" className="quiet" onClick={present ? goHome : () => card.current?.showModal()}>
            {present ? t.mine : t.give}
          </button>
          <button type="button" className="quiet" onClick={photograph}>
            {t.photo}
          </button>
          <button type="button" className="quiet pet" onClick={() => garden.current?.petCat()}>
            {t.pet}
          </button>
          {list.length > 0 && !present && (
            <button type="button" className="quiet" onClick={startAgain}>
              {certain ? t.sure : t.again}
            </button>
          )}
        </div>
        <footer>
          <span>{t.madeBy} Carmen Cecilia León</span>
          <a href="https://github.com/kaikrmen">GitHub</a>
          <a href="https://www.linkedin.com/in/krmenkashi">LinkedIn</a>
          <a href="https://github.com/kaikrmen/Flores-Amarillas-V2">{t.code}</a>
          <a href="https://ko-fi.com/kaikrmen">{t.kofi}</a>
        </footer>
      </section>

      <GiftCard ref={card} language={lang} plants={list} />
    </div>
  )
}

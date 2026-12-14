'use client'

import { useState, useSyncExternalStore } from 'react'
import { LIMITS, cleanText, giftLink, type Plant } from '@/garden/store'
import { WORDS, type Language } from '@/garden/words'
import { Sun } from './art'

type Props = { ref: React.RefObject<HTMLDialogElement | null>; language: Language; plants: Plant[] }

const never = () => () => {}

export function GiftCard({ ref, language, plants }: Props) {
  const t = WORDS[language]
  const [to, setTo] = useState('')
  const [note, setNote] = useState<string | null>(null) // null means the suggested words
  const [link, setLink] = useState('')
  const [status, setStatus] = useState<'linkDone' | 'linkManual' | 'needName' | 'needPlant' | null>(null)
  const canShare = useSyncExternalStore(
    never,
    () => 'share' in navigator,
    () => false,
  )

  const create = () => {
    const name = cleanText(to, LIMITS.to)
    if (!name || !plants.length) {
      setStatus(name ? 'needPlant' : 'needName')
      return null
    }
    const url = giftLink({ to: name, note: cleanText(note ?? t.noteDefault, LIMITS.note), language, plants })
    setLink(url)
    return url
  }

  const copy = async (event: React.FormEvent) => {
    event.preventDefault()
    const url = create()
    if (!url) return
    try {
      await navigator.clipboard.writeText(url)
      setStatus('linkDone')
    } catch {
      setStatus('linkManual')
    }
  }

  const share = () => {
    const url = create()
    if (url) navigator.share({ title: `${t.for} ${cleanText(to, LIMITS.to)}`, url }).catch(() => {})
  }

  const forget = () => {
    setLink('')
    setStatus(null)
  }

  return (
    <dialog ref={ref} className="card" aria-labelledby="card-title" onClose={forget}>
      <form onSubmit={copy} noValidate>
        <div className="postmark">
          <Sun />
        </div>
        <h2 id="card-title">{t.give}</h2>
        <label htmlFor="to">{t.to}</label>
        <input
          id="to"
          value={to}
          maxLength={LIMITS.to}
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => {
            setTo(e.target.value)
            forget()
          }}
        />
        <label htmlFor="words">{t.note}</label>
        <textarea
          id="words"
          rows={2}
          value={note ?? t.noteDefault}
          maxLength={LIMITS.note}
          onChange={(e) => {
            setNote(e.target.value)
            forget()
          }}
        />
        {link && (
          <>
            <label htmlFor="link">{t.linkLabel}</label>
            <input id="link" value={link} readOnly onFocus={(e) => e.currentTarget.select()} />
          </>
        )}
        <p role="status">{status && t[status]}</p>
        <div className="card-actions">
          <button type="submit" className="stamp">
            {t.link}
          </button>
          {canShare && (
            <button type="button" className="quiet" onClick={share}>
              {t.send}
            </button>
          )}
          <button type="button" className="quiet" onClick={() => ref.current?.close()}>
            {t.shut}
          </button>
        </div>
      </form>
    </dialog>
  )
}

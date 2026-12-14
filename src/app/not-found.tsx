import Link from 'next/link'
import { WORDS } from '@/garden/words'

export default function NotFound() {
  return (
    <main className="lost">
      <h1>404</h1>
      <p>{WORDS.en.lost}</p>
      <p lang="es">{WORDS.es.lost}</p>
      <Link href="/" prefetch={false}>
        {WORDS.en.back} / <span lang="es">{WORDS.es.back}</span>
      </Link>
    </main>
  )
}

import type { Metadata, Viewport } from 'next'
import { WORDS } from '@/garden/words'
import './globals.css'

// On Vercel the address of the project is known while it builds. Anywhere else, set NEXT_PUBLIC_SITE_URL.
const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL
const site = process.env.NEXT_PUBLIC_SITE_URL ?? (vercel ? `https://${vercel}` : 'http://localhost:3000')
const { title, description } = WORDS.en
const picture = {
  url: '/share.png',
  width: 1200,
  height: 630,
  alt: 'A linocut garden of sunflowers with a black cat, under the words Seven suns',
}

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title,
  description,
  authors: [{ name: 'Carmen Cecilia León', url: 'https://github.com/kaikrmen' }],
  alternates: { canonical: '/', languages: { en: '/', es: '/?lang=es', 'x-default': '/' } },
  openGraph: { type: 'website', url: '/', title, description, images: [picture], locale: 'en_US', alternateLocale: 'es_MX' },
  twitter: { card: 'summary_large_image', title, description, images: [picture] },
}

export const viewport: Viewport = { themeColor: '#17203d' }

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}

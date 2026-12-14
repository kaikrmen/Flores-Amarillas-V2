import type { MetadataRoute } from 'next'

export const dynamic = 'force-static'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Seven suns',
    short_name: 'Seven suns',
    start_url: '/',
    display: 'standalone',
    background_color: '#8ad9cf',
    theme_color: '#17203d',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  }
}

import type { NextConfig } from 'next'

const config: NextConfig = {
  output: 'export', // plain files in out/, for any host
  poweredByHeader: false,
  reactStrictMode: true,
}

export default config

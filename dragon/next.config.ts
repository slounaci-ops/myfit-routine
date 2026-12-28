import type { NextConfig } from 'next'
import path from 'node:path'

const csp = [
  "default-src 'self'",
  // Next.js injecte des scripts en ligne pour l'hydratation ; 'unsafe-eval' n'est utile qu'au rechargement à chaud.
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self'${process.env.NODE_ENV === 'development' ? ' ws:' : ''}`,
  "frame-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join('; ')

const config: NextConfig = {
  serverExternalPackages: ['@electric-sql/pglite', 'pg', '@react-pdf/renderer', 'exceljs'],
  turbopack: { root: path.resolve('.') },
  outputFileTracingRoot: path.resolve('.'),
  outputFileTracingIncludes: {
    '/**': ['./drizzle/**/*', './node_modules/@fontsource/barlow*/files/*-latin-*-normal.woff', './node_modules/@electric-sql/pglite/dist/*'],
  },
  poweredByHeader: false,
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        { key: 'Content-Security-Policy', value: csp },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      ],
    }]
  },
}
export default config

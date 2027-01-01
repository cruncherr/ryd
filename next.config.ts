import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'
import path from 'path'
import { fileURLToPath } from 'url'

import { FALLBACK_HOST } from './deploy/adresy.mjs'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

// Sklep za serwerem pośredniczącym, który nie przekazuje publicznego adresu (tunel, podgląd, nietypowy hosting):
// lista adresów, z których wolno wysyłać formularze, np. „sklep.pl,*.sklep.pl”. Domyślnie pusta — wtedy
// formularze przyjmowane są wyłącznie spod własnego adresu sklepu.
const allowedFormOrigins = (process.env.SERVER_ACTIONS_ALLOWED_ORIGINS ?? '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)

// Skąd wolno ładować skrypty: własny sklep, a po zgodzie klienta statystyki Google i Meta.
// Bez nonce, bo strony sklepu są gotowe wcześniej i wspólne dla wszystkich klientów (tak radzi przewodnik Next.js).
const contentSecurityPolicy = [
  `script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://connect.facebook.net${process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : ''}`,
  "object-src 'none'",
  "base-uri 'self'",
  "frame-src 'self'",
  "frame-ancestors 'self'",
  "form-action 'self' https://checkout.stripe.com",
].join('; ')

// Adres startowy sklepu na Vercelu. Gdy działa już własna domena, kieruje na nią, żeby sklep miał w wyszukiwarkach
// jeden adres. Skrypt deploy/adres-sklepu.mjs wpisuje przed budową NEXT_PUBLIC_SERVER_URL: domenę, jeśli już działa, albo adres startowy.
const ownHost = process.env.NEXT_PUBLIC_SERVER_URL ? URL.parse(process.env.NEXT_PUBLIC_SERVER_URL)?.host : process.env.VERCEL_PROJECT_PRODUCTION_URL
const ownDomain = process.env.VERCEL && ownHost && !ownHost.endsWith('.vercel.app') ? ownHost : null

// Znacznik tej budowy. Budowa działa w kilku procesach, a każdy czyta ten plik od nowa — znacznik ustawia pierwszy, reszta go dziedziczy.
process.env.BUILD_STAMP ??= String(Date.now())

const nextConfig: NextConfig = {
  poweredByHeader: false,
  env: { BUILD_STAMP: process.env.BUILD_STAMP },
  ...(allowedFormOrigins.length > 0 ? { experimental: { serverActions: { allowedOrigins: allowedFormOrigins } } } : {}),
  images: {
    formats: ['image/avif', 'image/webp'],
    qualities: [60, 75, 85],
    deviceSizes: [420, 640, 828, 1080, 1280, 1600, 1920, 2400],
    // Zdjęcia wgrane lokalnie są serwowane przez panel; na hostingu Vercel pochodzą z magazynu Blob.
    localPatterns: [
      {
        pathname: '/api/media/file/**',
        search: '',
      },
      { pathname: '/zdjecia/**', search: '' },
    ],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.public.blob.vercel-storage.com',
      },
    ],
  },
  async redirects() {
    if (!ownDomain) return []
    // Bez /api: dozór sklepu i powiadomienia płatności łączą się ze starym adresem. Przekierowanie jest tymczasowe,
    // bo domenę da się jeszcze zmienić, a przeglądarki zapamiętują stałe na zawsze.
    return [{ source: '/:path((?!api/).*)', has: [{ type: 'host' as const, value: FALLBACK_HOST }], destination: `https://${ownDomain}/:path`, permanent: false }]
  },
  async headers() {
    return [
      {
        source: '/fonts/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
      {
        source: '/zdjecia/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=2592000, stale-while-revalidate=31536000' }],
      },
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: contentSecurityPolicy },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ]
  },
  webpack: (webpackConfig) => {
    webpackConfig.resolve.extensionAlias = {
      '.cjs': ['.cts', '.cjs'],
      '.js': ['.ts', '.tsx', '.js', '.jsx'],
      '.mjs': ['.mts', '.mjs'],
    }

    return webpackConfig
  },
  turbopack: {
    root: path.resolve(dirname),
  },
}

export default withPayload(nextConfig, { devBundleServerPackages: false })

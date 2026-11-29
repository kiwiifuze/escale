/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// `mode === 'android'` : build embarqué dans l'APK (Capacitor). Pas de PWA ni de service worker :
// l'application est déjà installée, et un cache web masquerait les mises à jour de l'APK.
export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    tailwindcss(),
    mode !== 'android' &&
      VitePWA({
        // Le service worker se met à jour seul à la prochaine ouverture.
        registerType: 'autoUpdate',
        includeAssets: ['favicon.svg', 'apple-touch-icon-180x180.png'],
        manifest: {
          name: 'Escale',
          short_name: 'Escale',
          description: "Ton carnet de séries et d'anime.",
          lang: 'fr',
          start_url: '/',
          scope: '/',
          display: 'standalone',
          orientation: 'portrait',
          theme_color: '#f4f5f2',
          background_color: '#d9ded8',
          icons: [
            { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
            { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
            { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
            {
              src: 'maskable-icon-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          // L'application (HTML, JS, CSS, police, icônes) est disponible hors ligne.
          globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
          navigateFallback: '/index.html',
          runtimeCaching: [
            {
              // Posters TVmaze : leur mise en cache est autorisée (« can safely be cached indefinitely »).
              urlPattern: ({ url }) => url.hostname === 'static.tvmaze.com',
              handler: 'CacheFirst',
              options: {
                cacheName: 'tvmaze-images',
                expiration: { maxEntries: 300, maxAgeSeconds: 90 * 24 * 60 * 60 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
          ],
          // Les appels à l'API TVmaze ne sont pas mis en cache ici : IndexedDB s'en charge.
        },
      }),
  ],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
}))

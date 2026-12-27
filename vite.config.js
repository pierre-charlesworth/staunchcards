import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// The site lives at https://pierre-charlesworth.github.io/staunchcards/
export default defineConfig({
  base: '/staunchcards/',
  build: { target: 'es2020', sourcemap: false },
  plugins: [
    VitePWA({
      // "prompt": a new version waits until the person taps the toast. Never reloads mid-session.
      registerType: 'prompt',
      injectRegister: false,
      manifest: {
        name: 'Staunchcards',
        short_name: 'Staunchcards',
        description: 'Free vocabulary flashcards with example sentences and audio.',
        start_url: '/staunchcards/',
        scope: '/staunchcards/',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#ff5c35',
        background_color: '#e9e4d4',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Shell, CSS, JS, fonts, word lists, icons and the first-form creature sheets are precached. Audio (5 MB) and the
        // grown forms' sheets are NOT: they are cached as they are heard or seen.
        globPatterns: ['**/*.{html,js,css,woff2,json,png,svg}'],
        globIgnores: ['audio/**', 'pet/forms/*-[12].png', 'pet/forms/*-[12]-rare.png'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        // Take control on first install so audio from the very first visit is cached. Updates still wait for the toast.
        clientsClaim: true,
        runtimeCaching: [
          {
            // served from the cache, and refreshed behind, so rebaked art arrives without a new name
            urlPattern: ({ url }) => url.pathname.includes('/pet/forms/'),
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'creatures-v1', expiration: { maxEntries: 80 }, cacheableResponse: { statuses: [200] } },
          },
          {
            urlPattern: ({ url }) => url.pathname.includes('/audio/') && url.pathname.endsWith('.mp3'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'audio-v1',
              expiration: { maxEntries: 1200 },
              cacheableResponse: { statuses: [200] },
              // Safari asks for byte ranges when playing audio; without this it fails offline.
              rangeRequests: true,
            },
          },
        ],
      },
    }),
  ],
});

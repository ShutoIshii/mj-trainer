import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: '/mj-trainer/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'pwa-192.png',
        'pwa-512.png',
        'tiles/**/*.png',
      ],
      manifest: {
        name: 'メンチン多面張 crazy training',
        short_name: 'メンチン',
        description: 'オフラインで使えるメンチン多面張トレーナー',
        start_url: '/mj-trainer/',
        scope: '/mj-trainer/',
        display: 'standalone',
        background_color: '#0b0b0b',
        theme_color: '#18a20f',
        icons: [
          {
            src: '/mj-trainer/pwa-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: '/mj-trainer/pwa-512.png',
            sizes: '512x512',
            type: 'image/png',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webp,json}'],
        maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
      },
    }),
  ],
})
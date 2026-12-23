import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: './',
  json: { stringify: true },
  build: { outDir: '../docs', emptyOutDir: true, chunkSizeWarningLimit: 900, target: 'es2020' },
  plugins: [react(), tailwind(), VitePWA({
    registerType: 'autoUpdate',
    includeAssets: ['icon.svg', 'icon-180.png'],
    manifest: {
      name: 'Moj srpski', short_name: 'Moj srpski', description: 'A complete Serbian course that lives on your phone.', lang: 'en',
      start_url: './', scope: './', display: 'standalone', background_color: '#17408F', theme_color: '#17408F',
      icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png' }, { src: 'icon-mask.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
    },
    workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'], globIgnores: ['**/*cyrillic-ext*', '**/*vietnamese*', '**/*greek*'], maximumFileSizeToCacheInBytes: 4e6, cleanupOutdatedCaches: true },
  })],
})

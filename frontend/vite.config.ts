import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// 개발: Vite(5173)가 /api·/uploads 를 Spring(8080)으로 프록시 → CORS 불필요.
// 배포: `npm run build` 결과(dist)를 Gradle이 Spring static 으로 복사해 서버 하나로 서빙.
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: '낚시 로그북',
        short_name: '로그북',
        description: '내 조행 기록',
        lang: 'ko',
        theme_color: '#0e4a6e',
        background_color: '#f8fafc',
        display: 'standalone',
        start_url: '/',
        icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' }],
      },
      workbox: {
        // API·업로드 사진은 캐시하지 않고 항상 서버에서
        navigateFallbackDenylist: [/^\/api\//, /^\/uploads\//, /^\/h2-console/],
      },
    }),
  ],
  server: {
    host: true,
    proxy: {
      '/api': 'http://localhost:8080',
      '/uploads': 'http://localhost:8080',
    },
  },
})

/// <reference types="vitest/config" />
import { readFileSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

const BG = '#0A0B0F' // = --color-bg (theme_color, background_color, fundo do ícone maskable)
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf-8')) as { version: string }

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const base = env.BASE_PATH || '/cs2-arena/' // o CI injeta a partir do configure-pages
  // URL pública do site (o CI injeta o base_url do configure-pages): o og:image precisa de URL absoluta
  const siteUrl = (env.SITE_URL || '').replace(/\/+$/, '')

  return {
    base,
    define: { __APP_VERSION__: JSON.stringify(pkg.version) },
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    plugins: [
      {
        name: 'cs2-arena:og-image',
        // Discord, WhatsApp e afins só leem og:image com URL absoluta; sem SITE_URL (build local) fica o caminho
        transformIndexHtml: (html: string) =>
          html.replace('content="og-image.png"', `content="${siteUrl ? `${siteUrl}/` : base}og-image.png"`),
      },
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'prompt', // há formulários (placar, link): o usuário decide quando atualizar
        injectRegister: false, // o registro é feito pelo useRegisterSW (ReloadPrompt)
        includeAssets: ['robots.txt', 'favicon.svg', 'logo.svg', 'shortcuts/*.png'],
        pwaAssets: { config: true, overrideManifestIcons: true }, // ícones gerados de public/logo.svg
        manifest: {
          id: base, // identidade do app instalado: NUNCA mude depois do lançamento
          name: 'CS2 Arena — Campeonatos de CS2',
          short_name: 'CS2 Arena',
          description:
            'Campeonatos amadores de Counter-Strike 2: inscreva seu time, faça check-in, acompanhe chaves, ' +
            'partidas, ranking e o Hall da Fama.',
          lang: 'pt-BR',
          dir: 'ltr',
          start_url: base,
          scope: base,
          display: 'standalone',
          orientation: 'any', // a chave fica melhor em paisagem
          theme_color: BG,
          background_color: BG,
          categories: ['games', 'sports'],
          launch_handler: { client_mode: ['navigate-existing', 'auto'] },
          shortcuts: [
            {
              name: 'Minhas partidas',
              short_name: 'Partidas',
              url: `${base}#/minhas-partidas`,
              icons: [{ src: 'shortcuts/partidas-96.png', sizes: '96x96', type: 'image/png' }],
            },
            {
              name: 'Campeonatos',
              short_name: 'Campeonatos',
              url: `${base}#/campeonatos`,
              icons: [{ src: 'shortcuts/campeonatos-96.png', sizes: '96x96', type: 'image/png' }],
            },
            {
              name: 'Ranking',
              short_name: 'Ranking',
              url: `${base}#/ranking`,
              icons: [{ src: 'shortcuts/ranking-96.png', sizes: '96x96', type: 'image/png' }],
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,ico,webp,avif,woff2}'],
          // fontes: só latin e latin-ext entram no precache (pt-BR); as demais continuam sob demanda
          globIgnores: ['**/*-{cyrillic,cyrillic-ext,greek,vietnamese}-*.woff2', '**/og-image.png'],
          navigateFallback: 'index.html',
          cleanupOutdatedCaches: true,
          maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
          runtimeCaching: [
            {
              // logos e avatares externos (URL colada pelo usuário)
              urlPattern: ({ request, sameOrigin }) => request.destination === 'image' && !sameOrigin,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'imagens-externas',
                expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 30 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
          ],
        },
        devOptions: { enabled: false, type: 'module', navigateFallback: 'index.html' },
      }),
    ],
    build: {
      rolldownOptions: {
        output: {
          // React/Router e demais libs em chunks próprios: mudam pouco e ficam no cache entre deploys
          codeSplitting: {
            groups: [
              { name: 'react', test: /node_modules[\/](react|react-dom|react-router|scheduler)[\/]/, priority: 20 },
              { name: 'vendor', test: /node_modules[\/]/, priority: 10 },
            ],
          },
        },
      },
    },
    test: { include: ['src/**/*.test.ts'], environment: 'node', passWithNoTests: true },
  }
})

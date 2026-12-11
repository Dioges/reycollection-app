/// <reference types="vitest/config" />
// Configuração do Vite (servidor de desenvolvimento e build) e do Vitest (testes), que usa a mesma config.
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { BRAND } from './src/lib/brand.ts';

// PWA: o app pode ser instalado (manifesto) e abre sem internet (service worker em /sw.js, gerado no build).
// O service worker guarda todos os arquivos do build; sem rede, a coleção vem da cópia salva no navegador
// (só leitura, src/data). O banco e a pesquisa na IGDB nunca passam pelo cache.
const pwa = VitePWA({
  // prompt: a versão nova fica esperando e o app avisa ("Atualizar"), em vez de recarregar a página sozinho
  // no meio de um cadastro (src/app/serviceWorker.ts).
  registerType: 'prompt',
  injectRegister: false, // o registro é feito em src/app/serviceWorker.ts
  // Mesmo nome, cores e ícones do app antigo: quem já instalou continua vendo o mesmo app.
  manifest: {
    name: BRAND.name,
    short_name: BRAND.name,
    description: BRAND.description,
    lang: 'pt-BR',
    id: '/',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: BRAND.backgroundColor,
    theme_color: BRAND.themeColor,
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      { src: '/icons/icon-monochrome-512.png', sizes: '512x512', type: 'image/png', purpose: 'monochrome' },
    ],
  },
  workbox: {
    // Tudo que o build gera (JS, CSS, fontes, ícones, index.html): baixado na instalação do service worker.
    globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
    navigateFallback: '/index.html',
    navigateFallbackDenylist: [/^\/_vercel\//],
    cleanupOutdatedCaches: true, // apaga os arquivos de versões anteriores do app
    runtimeCaching: [
      {
        // Capas da IGDB: a cópia guardada, senão a rede (e guarda). Sem limite de quantidade: quem completa o
        // cache com as capas de toda a coleção e apaga as que não são mais usadas é src/covers/coverCache.ts.
        // O nome é o mesmo do app antigo: as capas que ele guardou continuam valendo.
        // Capas do TheGamesDB e da SteamGridDB ficam de fora: os servidores delas não liberam CORS, e a cópia
        // seria "opaca" (o navegador conta cada uma como vários MB na cota). Elas ficam no cache HTTP comum.
        urlPattern: /^https:\/\/images\.igdb\.com\/igdb\/image\/upload\//,
        handler: 'CacheFirst',
        options: {
          cacheName: 'rey-covers-v1',
          cacheableResponse: { statuses: [200] },
          plugins: [
            {
              // A <img> pede a capa sem CORS; aqui o pedido vira CORS (a IGDB libera), para a resposta não ser opaca.
              requestWillFetch: async ({ request }) => new Request(request.url, { mode: 'cors', credentials: 'omit' }),
            },
          ],
        },
      },
    ],
  },
});

export default defineConfig({
  plugins: [react(), tailwindcss(), pwa],
  resolve: {
    // "@/lib/model" em vez de "../../lib/model": o mesmo atalho está em tsconfig.app.json (paths).
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
  },
});

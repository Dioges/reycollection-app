// Testes de ponta a ponta (npm run e2e): gera o app no modo "e2e", sobe o preview do Vite e roda os fluxos da
// interface num navegador, com o Supabase simulado (e2e/fixtures/mock-supabase.js).
// Por padrão usa o Chromium do Playwright (no CI: npx playwright install chromium); PW_CHANNEL=msedge ou chrome
// usa o navegador já instalado na máquina.
import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.E2E_PORT || 4174);
const channel = process.env.PW_CHANNEL || undefined;
// process.execPath: o mesmo Node que roda o Playwright, sem depender do PATH (no WSL, o Node é o do Windows).
const vite = `"${process.execPath}" node_modules/vite/bin/vite.js`;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    channel,
    trace: 'off',
    // O service worker buscaria arquivos e capas por fora das rotas simuladas; só e2e/pwa.spec.ts o libera.
    serviceWorkers: 'block',
    viewport: { width: 1280, height: 900 },
  },
  projects: [
    { name: 'computador', testIgnore: /celular/ },
    { name: 'celular', testMatch: /celular/, use: { ...devices['Pixel 7'], channel } },
  ],
  webServer: {
    // Pasta própria (dist-e2e): o build de testes nunca se mistura com o dist publicado. --host 127.0.0.1: sem ele o
    // preview escuta só em IPv6 (::1) e a espera pelo endereço abaixo não termina.
    command: `${vite} build --mode e2e --outDir dist-e2e && ${vite} preview --outDir dist-e2e --port ${PORT} --strictPort --host 127.0.0.1`,
    url: `http://127.0.0.1:${PORT}/`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});

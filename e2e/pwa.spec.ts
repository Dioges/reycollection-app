// PWA: o service worker de verdade guarda os arquivos do app e as capas; sem rede, o app abre com eles e com a
// cópia da coleção (só leitura). Os outros testes bloqueiam o service worker (playwright.config.ts).
import { cardTitles, expect, game, openApp, test as base } from './helpers.ts';

const COVER_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="264" height="374"><rect width="264" height="374" fill="#345"/></svg>';

// As rotas ficam no contexto (não na página) para valerem também para os pedidos do próprio service worker.
const test = base.extend({
  serviceWorkers: 'allow',
  context: async ({ context }, provide) => {
    const external: string[] = [];
    // Capa da IGDB: o service worker pede com CORS, então a resposta simulada libera a origem.
    await context.route('https://images.igdb.com/**', (route) =>
      route.fulfill({ contentType: 'image/svg+xml', headers: { 'Access-Control-Allow-Origin': '*' }, body: COVER_SVG }),
    );
    // Nada pode ir para o Supabase de verdade (o app usa o simulado).
    await context.route(/supabase\.co/, (route) => {
      external.push(route.request().url());
      return route.abort();
    });
    await provide(context);
    expect(external).toEqual([]);
  },
});

const status = (page: import('@playwright/test').Page) => page.getByTestId('estado-salvamento');
// Espera o service worker instalado e no controle da página (o primeiro carregamento ainda não passa por ele).
async function controlled(page: import('@playwright/test').Page) {
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  expect(await page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  await expect(status(page)).toHaveText(/sincronizada/);
}

test('guarda os arquivos do app e abre sem rede, com a cópia da coleção', async ({ page, context }) => {
  await openApp(page, 'colecao');
  const before = await cardTitles(page);
  await controlled(page); // com rede e o service worker no controle, o app continua usando o banco

  const cached = await page.evaluate(async () => {
    const files: string[] = [];
    for (const name of await caches.keys())
      for (const request of await (await caches.open(name)).keys()) files.push(new URL(request.url).pathname);
    return files;
  });
  expect(cached).toContain('/index.html');
  expect(cached.some((file) => /^\/assets\/index-.*\.js$/.test(file))).toBe(true);
  expect(cached.some((file) => file.endsWith('.woff2'))).toBe(true);

  // Sem rede: os arquivos vêm do service worker; o banco não responde e o app usa a cópia salva.
  await context.setOffline(true);
  await page.addInitScript(() => {
    (window as unknown as { MOCK_OFFLINE: boolean }).MOCK_OFFLINE = true;
  });
  await page.reload();
  await expect(status(page)).toHaveText(/^Sem conexão: cópia de/);
  expect(await cardTitles(page)).toEqual(before);
  expect(await page.evaluate(() => document.fonts.check('12px Manrope'))).toBe(true);
});

test('guarda as capas já vistas e as mostra sem rede', async ({ page, context }) => {
  await openApp(page, 'colecao', { games: [game('a', 'Elden Ring', 'PlayStation 5', { coverImage: 'capa1' })] });
  await controlled(page);
  // Com o service worker no controle, a capa passa por ele e fica guardada (no mesmo cache do app antigo).
  const cover = page.getByTestId('cartao-jogo').locator('img').first();
  await expect
    .poll(() => cover.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth))
    .toBeGreaterThan(0);
  await expect
    .poll(() => page.evaluate(async () => (await (await caches.open('rey-covers-v1')).keys()).length))
    .toBeGreaterThan(0);

  await context.setOffline(true);
  await page.addInitScript(() => {
    (window as unknown as { MOCK_OFFLINE: boolean }).MOCK_OFFLINE = true;
  });
  await page.reload();
  await expect(status(page)).toHaveText(/^Sem conexão: cópia de/);
  await expect
    .poll(() => cover.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth))
    .toBeGreaterThan(0);
});

test('o manifesto deixa instalar, com os ícones do app antigo', async ({ page }) => {
  await openApp(page);
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(href).toBeTruthy();
  const manifest = await (await page.request.get(href!)).json();
  expect(manifest).toMatchObject({ name: 'Collection Era', display: 'standalone', start_url: '/', lang: 'pt-BR' });
  const purposes = manifest.icons.map((icon: { purpose?: string }) => icon.purpose ?? 'any');
  expect(purposes).toEqual(expect.arrayContaining(['any', 'maskable', 'monochrome']));
  for (const icon of manifest.icons) expect((await page.request.get(icon.src)).ok(), icon.src).toBe(true);
  expect((await page.request.get('/icons/apple-touch-icon.png')).ok()).toBe(true);
});

test('apaga o cache de arquivos do app antigo e mantém as capas dele', async ({ page }) => {
  await openApp(page);
  await page.evaluate(async () => {
    await (await caches.open('rey-app-v1')).put('/antigo.js', new Response('// app antigo'));
    await (await caches.open('rey-covers-v1')).put('https://images.igdb.com/capa-antiga.jpg', new Response('capa'));
  });
  await page.reload();
  await expect(status(page)).toHaveText(/sincronizada/);
  await expect.poll(() => page.evaluate(() => caches.has('rey-app-v1'))).toBe(false);
  expect(await page.evaluate(() => caches.has('rey-covers-v1'))).toBe(true);
});

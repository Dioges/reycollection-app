import type { Page } from '@playwright/test';
// Tudo que dá para clicar (links, botões, selects, caixas de marcar e seus rótulos) mostra a mãozinha no computador.
// Percorre as telas e as janelas do app; a regra fica em index.css (@layer base).
import { dialog, expect, game, openApp, test } from './helpers.ts';

const SEL =
  'a[href], button:not(:disabled), select:not(:disabled), summary, [role=button]:not([aria-disabled=true]), [role=tab], [role=switch], [role=option], input[type=checkbox]:not(:disabled), input[type=radio]:not(:disabled), label:has(input[type=checkbox]:not(:disabled)), label:has(input[type=radio]:not(:disabled))';
const seen = new Map<string, string>();
async function audit(page: Page, where: string) {
  const bad = await page.evaluate((sel) => {
    const out: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>(sel)) {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height || getComputedStyle(el).visibility === 'hidden') continue;
      if (el.closest('[inert],[hidden]')) continue;
      const cursor = getComputedStyle(el).cursor;
      if (cursor !== 'pointer') {
        const name =
          el.getAttribute('aria-label') || el.textContent?.trim().slice(0, 40) || el.className.toString().slice(0, 40);
        out.push(`${el.tagName.toLowerCase()}[${el.getAttribute('type') ?? ''}] "${name}" cursor=${cursor}`);
      }
    }
    return out;
  }, SEL);
  for (const b of bad) seen.set(b, where);
}
const games = [
  game('a', 'Elden Ring', 'PlayStation 5', { status: 'Jogando', genre: 'RPG' }),
  game('b', 'Hades', 'PC', { status: 'Finalizado', rating: 9 }),
  game('c', 'Okami', 'PlayStation 2', { wishlist: true }),
];
test('todo elemento clicável mostra o cursor de mão', async ({ page }) => {
  await openApp(page, 'inicio', { games });
  await audit(page, 'inicio');
  await page.goto('/#colecao');
  await audit(page, 'colecao grade');
  await page
    .getByRole('button', { name: /Filtros/ })
    .click({ timeout: 1500 })
    .catch(() => {});
  await audit(page, 'colecao filtros');
  await page
    .getByRole('button', { name: 'Lista' })
    .click({ timeout: 1500 })
    .catch(() => {});
  await audit(page, 'colecao lista');
  await page.getByRole('button', { name: 'Selecionar jogos' }).click();
  await audit(page, 'colecao seleção');
  await page.getByRole('button', { name: 'Selecionar jogos' }).click();
  await page.goto('/#wishlist');
  await audit(page, 'desejos');
  await page.goto('/#numeros');
  await audit(page, 'numeros');
  await page.goto('/#colecao');
  await page.getByRole('button', { name: /^Editar jogo: Elden/ }).click();
  await audit(page, 'editar');
  await dialog(page)
    .getByRole('button', { name: /Trocar capa|Buscar capa/ })
    .click({ timeout: 1500 })
    .catch(() => {});
  await audit(page, 'editar capa');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Adicionar jogo' }).first().click();
  await audit(page, 'adicionar busca');
  await dialog(page).getByRole('button', { name: 'Preencher sem pesquisar' }).click();
  await audit(page, 'adicionar campos');
  await page.keyboard.press('Escape');
  await page.goto('/#wishlist');
  await page
    .getByRole('button', { name: /^Comprei!/ })
    .first()
    .click();
  await audit(page, 'comprei');
  await page.keyboard.press('Escape');
  await page
    .getByRole('button', { name: /^Sua conta/ })
    .first()
    .click();
  await audit(page, 'conta');
  await dialog(page)
    .getByRole('button', { name: /Buscar capas/ })
    .click({ timeout: 1500 })
    .catch(() => {});
  await audit(page, 'capas');
  expect([...seen].map(([item, where]) => `${where}: ${item}`)).toEqual([]);
});

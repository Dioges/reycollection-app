// Tela inicial: resumo, adicionados recentemente, plataformas e desejos no radar.
import { backToTab, cardTitles, expect, game, openApp, test } from './helpers.ts';

// Coleção pequena, com números fáceis de conferir: 3 jogos possuídos e 1 desejo (que não entra nas contas).
const GAMES = [
  game('a', 'Alpha', 'PC', { status: 'Finalizado', price: 100, addedAt: 1 }),
  game('b', 'Beta', 'PC', { status: 'Jogando', price: 50, addedAt: 2 }),
  game('c', 'Gamma', 'PlayStation 5', { addedAt: 3 }),
  game('w', 'Desejado', 'PC', { wishlist: true, price: 300, addedAt: 4 }),
];

test('saudação e resumo contam só os jogos possuídos', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 9, 15, 0)); // a saudação depende da hora do aparelho
  await openApp(page, 'inicio', { games: GAMES });
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Boa tarde, Pessoa.');
  await expect(page.getByTestId('resumo-total')).toContainText('3na coleção1 desejado');
  await expect(page.getByTestId('resumo-finalizados')).toContainText('1 33%');
  await expect(page.getByRole('progressbar', { name: 'Parte da coleção já finalizada' })).toHaveAttribute(
    'aria-valuenow',
    '33',
  );
  // Quem está jogando vira o herói da tela, no mesmo bloco da Coleção.
  const hero = page.getByRole('region', { name: 'Jogando agora' });
  await expect(hero).toContainText('Beta');
  await expect(page.getByTestId('resumo-jogando')).toHaveCount(0);
  await expect(page.getByTestId('resumo-valor')).toContainText(/R\$\s?150,00/);
});

test('recentes, plataformas e desejos no radar', async ({ page }) => {
  await openApp(page, 'inicio', { games: GAMES });
  // Só o título escrito embaixo da capa (a capa gerada tem só as iniciais, e é decorativa).
  await expect(page.getByTestId('recente').getByRole('paragraph')).toHaveText(['Gamma', 'Beta', 'Alpha']);
  await expect(page.getByRole('list', { name: 'Jogos por plataforma' }).getByRole('listitem')).toHaveText([
    /PC.*2 jogos\s*67%/,
    /PlayStation 5.*1 jogo\s*33%/,
  ]);
  await expect(page.getByTestId('desejo')).toHaveText([/Desejado/]);
  await page.getByRole('link', { name: 'Ver coleção' }).click();
  await expect(page).toHaveURL(/#colecao$/);
});

// 12 plataformas (mais que as 6 que o gráfico antigo mostrava), físicas e digitais, e um desejo que não conta.
const MANY = [
  ...Array.from({ length: 12 }, (_, i) =>
    Array.from({ length: 12 - i }, (_, n) =>
      game(`p${i}-${n}`, `Jogo ${i}-${n}`, `Plataforma ${i}`, { status: 'Finalizado', digital: n % 2 === 0 }),
    ),
  ).flat(),
  game('w', 'Desejado', 'PC', { wishlist: true }),
];
const TOTAL = (12 * 13) / 2; // 78

test('o gráfico mostra todas as plataformas, com quantidade e percentual certos', async ({ page }) => {
  await openApp(page, 'inicio', { games: MANY });
  const rows = page.getByRole('list', { name: 'Jogos por plataforma' }).getByRole('listitem');
  await expect(rows).toHaveCount(12);
  await expect(page.getByTestId('resumo-plataformas')).toHaveText(`${TOTAL} jogos · 12 plataformas`);
  await expect(rows.first()).toContainText(`Plataforma 0`);
  await expect(rows.first()).toHaveText(new RegExp(`12 jogos\\s*${Math.round((12 / TOTAL) * 100)}%`));
  await expect(rows.last()).toContainText('1 jogo');
  // Barra proporcional à maior: a primeira ocupa a largura toda.
  const width = (row: ReturnType<typeof rows.nth>) =>
    row.locator('div.h-2 > div').evaluate((el) => (el as HTMLElement).style.width);
  expect(await width(rows.first())).toBe('100%');
  expect(await width(rows.last())).toMatch(/^8\.3/);
});

test('o gráfico acompanha inclusões e exclusões', async ({ page }) => {
  await openApp(page, 'inicio', { games: [game('a', 'Alpha', 'PC'), game('b', 'Beta', 'Game Boy')] });
  const summary = page.getByTestId('resumo-plataformas');
  await expect(summary).toHaveText('2 jogos · 2 plataformas');
  await page.evaluate(() =>
    (window as unknown as { MOCK_REMOTE_EDIT: (fn: (g: unknown[]) => unknown[]) => void }).MOCK_REMOTE_EDIT((list) =>
      list.filter((g) => (g as { id: string }).id !== 'b'),
    ),
  );
  await backToTab(page);
  await expect(summary).toHaveText('1 jogo · 1 plataforma');
});

test('clicar numa plataforma abre a coleção filtrada', async ({ page }) => {
  await openApp(page, 'inicio', { games: GAMES });
  await page.getByRole('button', { name: /^Ver PC na coleção/ }).click();
  await expect(page).toHaveURL(/#colecao$/);
  await expect(page.getByRole('combobox', { name: 'Plataforma' })).toHaveValue('PC');
  expect(await cardTitles(page)).toHaveLength(2);
});

const WISHES = Array.from({ length: 10 }, (_, i) =>
  game(`w${i}`, `Desejo ${i}`, 'PC', { wishlist: true, addedAt: 100 - i }),
);

test('no radar, no computador, poucas plataformas: o cartão fica baixo e mostra o mínimo (3)', async ({ page }) => {
  await openApp(page, 'inicio', { games: [...GAMES.slice(0, 3), ...WISHES] });
  await expect(page.getByTestId('desejo')).toHaveCount(3);
});

test('no radar, no computador, a quantidade acompanha a altura do cartão vizinho', async ({ page }) => {
  const radar = page.getByTestId('desejo');
  // Muitas plataformas: o cartão vizinho cresce e o radar mostra mais, sem passar do cartão.
  await openApp(page, 'inicio', { games: [...MANY, ...WISHES] });
  await expect.poll(() => radar.count()).toBeGreaterThan(3);
  const section = page.locator('section[aria-labelledby="radar"]');
  const box = (await section.boundingBox())!;
  const last = (await radar.last().boundingBox())!;
  expect(last.y + last.height).toBeLessThanOrEqual(box.y + box.height);
  await expect(radar.first()).toContainText('Desejo 0'); // os mais recentes primeiro
});

test('clicar num desejo do radar abre a edição dele', async ({ page }) => {
  await openApp(page, 'inicio', { games: GAMES });
  await page.getByRole('button', { name: 'Editar desejo: Desejado' }).click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: /Editar desejo/ })).toBeVisible();
  await expect(page.getByRole('dialog').getByLabel('Título')).toHaveValue('Desejado');
});

test('no radar, no celular, são sempre 3', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await openApp(page, 'inicio', { games: [...MANY, ...WISHES] });
  await expect(page.getByTestId('desejo')).toHaveCount(3);
});

test('coleção vazia mostra os convites para começar', async ({ page }) => {
  await openApp(page, 'inicio', { games: [] });
  await expect(page.getByText('Sua coleção começa aqui')).toBeVisible();
  await expect(page.getByText('Sua coleção ainda não tem jogos.')).toBeVisible();
  await expect(page.getByText('Ainda não há jogos na sua lista')).toBeVisible();
});

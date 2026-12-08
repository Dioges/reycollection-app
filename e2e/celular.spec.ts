// Casca do app no celular (Pixel 7): abas embaixo no lugar da barra de ícones, alvos de toque grandes.
import { expect, mainNav, openApp, test } from './helpers.ts';

test('as abas de baixo navegam e a barra de ícones não aparece', async ({ page }) => {
  await openApp(page);
  await expect(mainNav(page)).toHaveCount(1); // só as abas: a barra lateral está escondida
  const tabs = mainNav(page).getByRole('link');
  await expect(tabs).toHaveText(['Início', 'Coleção', 'Desejos', 'Números']);

  await tabs.filter({ hasText: 'Desejos' }).tap();
  await expect(page.getByRole('heading', { level: 1, name: 'Desejos' })).toBeVisible();
  await expect(tabs.filter({ hasText: 'Desejos' })).toHaveAttribute('aria-current', 'page');
});

test('abas e botão de tema têm pelo menos 44 px para o dedo', async ({ page }) => {
  await openApp(page);
  const targets = [
    ...(await mainNav(page).getByRole('link').all()),
    page.getByRole('button', { name: 'Usar tema escuro' }),
  ];
  for (const target of targets) {
    const box = await target.boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(44);
    expect(box?.width).toBeGreaterThanOrEqual(44);
  }
});

test('as abas ficam presas embaixo da tela', async ({ page }) => {
  await openApp(page);
  const box = await mainNav(page).boundingBox();
  const height = page.viewportSize()!.height;
  expect(Math.round(box!.y + box!.height)).toBe(height);
});

test('na coleção, os filtros ficam atrás do botão "Filtros"', async ({ page }) => {
  await openApp(page, 'colecao');
  const platform = page.getByRole('combobox', { name: 'Plataforma' });
  await expect(platform).toBeHidden();
  const toggle = page.getByRole('button', { name: 'Filtros' });
  await toggle.tap();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await platform.selectOption('PC');
  await expect(page.getByTestId('cartao-jogo')).toHaveCount(1);
  await expect(toggle).toHaveText('Filtros (1)');
});

test('a coleção cabe na largura do celular, em duas colunas', async ({ page }) => {
  await openApp(page, 'colecao');
  const width = page.viewportSize()!.width;
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width); // sem rolagem lateral
  const [first, second] = await page.getByTestId('cartao-jogo').all();
  const a = (await first.boundingBox())!;
  const b = (await second.boundingBox())!;
  expect(b.y).toBe(a.y); // lado a lado
  expect(b.x).toBeGreaterThan(a.x);
});

test('o botão + abre o cadastro em tela cheia; na lista de desejos, adiciona um desejo', async ({ page }) => {
  await openApp(page, 'colecao');
  await page.getByRole('button', { name: 'Adicionar jogo' }).tap();
  const box = (await page.getByRole('dialog').boundingBox())!;
  const viewport = page.viewportSize()!;
  expect(Math.round(box.width)).toBe(viewport.width);
  expect(Math.round(box.height)).toBe(viewport.height);
  await page.getByRole('dialog').getByRole('button', { name: 'Fechar' }).tap();

  await mainNav(page).getByRole('link', { name: 'Desejos' }).tap();
  await page.getByRole('button', { name: 'Adicionar desejo' }).tap();
  await page.getByRole('dialog').getByRole('button', { name: 'Preencher sem pesquisar' }).tap();
  await expect(page.getByRole('dialog').getByLabel('Na lista de desejos (ainda não tenho)')).toBeChecked();
});

test('o "Comprei!" sobe de baixo, encostado na borda da tela', async ({ page }) => {
  await openApp(page, 'wishlist');
  await page.getByRole('button', { name: 'Comprei! Hollow Knight: Silksong' }).tap();
  const box = (await page.getByRole('dialog').boundingBox())!;
  expect(Math.round(box.y + box.height)).toBe(page.viewportSize()!.height);
});

test('a conta abre pelo avatar da tela inicial, subindo de baixo', async ({ page }) => {
  await openApp(page);
  const avatar = page.getByRole('button', { name: 'Sua conta: Pessoa Teste' });
  const target = (await avatar.boundingBox())!;
  expect(target.height).toBeGreaterThanOrEqual(44);
  await avatar.tap();
  const box = (await page.getByRole('dialog').boundingBox())!;
  expect(Math.round(box.y + box.height)).toBe(page.viewportSize()!.height);
});

test('a barra da seleção fica acima das abas e esconde o botão +', async ({ page }) => {
  await openApp(page, 'colecao');
  await page.getByRole('button', { name: 'Selecionar jogos' }).tap();
  const bar = page.getByRole('region', { name: 'Jogos selecionados' });
  await expect(page.getByRole('button', { name: 'Adicionar jogo' })).toBeHidden();
  const barBox = (await bar.boundingBox())!;
  const tabsBox = (await mainNav(page).boundingBox())!;
  expect(Math.round(barBox.y + barBox.height)).toBe(Math.round(tabsBox.y));
  expect(Math.round(barBox.width)).toBe(page.viewportSize()!.width);
  await bar.getByRole('button', { name: 'Cancelar seleção' }).tap();
  await expect(page.getByRole('button', { name: 'Adicionar jogo' })).toBeVisible();
});

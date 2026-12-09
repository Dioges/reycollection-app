// Casca do app no celular (Pixel 7): abas embaixo no lugar da barra de ícones, alvos de toque grandes.
import { expect, game, mainNav, openApp, test } from './helpers.ts';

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

// Plataforma de nome longo na lista de desejos alargava a coluna única das grades e a página rolava para o lado.
test('nenhuma tela rola para o lado, mesmo com plataforma de nome longo', async ({ page }) => {
  const snes = 'Super Nintendo Entertainment System';
  const games = [
    game('1', 'Super Metroid', snes, { status: 'Finalizado', price: 180 }),
    game('2', 'Zelda', 'Nintendo Switch', { status: 'Jogando', price: 349 }),
    game('3', 'Hades', 'PC', { price: 60 }),
    game('4', 'Pokémon Red', 'Game Boy', { price: 120 }),
    game('5', 'Chrono Trigger', snes, { wishlist: true, price: 500 }),
    game('6', 'Metroid Prime 4', 'Nintendo Switch 2', { wishlist: true, price: 350 }),
  ];
  await openApp(page, 'inicio', { games });
  for (const view of ['inicio', 'colecao', 'wishlist', 'numeros']) {
    await page.goto(`/#${view}`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const { scroll, width } = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      width: document.documentElement.clientWidth,
    }));
    expect(scroll, `largura da página em #${view}`).toBe(width);
  }
});

test('na Coleção, Filtros e os botões de visão dividem a linha e a ordem fica dentro dos filtros', async ({ page }) => {
  await openApp(page, 'colecao');
  const filtros = page.getByRole('button', { name: /^Filtros/ });
  const grade = page.getByRole('button', { name: 'Ver em grade' });
  const [a, b] = [(await filtros.boundingBox())!, (await grade.boundingBox())!];
  expect(Math.abs(a.y - b.y), 'mesma linha').toBeLessThan(8);

  const ordem = page.getByRole('combobox', { name: 'Ordenar' });
  await expect(ordem).toBeHidden();
  await filtros.tap();
  await ordem.selectOption('title');
  await expect(ordem).toHaveValue('title');
});

test('a grade da Coleção mostra 3 jogos por linha no celular', async ({ page }) => {
  await openApp(page, 'colecao');
  const cards = page.getByTestId('cartao-jogo');
  const [a, b, c, d] = await Promise.all([0, 1, 2, 3].map(async (i) => (await cards.nth(i).boundingBox())!));
  expect(Math.abs(a.y - b.y)).toBeLessThan(2);
  expect(Math.abs(a.y - c.y)).toBeLessThan(2);
  expect(d.y).toBeGreaterThan(a.y + a.height); // o quarto já está na linha de baixo
});

test('"Jogando agora" com vários jogos: sem setas, arrastar troca o jogo e nada vaza para o lado', async ({ page }) => {
  await openApp(page, 'colecao', {
    games: [
      game('z', 'Zelda', 'Nintendo Switch', { status: 'Jogando', updatedAt: 3 }),
      game('m', 'Mario Kart World', 'Nintendo Switch 2', { status: 'Jogando', updatedAt: 2 }),
      game('h', 'Hades', 'PC', { status: 'Jogando', updatedAt: 1 }),
    ],
  });
  const hero = page.getByRole('region', { name: 'Jogando agora' });
  const position = hero.getByTestId('jogando-posicao');
  await expect(position).toHaveText('1 de 3');

  // O arrastar com o dedo é a rolagem nativa da faixa: rolar a faixa faz o mesmo caminho.
  await hero.getByRole('list').evaluate((track) => track.scrollBy({ left: track.clientWidth }));
  await expect(position).toHaveText('2 de 3');

  await hero.getByRole('list').evaluate((track) => track.scrollBy({ left: track.clientWidth }));
  await expect(position).toHaveText('3 de 3');

  // No celular não há setas: a troca é só arrastando.
  await expect(hero.getByRole('button', { name: 'Próximo jogo' })).toBeHidden();
  await expect(hero.getByRole('button', { name: 'Jogo anterior' })).toBeHidden();

  // A página não ganha rolagem para o lado por causa da faixa.
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test('no formulário, a nota de jogo não finalizado aparece travada com a dica, sem vazar para o lado', async ({
  page,
}) => {
  await openApp(page, 'colecao');
  await page.getByRole('button', { name: 'Editar jogo: Hades' }).tap();
  const form = page.getByRole('dialog');
  const rating = form.getByLabel('Nota (0 a 10)');
  await expect(rating).toBeDisabled();
  await expect(rating).toHaveValue('8,5');
  await expect(form.getByText('Só jogos finalizados recebem nota.')).toBeVisible();
  await form.getByText('Finalizado', { exact: true }).tap();
  await expect(rating).toBeEnabled();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test('as faixas que rolam para o lado não mostram barra de rolagem', async ({ page }) => {
  await openApp(page, 'colecao');
  const hidden = (locator: ReturnType<typeof page.getByRole>) =>
    locator.evaluate((element) => getComputedStyle(element).scrollbarWidth);
  await expect.poll(() => hidden(page.getByRole('group', { name: 'Status' }))).toBe('none');
  await expect.poll(() => hidden(page.getByRole('region', { name: 'Jogando agora' }).getByRole('list'))).toBe('none');
  // A faixa continua rolando com o dedo (rolagem nativa).
  const status = page.getByRole('group', { name: 'Status' });
  await status.evaluate((element) => element.scrollBy({ left: 200 }));
  await expect.poll(() => status.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

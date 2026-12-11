// Tela "Minha coleção": busca, filtros, ordenação, grade/lista, Ctrl+K e o bloco "Jogando agora".
import { cardTitles, expect, game, mainNav, openApp, remoteGame, test } from './helpers.ts';

test('busca por título sem diferenciar acentos, com a contagem do que aparece', async ({ page }) => {
  await openApp(page, 'colecao');
  const search = page.getByRole('searchbox', { name: 'Buscar na coleção' });
  await search.fill('zelda');
  expect((await cardTitles(page)).sort()).toEqual([
    'The Legend of Zelda: Tears of the Kingdom',
    'Zelda: A Link Between Worlds',
  ]);
  await expect(page.getByTestId('contagem')).toHaveText('2 de 7 jogos');
  await search.fill('pokemon');
  expect(await cardTitles(page)).toEqual(['Pokémon Red']);
});

test('filtra por status, plataforma e ordena por título', async ({ page }) => {
  await openApp(page, 'colecao');
  const status = page.getByRole('group', { name: 'Status' });
  await status.getByRole('button', { name: 'Pausados' }).click();
  await expect(status.getByRole('button', { name: 'Pausados' })).toHaveAttribute('aria-pressed', 'true');
  expect(await cardTitles(page)).toEqual(['Hades']); // Persona 4 Golden é desejo: não entra
  await status.getByRole('button', { name: 'Todos' }).click();

  await page.getByRole('combobox', { name: 'Plataforma' }).selectOption('Nintendo Switch');
  expect(await cardTitles(page)).toEqual(['The Legend of Zelda: Tears of the Kingdom']);
  await page.getByRole('combobox', { name: 'Plataforma' }).selectOption('');

  await page.getByRole('combobox', { name: 'Ordenar' }).selectOption('title');
  const sorted = await cardTitles(page);
  expect(sorted).toHaveLength(7);
  expect(sorted).toEqual([...sorted].sort((a, b) => a.localeCompare(b, 'pt-BR')));
});

test('filtro por mídia: só físicos ou só digitais', async ({ page }) => {
  await openApp(page, 'colecao', {
    games: [
      game('a', 'Bloodborne', 'PlayStation 4'),
      game('b', 'Hades', 'Nintendo Switch', { digital: true }),
      game('c', 'Halo', 'Xbox'),
    ],
  });
  const media = page.getByRole('combobox', { name: 'Mídia' });
  await media.selectOption('digital');
  expect(await cardTitles(page)).toEqual(['Hades']);
  await media.selectOption('fisico');
  expect((await cardTitles(page)).sort()).toEqual(['Bloodborne', 'Halo']);
  await expect(page.getByTestId('contagem')).toHaveText('2 de 3 jogos');
});

test('sem resultado, "Limpar filtros" mostra tudo de novo', async ({ page }) => {
  await openApp(page, 'colecao');
  await page.getByRole('searchbox', { name: 'Buscar na coleção' }).fill('nada parecido');
  await expect(page.getByText('Nenhum jogo encontrado')).toBeVisible();
  await page.getByRole('button', { name: 'Limpar filtros' }).click();
  await expect(page.getByTestId('cartao-jogo')).toHaveCount(7);
  await expect(page.getByRole('searchbox', { name: 'Buscar na coleção' })).toHaveValue('');
});

test('os filtros continuam ao trocar de tela e voltar', async ({ page }) => {
  await openApp(page, 'colecao');
  await page.getByRole('searchbox', { name: 'Buscar na coleção' }).fill('hades');
  await mainNav(page).getByRole('link', { name: 'Números' }).click();
  await mainNav(page).getByRole('link', { name: 'Coleção' }).click();
  await expect(page.getByRole('searchbox', { name: 'Buscar na coleção' })).toHaveValue('hades');
  expect(await cardTitles(page)).toEqual(['Hades']);
});

test('alterna entre grade e lista', async ({ page }) => {
  await openApp(page, 'colecao');
  const games = page.getByTestId('jogos');
  await expect(games).toHaveAttribute('data-layout', 'grade');
  await page.getByRole('button', { name: 'Ver em lista' }).click();
  await expect(games).toHaveAttribute('data-layout', 'lista');
  await expect(page.getByRole('button', { name: 'Ver em lista' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('cartao-jogo')).toHaveCount(7);
  await page.getByRole('button', { name: 'Ver em grade' }).click();
  await expect(games).toHaveAttribute('data-layout', 'grade');
});

test('Ctrl+K leva para a coleção com a busca em foco', async ({ page }) => {
  await openApp(page, 'inicio');
  await page.keyboard.press('Control+k');
  await expect(page).toHaveURL(/#colecao$/);
  await expect(page.getByRole('searchbox', { name: 'Buscar na coleção' })).toBeFocused();
});

test('"Jogando agora" destaca um jogo e o marca como finalizado', async ({ page }) => {
  await openApp(page, 'colecao', {
    games: [
      game('z', 'Zelda', 'Nintendo Switch', { status: 'Jogando', updatedAt: 2 }),
      game('m', 'Mario Kart World', 'Nintendo Switch 2', { status: 'Jogando', updatedAt: 1 }),
      game('h', 'Hades', 'PC', { status: 'Pausado' }),
      game('q', 'Celeste', 'PC'),
    ],
  });
  const hero = page.getByRole('region', { name: 'JOGANDO AGORA' });
  await expect(hero).toContainText('Zelda'); // o que mexeu por último
  await expect(hero.getByTestId('na-fila')).toHaveText(/^1 quero jogar\s*1 pausado$/);

  // Dois jogos viram carrossel: o botão é o do primeiro cartão.
  await hero
    .getByRole('listitem', { name: /^1 de 2/ })
    .getByRole('button', { name: 'Marcar como finalizado' })
    .click();
  await expect(page.getByTestId('aviso')).toHaveText('Zelda foi para os finalizados.');
  await expect(hero).toContainText('Mario Kart World');
  const saved = await remoteGame(page, 'z');
  expect(saved?.status).toBe('Finalizado');
  expect(saved?.finishedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
});

test('coleção vazia convida a começar e não mostra o destaque', async ({ page }) => {
  await openApp(page, 'colecao', { games: [] });
  await expect(page.getByText('Sua coleção começa aqui')).toBeVisible();
  await expect(page.getByRole('region', { name: 'JOGANDO AGORA' })).toHaveCount(0);
});

test('coleção grande aparece aos poucos: 60 jogos e mais ao rolar até o fim', async ({ page }) => {
  const many = Array.from({ length: 130 }, (_, i) =>
    game(`g${i}`, `Jogo ${String(i + 1).padStart(3, '0')}`, 'PC', { addedAt: 1000 - i }),
  );
  await openApp(page, 'colecao', { games: many });
  await expect(page.getByTestId('contagem')).toHaveText('130 jogos');
  const cards = page.getByTestId('cartao-jogo');
  await expect(cards).toHaveCount(60);

  // Rolar até o marcador no fim da lista traz mais jogos, até acabar (aí o marcador some).
  await page.getByTestId('mais-jogos').scrollIntoViewIfNeeded();
  await expect(cards).toHaveCount(120);
  await page.getByTestId('mais-jogos').scrollIntoViewIfNeeded();
  await expect(cards).toHaveCount(130);
  await expect(page.getByTestId('mais-jogos')).toHaveCount(0);

  // A busca procura em todos os jogos, não só nos que já apareceram; e volta a mostrar 60 depois.
  const search = page.getByRole('searchbox', { name: 'Buscar na coleção' });
  await search.fill('jogo 130');
  expect(await cardTitles(page)).toEqual(['Jogo 130']);
  await search.fill('');
  await expect(cards).toHaveCount(60);
});

test('filtros: o que está em uso fica marcado, e combinar Plataforma, Gênero e Mídia continua filtrando', async ({
  page,
}) => {
  await openApp(page, 'colecao', {
    games: [
      game('a', 'Zelda', 'Nintendo Switch', { genre: 'Aventura' }),
      game('b', 'Mario Kart World', 'Nintendo Switch', { genre: 'Corrida', digital: true }),
      game('c', 'Hades', 'PC', { genre: 'Aventura', digital: true }),
    ],
  });
  const platform = page.getByRole('combobox', { name: 'Plataforma' });
  const genre = page.getByRole('combobox', { name: 'Gênero' });
  const media = page.getByRole('combobox', { name: 'Mídia' });
  for (const select of [platform, genre, media]) await expect(select).not.toHaveAttribute('data-active');

  await platform.selectOption('Nintendo Switch');
  await expect(platform).toHaveAttribute('data-active', 'true');
  await expect(page.getByTestId('cartao-jogo')).toHaveCount(2);
  await genre.selectOption('Aventura');
  await expect(genre).toHaveAttribute('data-active', 'true');
  await expect(page.getByTestId('cartao-jogo')).toHaveCount(1);
  await expect(page.getByTestId('cartao-jogo')).toContainText('Zelda');
  await genre.selectOption('');
  await media.selectOption('digital');
  await expect(page.getByTestId('cartao-jogo')).toHaveCount(1);
  await expect(page.getByTestId('cartao-jogo')).toContainText('Mario Kart World');

  await platform.selectOption('');
  await media.selectOption('');
  for (const select of [platform, genre, media]) await expect(select).not.toHaveAttribute('data-active');
  await expect(page.getByRole('combobox', { name: 'Ordenar' })).not.toHaveAttribute('data-active');
  await expect(page.getByTestId('cartao-jogo')).toHaveCount(3);
});

test.describe('menu ⋯ do cartão', () => {
  const GAMES = [
    game('a', 'Elden Ring', 'PlayStation 5', { status: 'Jogando' }),
    game('b', 'Hades', 'PC', { status: 'Finalizado', rating: 9 }),
  ];
  const card = (page: import('@playwright/test').Page, title: string) =>
    page.getByTestId('cartao-jogo').filter({ hasText: title });

  test('abre, edita e finaliza sem perder o clique no cartão', async ({ page }) => {
    await openApp(page, 'colecao', { games: GAMES });
    await card(page, 'Elden Ring').hover();
    await page.getByRole('button', { name: 'Ações: Elden Ring' }).click();
    await expect(page.getByRole('menuitem', { name: 'Editar' })).toBeVisible();
    await page.getByRole('menuitem', { name: 'Marcar como finalizado' }).click();
    await expect(page.getByTestId('aviso')).toHaveText('Elden Ring foi para os finalizados.');
    expect((await remoteGame(page, 'a'))?.status).toBe('Finalizado');
    // Já finalizado: a opção some do menu.
    await page.getByRole('button', { name: 'Ações: Elden Ring' }).click();
    await expect(page.getByRole('menuitem', { name: 'Marcar como finalizado' })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menu')).toHaveCount(0);
    // O cartão inteiro continua abrindo a edição.
    await page.getByRole('button', { name: 'Editar jogo: Hades' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
  });

  test('Editar abre o formulário e Excluir tem Desfazer', async ({ page }) => {
    await openApp(page, 'colecao', { games: GAMES });
    await page.getByRole('button', { name: 'Ações: Hades' }).click();
    await page.getByRole('menuitem', { name: 'Editar' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: 'Ações: Hades' }).click();
    await page.getByRole('menuitem', { name: 'Excluir' }).click();
    await expect(card(page, 'Hades')).toHaveCount(0);
    await page.getByTestId('aviso').getByRole('button', { name: 'Desfazer' }).click();
    await expect(card(page, 'Hades')).toHaveCount(1);
  });

  test('sem conexão não há menu, só a consulta', async ({ page }) => {
    await openApp(page, 'colecao', { games: GAMES });
    await page.evaluate(() => {
      (window as unknown as { MOCK_OFFLINE: boolean }).MOCK_OFFLINE = true;
      window.dispatchEvent(new Event('offline'));
    });
    await expect(page.getByTestId('estado-salvamento')).toContainText('offline', { timeout: 15_000 });
    await expect(page.getByRole('button', { name: /^Ações:/ })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Ver detalhes: Hades' })).toBeVisible();
  });
});

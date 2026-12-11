// Capas: escolha no formulário (IGDB, TheGamesDB e SteamGridDB) e busca em lote das que faltam.
// No build de teste a busca em lote não espera 3,2 s entre as pesquisas (o espaçamento é testado nos testes de
// unidade de src/covers/coverSearch.test.ts).
import type { Page } from '@playwright/test';
import { dialog, expect, game, openAccount, openApp, openCard, remoteGame, remoteGames, test } from './helpers.ts';

type Body = { action: string; q?: string; platform?: string; limit?: number; versions?: boolean; ids?: number[] };
type Window = { MOCK_INVOKE: unknown; SEARCHES: Body[] };

// Respostas simuladas da função igdb; window.SEARCHES guarda as chamadas. mode muda o comportamento.
function mockIgdb(mode: string) {
  const w = window as unknown as Window;
  w.SEARCHES = [];
  const failure = (status: number, payload: unknown) => ({
    error: { message: 'Edge Function returned a non-2xx status code', context: { status, json: async () => payload } },
    data: null,
  });
  const thumb = (id: number) => `https://cdn2.steamgriddb.com/thumb/${id}.jpg`;
  w.MOCK_INVOKE = async (body: Body) => {
    if (body.action === 'filters') return { error: null, data: { platforms: [], genres: [], themes: [] } };
    w.SEARCHES.push(body);
    if (body.action === 'covers') return { error: null, data: { covers: { 77: 'capaVinculada' } } };
    if (body.action === 'coverOptions') {
      if (body.q === 'Antiga') return failure(400, { error: 'Ação inválida.' });
      if (body.q === 'Falha')
        return failure(503, { error: 'As opções extras de capa não estão configuradas (secret STEAMGRIDDB_API_KEY).' });
      return {
        error: null,
        data: {
          games: [
            { id: 10, name: 'Hades', coverImage: null, coverUrl: thumb(1), source: 'sgdb', author: 'Fulano' },
            { id: 10, name: 'Hades', coverImage: null, coverUrl: thumb(2), source: 'sgdb', author: 'Beltrana' },
          ],
        },
      };
    }
    if (mode === 'dia') return failure(429, { error: 'Limite diário.', limit: 'day', resetAt: '2026-12-08T13:30:00Z' });
    if (mode === 'falha' && body.q === 'Hades') return failure(502, { error: 'Não foi possível acessar a IGDB.' });
    const results: Record<string, unknown[]> = {
      'Elden Ring': [
        { id: 11, name: 'Elden Ring', coverImage: 'capaA', platforms: ['PlayStation 5'] },
        { id: 12, name: 'Elden Ring Nightreign', coverImage: 'capaB', platforms: ['PlayStation 5'] },
        { id: 13, name: 'Sem capa', coverImage: null },
      ],
      Hades: [{ id: 21, name: 'Hades II', coverImage: 'capaH', platforms: ['PC (Microsoft Windows)'] }],
      Sonic: [
        {
          id: 53,
          name: 'Sonic',
          coverImage: null,
          coverUrl: 'https://cdn.thegamesdb.net/images/thumb/boxart/front/53-1.jpg',
          source: 'tgdb',
          platforms: ['Sega Genesis'],
        },
      ],
    };
    return { error: null, data: { games: results[body.q ?? ''] ?? [] } };
  };
}

const searches = (page: Page) => page.evaluate(() => (window as unknown as Window).SEARCHES);
const coverOptions = (page: Page) =>
  dialog(page)
    .getByRole('list', { name: /^Capas/ })
    .getByRole('button');
const status = (page: Page) => dialog(page).getByTestId('capa-status');
const save = (page: Page) => dialog(page).getByRole('button', { name: 'Salvar alterações' }).click();

async function openCovers(page: Page) {
  await openAccount(page);
  await dialog(page)
    .getByRole('button', { name: /Buscar capas que faltam/ })
    .click();
  await expect(dialog(page).getByRole('heading', { name: 'Buscar capas que faltam' })).toBeVisible();
}
const progress = (page: Page) => dialog(page).getByTestId('capas-andamento');
const pendingTitles = (page: Page) =>
  dialog(page).getByRole('list', { name: 'Jogos para escolher a capa' }).getByRole('listitem').locator('p.font-bold');

test.describe('no formulário', () => {
  test('busca só pelo nome, em todas as plataformas; outro nome com Enter não salva; escolhe e grava', async ({
    page,
  }) => {
    await page.addInitScript(mockIgdb, 'ok');
    await openApp(page, 'colecao');
    await openCard(page, 'Elden Ring');
    await dialog(page).getByRole('button', { name: 'Buscar capa' }).click();
    await expect(coverOptions(page)).toHaveCount(2); // só os resultados com capa
    expect((await searches(page)).at(-1)).toMatchObject({ q: 'Elden Ring', platform: '', versions: true, limit: 30 });
    await expect(status(page)).toHaveText('Escolha a capa (2 resultados, de todas as plataformas).');

    const other = dialog(page).getByRole('searchbox', { name: 'Nome para buscar a capa' });
    await expect(other).toHaveValue('Elden Ring');
    await other.fill('Hades');
    await other.press('Enter');
    await expect(coverOptions(page)).toHaveCount(1);
    await expect(dialog(page).getByLabel('Título')).toHaveValue('Elden Ring');

    await other.fill('Elden Ring');
    await dialog(page).getByRole('button', { name: 'Buscar de novo' }).click();
    await coverOptions(page).nth(1).click();
    await expect(status(page)).toHaveText('Capa escolhida. Salve para gravar.');
    await expect(dialog(page).getByRole('img', { name: 'Capa escolhida' })).toHaveAttribute('src', /capaB\.jpg$/);
    await save(page);
    await expect(dialog(page)).toHaveCount(0);
    expect(await remoteGame(page, 'bb')).toMatchObject({ coverImage: 'capaB', igdbId: 12 });
  });

  test('sem título, pede o título antes de buscar', async ({ page }) => {
    await page.addInitScript(mockIgdb, 'ok');
    await openApp(page, 'colecao');
    await openCard(page, 'Elden Ring');
    await dialog(page).getByLabel('Título').fill('');
    await dialog(page).getByRole('button', { name: 'Buscar capa' }).click();
    await expect(status(page)).toHaveText('Preencha o título para buscar a capa.');
    await expect(dialog(page).getByLabel('Título')).toBeFocused();
  });

  test('capa do TheGamesDB mostra a fonte e guarda o id dela, sem vínculo com a IGDB', async ({ page }) => {
    await page.addInitScript(mockIgdb, 'ok');
    await openApp(page, 'colecao', { games: [game('sonic', 'Sonic', 'Mega Drive')] });
    await openCard(page, 'Sonic');
    await dialog(page).getByRole('button', { name: 'Buscar capa' }).click();
    await expect(coverOptions(page)).toHaveCount(1);
    await expect(coverOptions(page).first()).toContainText('TheGamesDB');
    await coverOptions(page).first().click();
    await save(page);
    await expect(dialog(page)).toHaveCount(0);
    expect(await remoteGame(page, 'sonic')).toMatchObject({ igdbId: null, coverSource: 'tgdb', sources: { tgdb: 53 } });
    await openCard(page, 'Sonic');
    await expect(status(page)).toHaveText('Capa: TheGamesDB.');
  });
});

test.describe('mais opções na SteamGridDB', () => {
  test.use({ allowedErrors: [/IGDB Edge Function/] });

  test('só pelo botão: acrescenta as opções com o autor e grava a escolhida', async ({ page }) => {
    await page.addInitScript(mockIgdb, 'ok');
    await openApp(page, 'colecao', { games: [game('hades', 'Hades', 'PC')] });
    await openCard(page, 'Hades');
    await dialog(page).getByRole('button', { name: 'Buscar capa' }).click();
    await expect(coverOptions(page)).toHaveCount(1);
    expect((await searches(page)).some((s) => s.action === 'coverOptions')).toBe(false);
    await dialog(page).getByRole('button', { name: 'Mais opções na SteamGridDB' }).click();
    await expect(coverOptions(page)).toHaveCount(3);
    await expect(dialog(page).getByRole('button', { name: 'Mais opções na SteamGridDB' })).toHaveCount(0);
    await expect(coverOptions(page).nth(1)).toContainText('SteamGridDB, por Fulano');
    await expect(status(page)).toContainText('2 da SteamGridDB');
    await coverOptions(page).nth(2).click();
    await save(page);
    await expect(dialog(page)).toHaveCount(0);
    expect(await remoteGame(page, 'hades')).toMatchObject({
      igdbId: null,
      coverImage: null,
      coverUrl: 'https://cdn2.steamgriddb.com/thumb/2.jpg',
      coverSource: 'sgdb',
      sources: { sgdb: 10 },
    });
  });

  test('função antiga pede para publicá-la de novo; sem a chave, avisa e deixa tentar de novo', async ({ page }) => {
    await page.addInitScript(mockIgdb, 'ok');
    await openApp(page, 'colecao', { games: [game('hades', 'Hades', 'PC')] });
    await openCard(page, 'Hades');
    const title = dialog(page).getByLabel('Título');
    const more = dialog(page).getByRole('button', { name: 'Mais opções na SteamGridDB' });
    await title.fill('Antiga');
    await dialog(page).getByRole('button', { name: 'Buscar capa' }).click();
    await more.click();
    await expect(status(page)).toContainText('supabase functions deploy igdb');

    await title.fill('Falha');
    await dialog(page).getByRole('button', { name: 'Buscar capa' }).click();
    await more.click();
    await expect(status(page)).toContainText('STEAMGRIDDB_API_KEY');
    await expect(more).toBeEnabled();
  });
});

test.describe('em lote', () => {
  const GAMES = [
    game('elden', 'Elden Ring', 'PlayStation 5'),
    game('elden-2', 'Elden Ring', 'PlayStation 5', { digital: true }),
    game('hades', 'Hades', 'PC'),
    game('red', 'Pokémon Red', 'Game Boy'),
    game('zelda', 'Zelda', 'Nintendo Switch', { coverImage: 'jatem', igdbId: 5 }),
  ];

  test('aplica as capas certas, lista o resto para escolher e não pesquisa de novo depois de recarregar', async ({
    page,
  }) => {
    await page.addInitScript(mockIgdb, 'ok');
    await openApp(page, 'colecao', { games: GAMES });
    await openCovers(page);
    await expect(dialog(page)).toContainText('4 jogos estão sem capa');
    await dialog(page).getByRole('button', { name: 'Começar' }).click();
    await expect(progress(page)).toHaveText('Busca concluída: 2 capas aplicadas; 2 jogos para escolher.');
    await expect(dialog(page).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
    // As duas cópias de Elden Ring usam a mesma pesquisa; o jogo que já tinha capa não é pesquisado.
    expect((await searches(page)).map((s) => `${s.q}|${s.platform}`)).toEqual([
      'Elden Ring|platform-name:PlayStation%205',
      'Hades|platform-name:PC',
      'Pokémon Red|platform-name:Game%20Boy',
      'Pokémon Red|',
    ]);
    const covers = Object.fromEntries((await remoteGames(page)).map((g) => [g.id, g.coverImage]));
    expect(covers).toEqual({ elden: 'capaA', 'elden-2': 'capaA', hades: null, red: null, zelda: 'jatem' });
    await expect(pendingTitles(page)).toHaveText(['Hades', 'Pokémon Red']);
    await expect(dialog(page)).toContainText('A busca já passou por todos os jogos sem capa');
    await expect(dialog(page).getByRole('button', { name: /Começar|Continuar/ })).toHaveCount(0);

    // A lista fica guardada no navegador: depois de recarregar, continua lá (e a próxima busca pula esses jogos).
    // O banco simulado volta ao começo ao recarregar, por isso não confere a contagem de jogos sem capa aqui.
    await page.reload();
    await expect(page.getByTestId('estado-salvamento')).toContainText('Coleção online e atualizada');
    await openCovers(page);
    await expect(pendingTitles(page)).toHaveText(['Hades', 'Pokémon Red']);
    await dialog(page).getByRole('button', { name: 'Pesquisar estes jogos de novo na próxima busca' }).click();
    await expect(dialog(page).getByRole('list', { name: 'Jogos para escolher a capa' })).toHaveCount(0);
  });

  test('escolhe a capa na própria lista ou abre o formulário já buscando', async ({ page }) => {
    await page.addInitScript(mockIgdb, 'ok');
    await openApp(page, 'colecao', { games: GAMES });
    await openCovers(page);
    await dialog(page).getByRole('button', { name: 'Começar' }).click();
    await expect(progress(page)).toContainText('Busca concluída');

    // Hades foi pesquisado pela plataforma: abrir pesquisa só pelo nome. Pokémon Red já foi pesquisado assim.
    await dialog(page).getByRole('button', { name: 'Escolher capa: Pokémon Red' }).click();
    await expect(dialog(page)).toContainText('Nenhuma capa encontrada com este título.');
    await dialog(page).getByRole('button', { name: 'Escolher capa: Hades' }).click();
    await expect(dialog(page).getByRole('list', { name: 'Capas para Hades' }).getByRole('button')).toHaveCount(1);
    expect((await searches(page)).at(-1)).toMatchObject({ q: 'Hades', platform: '', limit: 30 });
    await dialog(page).getByRole('list', { name: 'Capas para Hades' }).getByRole('button').click();
    await expect(page.getByTestId('aviso')).toHaveText('Capa de “Hades” aplicada.');
    expect(await remoteGame(page, 'hades')).toMatchObject({ coverImage: 'capaH', igdbId: 21 });
    await expect(pendingTitles(page)).toHaveText(['Pokémon Red']);

    await dialog(page).getByRole('button', { name: 'Escolher capa: Pokémon Red' }).click();
    await dialog(page).getByRole('button', { name: 'Buscar por outro nome no formulário' }).click();
    await expect(dialog(page).getByRole('heading', { name: /Editar jogo/ })).toBeVisible();
    await expect(dialog(page).getByRole('searchbox', { name: 'Nome para buscar a capa' })).toHaveValue('Pokémon Red');
  });

  test('jogos já vinculados à IGDB pegam a capa pelo id', async ({ page }) => {
    await page.addInitScript(mockIgdb, 'ok');
    await openApp(page, 'colecao', { games: [game('v', 'Qualquer', 'PC', { igdbId: 77 })] });
    await openCovers(page);
    await dialog(page).getByRole('button', { name: 'Começar' }).click();
    await expect(progress(page)).toHaveText('Busca concluída: 1 capa aplicada.');
    expect((await searches(page)).map((s) => s.action)).toEqual(['covers']);
    expect(await remoteGame(page, 'v')).toMatchObject({ coverImage: 'capaVinculada' });
  });

  test('uma capa de outra fonte conta como capa', async ({ page }) => {
    await page.addInitScript(mockIgdb, 'ok');
    const tgdb = 'https://cdn.thegamesdb.net/images/original/boxart/front/9-1.jpg';
    await openApp(page, 'colecao', {
      games: [game('ext', 'Hades', 'PC', { coverUrl: tgdb, coverSource: 'tgdb' }), game('sem', 'Elden Ring', 'PS5')],
    });
    await openCovers(page);
    await expect(dialog(page)).toContainText('1 jogo está sem capa');
  });

  test.describe('com erros', () => {
    test.use({ allowedErrors: [/IGDB Edge Function/] });

    test('erro num jogo: vai para a lista e a próxima busca tenta de novo', async ({ page }) => {
      await page.addInitScript(mockIgdb, 'falha');
      await openApp(page, 'colecao', { games: [game('hades', 'Hades', 'PC'), game('e', 'Elden Ring', 'PS5')] });
      await openCovers(page);
      await dialog(page).getByRole('button', { name: 'Começar' }).click();
      await expect(progress(page)).toHaveText(
        'Busca concluída: 1 capa aplicada; 1 jogo para escolher (1 por falha na pesquisa).',
      );
      await expect(pendingTitles(page)).toHaveText(['Hades']);
      await expect(dialog(page)).toContainText('1 jogo está sem capa');
      await dialog(page).getByRole('button', { name: 'Continuar a busca' }).click();
      await expect(progress(page)).toContainText('Busca concluída');
      expect((await searches(page)).filter((s) => s.q === 'Hades').length).toBeGreaterThan(2);
    });

    test('limite diário para a busca e diz quando ela pode continuar', async ({ page }) => {
      await page.addInitScript(mockIgdb, 'dia');
      await openApp(page, 'colecao', { games: [game('e', 'Elden Ring', 'PS5'), game('h', 'Hades', 'PC')] });
      await openCovers(page);
      await dialog(page).getByRole('button', { name: 'Começar' }).click();
      await expect(progress(page)).toContainText('Limite de 2.000 pesquisas por dia atingido');
      await expect(progress(page)).toContainText('0 capas aplicadas.');
    });
  });
});

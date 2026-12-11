// Base dos testes de ponta a ponta: a página abre com o Supabase simulado (fixtures/mock-supabase.js), sem rede
// externa, e o teste falha se aparecer erro no console, erro de JavaScript ou um confirm/alert inesperado.
import { fileURLToPath } from 'node:url';
import { expect, test as base, type Page } from '@playwright/test';

const MOCK = fileURLToPath(new URL('./fixtures/mock-supabase.js', import.meta.url));
// Capas de mentira: nenhum teste depende da internet (nem da IGDB, nem do TheGamesDB).
const COVER_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="264" height="374"><rect width="264" height="374" fill="#345"/></svg>';
const COVER_HOSTS = ['https://images.igdb.com/**', 'https://cdn.thegamesdb.net/**', 'https://cdn2.steamgriddb.com/**'];

export const test = base.extend<{ allowedErrors: RegExp[] }>({
  // Erros do console que o teste espera (expressões regulares).
  allowedErrors: [[], { option: true }],
  page: async ({ page, allowedErrors }, provide) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(String(error)));
    page.on('console', (message) => {
      if (message.type() === 'error' && !allowedErrors.some((pattern) => pattern.test(message.text())))
        errors.push(message.text());
    });
    for (const host of COVER_HOSTS)
      await page.route(host, (route) => route.fulfill({ contentType: 'image/svg+xml', body: COVER_SVG }));
    page.on('dialog', (dialog) => {
      errors.push(`janela inesperada: ${dialog.message()}`);
      void dialog.dismiss();
    });
    await provide(page); // "provide": o nome "use" confundiria a regra de hooks do React no lint
    expect(errors, 'erros no console da página').toEqual([]);
  },
});
export { expect };

export interface OpenOptions {
  games?: unknown[]; // substitui a coleção inicial do banco simulado
  offline?: boolean; // o banco não responde
  user?: 'anonymous' | 'none'; // sessão anônima, ou primeira visita (sem sessão); sem isto, a conta "Pessoa Teste"
}

// Abre o app numa tela, com o Supabase simulado, e espera a coleção carregar.
export async function openApp(page: Page, view = 'inicio', { games, offline, user }: OpenOptions = {}) {
  await page.addInitScript(
    ({ games, offline, user }) => {
      const w = window as unknown as Record<string, unknown>;
      if (games) w.MOCK_GAMES = games;
      if (offline) w.MOCK_OFFLINE = true;
      if (user) w.MOCK_USER = user;
    },
    { games, offline, user },
  );
  // Depois das opções: o simulado lê MOCK_GAMES assim que carrega (os scripts rodam na ordem de registro).
  await page.addInitScript({ path: MOCK });
  await page.goto(`/#${view}`);
  if (!offline) await expect(page.getByTestId('estado-salvamento')).toContainText('Coleção online e atualizada');
}

// A navegação principal visível (a barra de ícones no computador, as abas no celular).
export const mainNav = (page: Page) => page.getByRole('navigation', { name: 'Principal' });

// Jogo no formato gravado no banco.
export const game = (id: string, title: string, platform: string, extra: Record<string, unknown> = {}) => ({
  id,
  title,
  platform,
  genre: '',
  status: 'Quero jogar',
  rating: '',
  price: 0,
  date: '',
  notes: '',
  wishlist: false,
  addedAt: 1,
  updatedAt: 1,
  cover: 0,
  igdbId: null,
  coverImage: null,
  ...extra,
});

type Stored = ReturnType<typeof game> & { finishedAt?: string };

// O que está gravado no banco simulado.
export const remoteGames = (page: Page) =>
  page.evaluate(() => (window as unknown as { MOCK_REMOTE_GAMES: () => Stored[] }).MOCK_REMOTE_GAMES());
export const remoteGame = async (page: Page, id: string) => (await remoteGames(page)).find((g) => g.id === id);

// Títulos dos cartões na ordem da tela.
// Espera a lista da Coleção acompanhar a busca (ela se atualiza logo depois da letra digitada: data-stale).
export async function cardTitles(page: Page) {
  await expect(page.locator('[data-stale]')).toHaveCount(0);
  return page.getByTestId('cartao-jogo').getByRole('heading').allTextContents();
}

// Respostas da função igdb para os testes (window.MOCK_INVOKE no Supabase simulado).
export const mockSearch = (page: Page, games: unknown[]) =>
  page.evaluate((list) => {
    (window as unknown as { MOCK_INVOKE: unknown }).MOCK_INVOKE = async (body: { action: string }) => ({
      error: null,
      data: body.action === 'search' ? { games: list } : { platforms: [], genres: [], themes: [] },
    });
  }, games);

// Simula a volta para a aba (o app busca alterações de outros dispositivos).
export const backToTab = (page: Page) =>
  page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });

// A janela aberta (formulário ou "Comprei!").
export const dialog = (page: Page) => page.getByRole('dialog');

// Abre o cadastro e pula a pesquisa na IGDB.
export async function openManualForm(page: Page) {
  await page.getByRole('button', { name: 'Adicionar jogo' }).click();
  await dialog(page).getByRole('button', { name: 'Preencher sem pesquisar' }).click();
}

// Abre a edição de um jogo pelo cartão.
export const openCard = (page: Page, title: string) =>
  page.getByRole('button', { name: new RegExp(`^Editar (jogo|desejo): ${title}$`) }).click();

// Abre a janela "Sua conta" pelo avatar (na barra de ícones no computador; na tela inicial no celular).
// getByRole ignora o que está escondido (display: none), então acha só o avatar visível.
export const openAccount = (page: Page) => page.getByRole('button', { name: /^Sua conta/ }).click();

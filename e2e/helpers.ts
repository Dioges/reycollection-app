// Base dos testes de ponta a ponta: a página abre com o Supabase simulado (fixtures/mock-supabase.js), sem rede
// externa, e o teste falha se aparecer erro no console, erro de JavaScript ou um confirm/alert inesperado.
import { fileURLToPath } from 'node:url';
import { expect, test as base, type Page } from '@playwright/test';

const MOCK = fileURLToPath(new URL('./fixtures/mock-supabase.js', import.meta.url));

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
}

// Abre o app numa tela, com o Supabase simulado, e espera a coleção carregar.
export async function openApp(page: Page, view = 'inicio', { games, offline }: OpenOptions = {}) {
  await page.addInitScript(
    ({ games, offline }) => {
      const w = window as unknown as Record<string, unknown>;
      if (games) w.MOCK_GAMES = games;
      if (offline) w.MOCK_OFFLINE = true;
    },
    { games, offline },
  );
  // Depois das opções: o simulado lê MOCK_GAMES assim que carrega (os scripts rodam na ordem de registro).
  await page.addInitScript({ path: MOCK });
  await page.goto(`/#${view}`);
  if (!offline) await expect(page.getByTestId('estado-salvamento')).toHaveText(/sincronizada/);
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
export const cardTitles = (page: Page) => page.getByTestId('cartao-jogo').getByRole('heading').allTextContents();

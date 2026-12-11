// Modo offline: sem conexão a coleção é só para consulta. Aqui a conexão cai e volta com a página aberta (o banco
// simulado deixa de responder: window.MOCK_OFFLINE), sem service worker.
import { cardTitles, dialog, expect, game, openApp, openCard, test, backToTab } from './helpers.ts';
import type { Page } from '@playwright/test';

const status = (page: Page) => page.getByTestId('estado-salvamento');
const GAMES = [
  game('a', 'Elden Ring', 'PlayStation 5', { status: 'Jogando', coverImage: 'capa1' }),
  game('b', 'Hades', 'PC', { status: 'Finalizado', rating: 9 }),
  game('c', 'Okami', 'PlayStation 2', { wishlist: true }),
];

// A internet cai: o banco para de responder e o navegador avisa. Só vira offline depois de confirmar (duas falhas).
async function dropConnection(page: Page) {
  await page.evaluate(() => {
    (window as unknown as { MOCK_OFFLINE: boolean }).MOCK_OFFLINE = true;
    window.dispatchEvent(new Event('offline'));
  });
  await expect(status(page)).toContainText('Coleção offline · Somente consulta', { timeout: 15_000 });
}
async function restoreConnection(page: Page) {
  await page.evaluate(() => {
    (window as unknown as { MOCK_OFFLINE: boolean }).MOCK_OFFLINE = false;
    window.dispatchEvent(new Event('online'));
  });
  await expect(status(page)).toContainText('Coleção online e atualizada', { timeout: 15_000 });
}

test('online: círculo verde, texto e botões de alteração', async ({ page }) => {
  await openApp(page, 'colecao', { games: GAMES });
  await expect(status(page)).toHaveText('Coleção online e atualizada');
  await expect(status(page).locator('span[aria-hidden]')).toHaveClass(/bg-progress/);
  await expect(page.getByRole('button', { name: 'Adicionar jogo' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Selecionar jogos' })).toBeVisible();
});

test('a conexão cai: some tudo que altera, a consulta continua e os detalhes abrem sem formulário', async ({
  page,
}) => {
  await openApp(page, 'colecao', { games: GAMES });
  await page.evaluate(() => ((window as unknown as { keep: number }).keep = 1)); // a página não pode recarregar
  const titles = await cardTitles(page);
  await dropConnection(page);

  await expect(status(page).locator('span[aria-hidden]')).toHaveClass(/bg-accent-ink/);
  await expect(page.getByRole('button', { name: 'Adicionar jogo' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Selecionar jogos' })).toHaveCount(0);
  expect(await cardTitles(page)).toEqual(titles);

  // O filtro continua funcionando e o detalhe do jogo abre só para leitura.
  await page.getByRole('searchbox', { name: 'Buscar na coleção' }).fill('hades');
  expect(await cardTitles(page)).toEqual(['Hades']);
  await page.getByRole('button', { name: 'Ver detalhes: Hades' }).click();
  await expect(dialog(page).getByRole('heading', { name: 'Hades' })).toBeVisible();
  await expect(dialog(page).getByText('SOMENTE CONSULTA')).toBeVisible();
  await expect(dialog(page).getByRole('textbox')).toHaveCount(0);
  await expect(dialog(page).getByRole('button', { name: /Salvar|Excluir/ })).toHaveCount(0);
  await dialog(page).getByRole('button', { name: 'Fechar' }).click();

  await page.goto('/#wishlist');
  await expect(page.getByRole('button', { name: 'Adicionar desejo' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Comprei!/ })).toHaveCount(0);
  await page.goto('/#inicio');
  await expect(page.getByRole('button', { name: 'Marcar como finalizado' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Ver detalhes' }).first()).toBeVisible();

  // A conexão volta: tudo reaparece, sem recarregar a página.
  await restoreConnection(page);
  await expect(page.getByRole('button', { name: 'Marcar como finalizado' })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { keep?: number }).keep)).toBe(1);
});

test('a conexão volta e traz o que mudou em outro dispositivo', async ({ page }) => {
  await openApp(page, 'colecao', { games: GAMES });
  await dropConnection(page);
  await page.evaluate(() =>
    (window as unknown as { MOCK_REMOTE_EDIT: (fn: (g: unknown[]) => unknown[]) => void }).MOCK_REMOTE_EDIT((list) =>
      list.filter((g) => (g as { id: string }).id !== 'b'),
    ),
  );
  await restoreConnection(page);
  await expect.poll(() => cardTitles(page)).toEqual(['Elden Ring']);
});

test('a conexão cai durante a edição: o que foi digitado fica, não salva e retoma ao voltar', async ({ page }) => {
  await openApp(page, 'colecao', { games: GAMES });
  await openCard(page, 'Hades');
  await dialog(page).getByLabel('Notas').fill('anotação importante');
  await dropConnection(page);

  await expect(dialog(page).getByRole('alert')).toContainText('Sem conexão');
  await expect(dialog(page).getByLabel('Notas')).toHaveValue('anotação importante');
  await expect(dialog(page).getByRole('button', { name: 'Salvar alterações' })).toBeDisabled();

  await restoreConnection(page);
  await expect(dialog(page).getByRole('alert')).toHaveCount(0);
  await dialog(page).getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(dialog(page)).toHaveCount(0);
});

test('a conexão cai durante o cadastro: "Fechar sem salvar" volta à consulta', async ({ page }) => {
  await openApp(page, 'colecao', { games: GAMES });
  await page.getByRole('button', { name: 'Adicionar jogo' }).click();
  await dropConnection(page);
  await dialog(page).getByRole('button', { name: 'Fechar sem salvar' }).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.getByTestId('contagem')).toBeVisible();
});

test('voltar à aba sem conexão testa de novo a conexão', async ({ page }) => {
  await openApp(page, 'inicio', { games: GAMES });
  await dropConnection(page);
  await page.evaluate(() => ((window as unknown as { MOCK_OFFLINE: boolean }).MOCK_OFFLINE = false));
  await backToTab(page);
  await expect(status(page)).toContainText('Coleção online e atualizada', { timeout: 15_000 });
});

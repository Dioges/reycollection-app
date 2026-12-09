// Tela inicial: resumo, adicionados recentemente, plataformas e desejos no radar.
import { expect, game, openApp, test } from './helpers.ts';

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

test('coleção vazia mostra os convites para começar', async ({ page }) => {
  await openApp(page, 'inicio', { games: [] });
  await expect(page.getByText('Sua coleção começa aqui')).toBeVisible();
  await expect(page.getByText('Sua coleção ainda não tem jogos.')).toBeVisible();
  await expect(page.getByText('Ainda não há jogos na sua lista')).toBeVisible();
});

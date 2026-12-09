// Tela "Seus números": gastos, finalizados, fila, nota média e mídia.
import { expect, game, openApp, test } from './helpers.ts';

const GAMES = [
  game('a', 'Bloodborne', 'PlayStation 4', { price: 100, date: '2025-02-01', status: 'Finalizado', rating: 9 }),
  game('b', 'Hades', 'Nintendo Switch', { price: 50, date: '2026-03-01', digital: true, rating: 8 }),
  game('c', 'Halo', 'Xbox', { price: 30, date: '2026-04-01' }),
  game('d', 'Celeste', 'PC', { status: 'Pausado' }),
  game('e', 'Desejo', 'PC', { price: 500, wishlist: true }),
];

test('mostra gastos, finalizados, fila, notas e mídia', async ({ page }) => {
  await openApp(page, 'numeros', { games: GAMES });
  // Anos em ordem cronológica; o desejo (R$ 500) não entra.
  await expect(page.getByRole('list', { name: 'Gastos por ano' }).getByRole('listitem')).toHaveText([
    /R\$\s?100\s*2025/,
    /R\$\s?80\s*2026/,
  ]);
  await expect(page.getByText(/Total R\$\s?180,00/)).toBeVisible();
  await expect(page.getByRole('list', { name: 'Gastos por plataforma' }).getByRole('listitem').first()).toHaveText(
    /PlayStation 4\s*R\$\s?100,00/,
  );
  // Bloodborne foi finalizado sem data: fica fora do gráfico, com a explicação.
  await expect(page.getByRole('list', { name: 'Finalizados por ano' })).toHaveCount(0);
  await expect(page.getByTestId('finalizados-sem-data')).toContainText('1 jogo finalizado sem data');
  await expect(page.getByTestId('fila')).toContainText('2');
  await expect(page.getByTestId('fila')).toContainText(/Finalize jogos .* Há também 1 jogo pausado\.$/);
  await expect(page.getByTestId('nota-media')).toHaveText(/^8,5de 10\s*2 jogos com nota$/);
  await expect(page.getByTestId('midia')).toHaveText('3 físicos (75%)1 digital (25%)');
});

test('coleção vazia explica o que preencher', async ({ page }) => {
  await openApp(page, 'numeros', { games: [] });
  await expect(page.getByText('Informe o valor pago dos jogos para ver quanto gastou em cada ano.')).toBeVisible();
  await expect(page.getByText('Nenhum jogo finalizado ainda.')).toBeVisible();
  await expect(page.getByTestId('nota-media')).toContainText('—');
});

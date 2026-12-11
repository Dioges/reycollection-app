// O destaque "Jogando agora": um jogo ocupa o bloco inteiro; dois ou mais viram um carrossel com setas e contador.
import { expect, game, openApp, test } from './helpers.ts';

const TRES = [
  game('z', 'Zelda', 'Nintendo Switch', { status: 'Jogando', updatedAt: 3 }),
  game('m', 'Mario Kart World', 'Nintendo Switch 2', { status: 'Jogando', updatedAt: 2 }),
  game('h', 'Hades', 'PC', { status: 'Jogando', updatedAt: 1 }),
];

test('com um jogo só, o destaque fica sem carrossel', async ({ page }) => {
  await openApp(page, 'colecao', { games: [TRES[0]] });
  const hero = page.getByRole('region', { name: 'Jogando agora' });
  await expect(hero).toContainText('Zelda');
  await expect(hero.getByRole('button', { name: 'Próximo jogo' })).toHaveCount(0);
  await expect(hero.getByTestId('jogando-posicao')).toHaveCount(0);
});

test('com três jogos, as setas passam de um em um e param nas pontas', async ({ page }) => {
  await openApp(page, 'colecao', { games: TRES });
  const hero = page.getByRole('region', { name: 'Jogando agora' });
  const position = hero.getByTestId('jogando-posicao');
  const prev = hero.getByRole('button', { name: 'Jogo anterior' });
  const next = hero.getByRole('button', { name: 'Próximo jogo' });
  const slide = (n: number) => hero.getByRole('listitem', { name: new RegExp(`^${n} de 3`) });

  await expect(position).toHaveText('1 de 3');
  await expect(prev).toBeDisabled();
  await expect(slide(1)).toContainText('Zelda'); // o que mexeu por último vem primeiro
  await expect(slide(1)).toBeInViewport({ ratio: 0.9 });

  await next.click();
  await expect(position).toHaveText('2 de 3');
  await expect(slide(2)).toBeInViewport({ ratio: 0.9 });
  await next.click();
  await expect(position).toHaveText('3 de 3');
  await expect(slide(3)).toContainText('Hades');
  await expect(next).toBeDisabled();

  await prev.click();
  await expect(position).toHaveText('2 de 3');
  // A fila continua do lado do carrossel nas telas largas.
  await expect(hero.getByTestId('resumo-lateral')).toBeVisible();
});

test('finalizar o jogo da vez tira ele do carrossel', async ({ page }) => {
  await openApp(page, 'colecao', { games: TRES });
  const hero = page.getByRole('region', { name: 'Jogando agora' });
  await hero.getByRole('button', { name: 'Próximo jogo' }).click();
  await expect(hero.getByTestId('jogando-posicao')).toHaveText('2 de 3');

  const second = hero.getByRole('listitem', { name: /^2 de 3/ });
  await second.getByRole('button', { name: 'Marcar como finalizado' }).click();
  await expect(page.getByTestId('aviso')).toHaveText('Mario Kart World foi para os finalizados.');
  await expect(hero.getByRole('listitem')).toHaveCount(2);
  await expect(hero.getByTestId('jogando-posicao')).toHaveText(/de 2$/);
  await expect(hero).not.toContainText('Mario Kart World');
});

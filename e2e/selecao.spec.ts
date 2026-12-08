// Trocar a plataforma de vários jogos de uma vez (modo de seleção da coleção).
import type { Page } from '@playwright/test';
import { cardTitles, dialog, expect, game, mainNav, openApp, openCard, remoteGame, test } from './helpers.ts';

const GAMES = [
  game('a', 'Bloodborne', 'PS4 Pro'),
  game('b', 'Persona 5', 'PS4 Pro'),
  game('c', 'Halo', 'Xbox'),
  game('d', 'Uncharted 4', 'PlayStation 4'),
];
const bar = (page: Page) => page.getByRole('region', { name: 'Jogos selecionados' });
const count = (page: Page) => page.getByTestId('contagem-selecao');
const pick = (page: Page, title: string) => page.getByRole('button', { name: `Selecionar: ${title}` }).click();
const selectButton = (page: Page) => page.getByRole('button', { name: 'Selecionar jogos' });
const platformOf = async (page: Page, id: string) => (await remoteGame(page, id))?.platform;

test('seleciona jogos e troca a plataforma de todos, com Desfazer', async ({ page }) => {
  await openApp(page, 'colecao', { games: GAMES });
  await expect(bar(page)).toHaveCount(0);
  await selectButton(page).click();
  await expect(selectButton(page)).toHaveAttribute('aria-pressed', 'true');
  const apply = bar(page).getByRole('button', { name: 'Trocar plataforma' });
  await expect(apply).toBeDisabled();

  // No modo de seleção, o clique marca o jogo em vez de abrir a edição.
  await pick(page, 'Bloodborne');
  await pick(page, 'Persona 5');
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Selecionar: Bloodborne' })).toHaveAttribute('aria-pressed', 'true');
  await expect(count(page)).toHaveText('2 jogos selecionados');
  await pick(page, 'Persona 5');
  await expect(count(page)).toHaveText('1 jogo selecionado');
  await pick(page, 'Persona 5');

  // Sem plataforma escolhida, nada muda.
  await apply.click();
  await expect(page.getByTestId('aviso')).toHaveText('Escolha a nova plataforma.');
  const select = bar(page).getByRole('combobox', { name: 'Nova plataforma dos jogos selecionados' });
  await expect(select).toBeFocused();
  // A plataforma fora da lista do formulário aparece no grupo "Da sua coleção".
  await expect(select.locator('optgroup[label="Da sua coleção"] option')).toHaveText(['PS4 Pro']);

  await select.selectOption('PlayStation 4');
  await apply.click();
  await expect(page.getByTestId('aviso')).toContainText('2 jogos passaram para “PlayStation 4”.');
  await expect(bar(page)).toHaveCount(0);
  expect(await platformOf(page, 'a')).toBe('PlayStation 4');
  expect(await platformOf(page, 'b')).toBe('PlayStation 4');
  expect(await platformOf(page, 'c')).toBe('Xbox');
  // "PS4 Pro" sumiu da coleção, então sai do filtro de plataforma.
  await expect(page.getByRole('combobox', { name: 'Plataforma' }).getByRole('option', { name: 'PS4 Pro' })).toHaveCount(
    0,
  );

  await page.getByTestId('aviso').getByRole('button', { name: 'Desfazer' }).click();
  await expect(page.getByTestId('aviso')).toHaveText('Plataformas restauradas.');
  expect(await platformOf(page, 'a')).toBe('PS4 Pro');
  expect(await platformOf(page, 'b')).toBe('PS4 Pro');
  expect(await platformOf(page, 'd')).toBe('PlayStation 4');
});

test('Selecionar todos usa os filtros; sair da tela ou Cancelar limpa a seleção', async ({ page }) => {
  await openApp(page, 'colecao', { games: GAMES });
  await page.getByRole('combobox', { name: 'Plataforma' }).selectOption('PS4 Pro');
  await selectButton(page).click();
  const all = bar(page).getByRole('button', { name: /Selecionar todos|Limpar seleção/ });
  await all.click();
  await expect(count(page)).toHaveText('2 jogos selecionados');
  await expect(all).toHaveText('Limpar seleção');
  await all.click();
  await expect(count(page)).toHaveText('Escolha os jogos');
  await all.click();

  await bar(page).getByRole('button', { name: 'Cancelar seleção' }).click();
  await expect(bar(page)).toHaveCount(0);
  await openCard(page, 'Bloodborne');
  await expect(dialog(page).getByRole('heading', { name: /Editar jogo/ })).toBeVisible();
  await dialog(page).getByRole('button', { name: 'Cancelar' }).click();

  await selectButton(page).click();
  await pick(page, 'Bloodborne');
  await mainNav(page).getByRole('link', { name: 'Início' }).click();
  await mainNav(page).getByRole('link', { name: 'Coleção' }).click();
  await expect(bar(page)).toHaveCount(0);
  expect(await cardTitles(page)).toHaveLength(2);
  await expect(page.locator('[data-selected]')).toHaveCount(0);
});

test('Esc cancela a seleção, mas não enquanto uma janela está aberta', async ({ page }) => {
  await openApp(page, 'colecao', { games: GAMES });
  await selectButton(page).click();
  await pick(page, 'Bloodborne');
  await expect(count(page)).toHaveText('1 jogo selecionado');
  await page.getByRole('button', { name: /^Sua conta/ }).click();
  // A janela é baixada na primeira vez (leva um instante): o Esc é para ela só depois que aparece.
  await expect(dialog(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toHaveCount(0);
  await expect(bar(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(bar(page)).toHaveCount(0);
  await expect(selectButton(page)).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('[data-selected]')).toHaveCount(0);
});

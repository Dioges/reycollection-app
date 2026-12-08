// Lista de desejos: cadastrar, editar e o "Comprei!".
import { cardTitles, dialog, expect, mainNav, openApp, openCard, remoteGame, test } from './helpers.ts';

const WISHLIST = 'Na lista de desejos (ainda não tenho)';

test('jogo possuído não oferece voltar para a lista de desejos', async ({ page }) => {
  await openApp(page, 'colecao');
  await openCard(page, 'Elden Ring');
  await expect(dialog(page).getByLabel(WISHLIST)).toHaveCount(0);
  await dialog(page).getByRole('button', { name: 'Fechar' }).click();
  // Num jogo novo, a opção continua.
  await page.getByRole('button', { name: 'Adicionar jogo' }).click();
  await dialog(page).getByRole('button', { name: 'Preencher sem pesquisar' }).click();
  await expect(dialog(page).getByLabel(WISHLIST)).not.toBeChecked();
});

test('"Adicionar desejo" já marca a lista de desejos', async ({ page }) => {
  await openApp(page, 'wishlist');
  await page.getByRole('button', { name: 'Adicionar desejo' }).click();
  const form = dialog(page);
  await form.getByRole('button', { name: 'Preencher sem pesquisar' }).click();
  await expect(form.getByLabel(WISHLIST)).toBeChecked();
  await form.getByLabel('Título').fill('Metroid Prime 4');
  await form.getByLabel('Plataforma').selectOption('Nintendo Switch 2');
  await form.getByRole('button', { name: 'Adicionar à lista' }).click();
  await expect(page.getByTestId('aviso')).toHaveText('Jogo adicionado à lista de desejos.');
  expect(await cardTitles(page)).toContain('Metroid Prime 4');
});

test('Comprei! registra a compra e move o jogo para a coleção', async ({ page }) => {
  await openApp(page, 'wishlist');
  // Clicar no cartão edita o desejo.
  await openCard(page, 'Hollow Knight: Silksong');
  await expect(dialog(page).getByRole('heading', { name: 'Editar desejo' })).toBeVisible();
  await expect(dialog(page).getByRole('button', { name: 'Excluir da lista' })).toBeVisible();
  await expect(dialog(page).getByLabel(WISHLIST)).toBeChecked();
  await dialog(page).getByRole('button', { name: 'Fechar' }).click();

  // Cancelar não muda nada.
  const buy = page.getByRole('button', { name: 'Comprei! Hollow Knight: Silksong' });
  await buy.click();
  await expect(dialog(page)).toContainText('REGISTRAR COMPRA');
  await expect(dialog(page).getByLabel('Preço pago (R$)')).toBeFocused();
  await dialog(page).getByRole('button', { name: 'Cancelar' }).click();
  expect((await remoteGame(page, 'eeeee'))?.wishlist).toBe(true);

  // Salvar com o preço.
  const before = (await remoteGame(page, 'eeeee'))!.addedAt;
  await buy.click();
  await dialog(page).getByLabel('Preço pago (R$)').fill('149.90');
  await dialog(page).getByRole('button', { name: 'Mover para a coleção' }).click();
  await expect(page.getByTestId('aviso')).toHaveText('“Hollow Knight: Silksong” agora está na sua coleção.');
  const saved = await remoteGame(page, 'eeeee');
  expect(saved).toMatchObject({ wishlist: false, price: 149.9 });
  expect(saved?.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(saved!.addedAt).toBeGreaterThan(before);
  expect(await cardTitles(page)).not.toContain('Hollow Knight: Silksong');
  // Entra como o mais recente da visão geral.
  await mainNav(page).getByRole('link', { name: 'Início' }).click();
  await expect(page.getByTestId('recente').first().getByRole('paragraph')).toHaveText('Hollow Knight: Silksong');
});

test('Comprei! também está nos desejos da tela inicial', async ({ page }) => {
  await openApp(page, 'inicio');
  await page.getByRole('button', { name: 'Comprei! Persona 4 Golden' }).click();
  await dialog(page).getByRole('button', { name: 'Mover para a coleção' }).click();
  await expect(page.getByTestId('aviso')).toHaveText('“Persona 4 Golden” agora está na sua coleção.');
  await expect(page.getByTestId('desejo')).toHaveCount(1);
});

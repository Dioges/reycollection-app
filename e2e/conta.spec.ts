// Janela "Sua conta": conta conectada (sair, com confirmação) e conta anônima (vincular ou entrar).
import { dialog, expect, openAccount, openApp, test } from './helpers.ts';

const authCalls = (page: import('@playwright/test').Page) =>
  page.evaluate(
    () => (window as unknown as { MOCK_AUTH_CALLS: { method: string; provider?: string }[] }).MOCK_AUTH_CALLS,
  );

test('conta conectada mostra nome e e-mail; Sair pede confirmação', async ({ page }) => {
  await openApp(page);
  await openAccount(page);
  const account = dialog(page);
  await expect(account.getByRole('heading', { name: 'Sua conta' })).toBeVisible();
  await expect(account).toContainText('Pessoa Teste');
  await expect(account).toContainText('teste@exemplo.com');
  // Com conta conectada não há como vincular outra: misturaria as coleções.
  await expect(account.getByRole('button', { name: /Continuar com/ })).toHaveCount(0);

  await account.getByRole('button', { name: 'Sair', exact: true }).click();
  await expect(account.getByRole('heading', { name: 'Sair da conta?' })).toBeVisible();
  await account.getByRole('button', { name: 'Cancelar' }).click();
  await expect(account.getByRole('heading', { name: 'Sua conta' })).toBeVisible();

  await account.getByRole('button', { name: 'Sair', exact: true }).click();
  // Sair recarrega a página (na volta, começa uma coleção anônima nova).
  await Promise.all([page.waitForEvent('load'), account.getByRole('button', { name: 'Sair da conta' }).click()]);
});

test('Esc e o × fecham a janela', async ({ page }) => {
  await openApp(page);
  await openAccount(page);
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toHaveCount(0);
  await openAccount(page);
  await dialog(page).getByRole('button', { name: 'Fechar' }).click();
  await expect(dialog(page)).toHaveCount(0);
});

// Depois do clique, o navegador iria para a página de login; os botões ficam travados até lá.
test('conta anônima: vincular o Google mantém a coleção desta sessão', async ({ page }) => {
  await openApp(page, 'inicio', { user: 'anonymous' });
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^(Bom dia|Boa tarde|Boa noite), colecionador\.$/);
  await page.getByRole('button', { name: 'Sua conta: salvar coleção' }).click();
  const account = dialog(page);
  await expect(account.getByRole('heading', { name: 'Acesse sua coleção' })).toBeVisible();
  await expect(account.getByRole('button', { name: 'Sair', exact: true })).toHaveCount(0);

  await account.getByRole('button', { name: 'Continuar com Google' }).click();
  await expect
    .poll(() => authCalls(page))
    .toContainEqual(expect.objectContaining({ method: 'linkIdentity', provider: 'google' }));
  await expect(account.getByRole('status')).toHaveText('Redirecionando para autenticação…');
  await expect(account.getByRole('button', { name: 'Entrar com Apple' })).toBeDisabled();
});

test('conta anônima: entrar em outra conta marca a coleção anônima como transferida', async ({ page }) => {
  await openApp(page, 'inicio', { user: 'anonymous' });
  await openAccount(page);
  await dialog(page).getByRole('button', { name: 'Entrar com Apple' }).click();
  await expect
    .poll(() => authCalls(page))
    .toContainEqual(expect.objectContaining({ method: 'signInWithOAuth', provider: 'apple' }));
  expect(await page.evaluate(() => (window as unknown as { MOCK_TRANSFERRED: unknown }).MOCK_TRANSFERRED)).toBeTruthy();
});

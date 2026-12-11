// Casca do app no computador: navegação pela barra de ícones, hash da URL, tema e fontes locais.
import { expect, mainNav, openApp, test } from './helpers.ts';

test('abre cada tela pela barra de ícones e marca a atual', async ({ page }) => {
  await openApp(page);
  await expect(page.getByRole('heading', { level: 1, name: /, Pessoa$/ })).toBeVisible();
  await expect(page).toHaveTitle('Visão geral · Collection Era');

  for (const [link, title, hash] of [
    ['Coleção', 'Minha coleção', '#colecao'],
    ['Desejos', 'Lista de desejos', '#wishlist'],
    ['Números', 'Seus números', '#numeros'],
    ['Início', /, Pessoa$/, '#inicio'],
  ]) {
    await mainNav(page).getByRole('link', { name: link }).click();
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`${hash}$`));
    await expect(mainNav(page).getByRole('link', { name: link })).toHaveAttribute('aria-current', 'page');
  }
});

test('coleção e lista de desejos separam os jogos', async ({ page }) => {
  await openApp(page, 'colecao');
  await expect(page.getByTestId('contagem')).toHaveText('7 jogos');
  await expect(page.getByTestId('cartao-jogo')).toHaveCount(7);
  await mainNav(page).getByRole('link', { name: 'Desejos' }).click();
  await expect(page.getByTestId('cartao-jogo')).toHaveCount(2);
  await expect(page.getByTestId('contagem')).toHaveText(/^2 jogos no radar/);
});

test('o botão Voltar do navegador volta para a tela anterior', async ({ page }) => {
  await openApp(page, 'colecao');
  await mainNav(page).getByRole('link', { name: 'Números' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Seus números' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1, name: 'Minha coleção' })).toBeVisible();
});

test('um endereço desconhecido abre a tela inicial', async ({ page }) => {
  await openApp(page, 'nao-existe');
  await expect(page.getByRole('heading', { level: 1, name: /, Pessoa$/ })).toBeVisible();
});

test('o tema escuro fica salvo depois de recarregar', async ({ page }) => {
  await openApp(page);
  const html = page.locator('html');
  await expect(html).not.toHaveClass(/dark/);

  await page.getByRole('button', { name: 'Usar tema escuro' }).click();
  await expect(html).toHaveClass(/dark/);
  expect(await page.evaluate(() => localStorage.getItem('rey-theme'))).toBe('dark');

  await page.reload();
  await expect(html).toHaveClass(/dark/);
  await page.getByRole('button', { name: 'Usar tema claro' }).click();
  await expect(html).not.toHaveClass(/dark/);
});

test('sem escolha salva, segue o tema do sistema', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await openApp(page);
  await expect(page.locator('html')).toHaveClass(/dark/);
});

test('fontes servidas pelo próprio app, sem pedidos a outros sites', async ({ page }) => {
  const external: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).hostname !== '127.0.0.1') external.push(request.url());
  });
  await openApp(page);
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/"/g, ''));
  });
  expect(loaded).toEqual(expect.arrayContaining(['DM Sans', 'Manrope']));
  expect(external).toEqual([]);
});

test('sem conexão com o banco, a linha de estado avisa', async ({ page }) => {
  await openApp(page, 'inicio', { offline: true });
  await expect(page.getByTestId('estado-salvamento')).toContainText('Sem conexão e sem cópia local');
});

test('o primeiro Tab leva ao atalho para o conteúdo', async ({ page }) => {
  await openApp(page);
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Pular para o conteúdo' });
  await expect(skip).toBeFocused();
  await skip.press('Enter');
  await expect(page.locator('main')).toBeFocused();
  await expect(page).toHaveURL(/#inicio$/); // continua na mesma tela
});

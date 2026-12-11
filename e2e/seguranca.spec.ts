// Política de segurança do site (Content-Security-Policy do vercel.json): o preview local não manda esse cabeçalho,
// então o teste o acrescenta na página e percorre o app. Qualquer bloqueio aparece como erro no console (e o
// teste falha) e também é contado pelo evento securitypolicyviolation.
import { readFileSync } from 'node:fs';
import { dialog, expect, mainNav, openAccount, openApp, test } from './helpers.ts';

interface VercelConfig {
  headers: { source: string; headers: { key: string; value: string }[] }[];
}
const config = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8')) as VercelConfig;
const CSP = config.headers.flatMap((rule) => rule.headers).find((h) => h.key === 'Content-Security-Policy')!.value;

test('o app funciona com a política de segurança do site, sem nenhum bloqueio', async ({ page }) => {
  await page.route('**/*', async (route) => {
    if (route.request().resourceType() !== 'document') return route.fallback();
    const response = await route.fetch();
    await route.fulfill({ response, headers: { ...response.headers(), 'content-security-policy': CSP } });
  });
  await page.addInitScript(() => {
    const w = window as unknown as { CSP_VIOLATIONS: string[] };
    w.CSP_VIOLATIONS = [];
    addEventListener('securitypolicyviolation', (e) => w.CSP_VIOLATIONS.push(`${e.violatedDirective} ${e.blockedURI}`));
  });

  await openApp(page, 'inicio');
  // O tema (public/theme.js) roda antes do React: com a política, um script dentro da página seria bloqueado.
  await page.getByRole('button', { name: /tema/i }).first().click();
  await page.reload();
  await expect(page.locator('html')).toHaveClass(/dark/);

  for (const name of ['Coleção', 'Desejos', 'Números', 'Início']) {
    await mainNav(page).getByRole('link', { name }).click();
    await expect(page.getByTestId('estado-salvamento')).toContainText('Coleção online e atualizada');
  }
  await page.getByRole('button', { name: 'Adicionar jogo' }).first().click();
  await expect(dialog(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await openAccount(page);
  await expect(dialog(page)).toBeVisible();

  expect(await page.evaluate(() => (window as unknown as { CSP_VIOLATIONS: string[] }).CSP_VIOLATIONS)).toEqual([]);
});

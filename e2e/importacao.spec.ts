// Exportar e importar a coleção pela janela "Sua conta": backup JSON e CSV do GameEye (fixtures/gameeye.csv,
// com dados inventados).
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import { dialog, expect, game, openAccount, openApp, remoteGames, test } from './helpers.ts';

const GAMEEYE_CSV = fileURLToPath(new URL('./fixtures/gameeye.csv', import.meta.url));
const jsonFile = (games: unknown[]) => ({
  name: 'backup.json',
  mimeType: 'application/json',
  buffer: Buffer.from(JSON.stringify({ app: 'Collection Era', version: 1, games })),
});
const summary = async (page: Page) => (await remoteGames(page)).map((g) => `${g.id}:${g.title}`);
const notice = (page: Page) => page.getByTestId('aviso');

// Escolhe o arquivo pelo botão "Importar coleção", como a pessoa faria.
async function chooseFile(page: Page, file: string | ReturnType<typeof jsonFile>) {
  await openAccount(page);
  const chooser = page.waitForEvent('filechooser');
  await dialog(page)
    .getByRole('button', { name: /Importar coleção/ })
    .click();
  await (await chooser).setFiles(file);
}

test('backup JSON: Esc cancela, mesclar fica com a versão mais nova e substituir troca tudo', async ({ page }) => {
  await openApp(page);
  const base = await remoteGames(page);
  const backup = [
    { ...base.find((g) => g.id === 'a'), title: 'Zelda (versão do backup, mais nova)', updatedAt: Date.now() + 60000 },
    { ...base.find((g) => g.id === 'bb'), title: 'Elden Ring (versão antiga)', updatedAt: 1 },
    { id: 'novo-backup', title: 'Jogo só do backup', platform: 'PC', status: 'Quero jogar' },
    { title: '' },
  ];
  await chooseFile(page, jsonFile(backup));
  await expect(dialog(page).getByRole('heading', { name: 'Como importar?' })).toBeVisible();
  await expect(dialog(page)).toContainText('tem 3 jogos (1 item inválido ignorado)');
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toHaveCount(0);
  expect(await remoteGames(page)).toEqual(base);

  await chooseFile(page, jsonFile(backup));
  await dialog(page)
    .getByRole('button', { name: /Mesclar com a coleção/ })
    .click();
  await expect(notice(page)).toContainText('1 jogo novo e 1 atualizado. 1 item inválido ignorado.');
  const merged = await summary(page);
  expect(merged).toHaveLength(base.length + 1);
  expect(merged).toEqual(
    expect.arrayContaining(['a:Zelda (versão do backup, mais nova)', 'bb:Elden Ring', 'novo-backup:Jogo só do backup']),
  );

  await chooseFile(page, jsonFile(backup.slice(2)));
  await dialog(page)
    .getByRole('button', { name: /Substituir a coleção/ })
    .click();
  await expect(notice(page)).toContainText('1 jogo importado. 1 item inválido ignorado.');
  expect(await summary(page)).toEqual(['novo-backup:Jogo só do backup']);
});

test('Desfazer devolve a coleção de antes da importação', async ({ page }) => {
  await openApp(page);
  const base = await summary(page);
  await chooseFile(page, jsonFile([{ id: 'so', title: 'Só este', platform: 'PC', status: 'Quero jogar' }]));
  await dialog(page)
    .getByRole('button', { name: /Substituir a coleção/ })
    .click();
  await expect.poll(() => summary(page)).toEqual(['so:Só este']);
  await notice(page).getByRole('button', { name: 'Desfazer' }).click();
  await expect(notice(page)).toHaveText('Importação desfeita.');
  expect(await summary(page)).toEqual(base);
});

test('arquivo inválido avisa na própria janela', async ({ page }) => {
  await openApp(page);
  await chooseFile(page, { name: 'nada.json', mimeType: 'application/json', buffer: Buffer.from('{"jogos": 1}') });
  await expect(dialog(page).getByRole('status')).toHaveText(
    'Arquivo inválido. Use um backup JSON da Collection Era ou o CSV exportado pelo GameEye.',
  );
});

test('CSV do GameEye: pula o que já foi cadastrado, ignora consoles e não duplica ao importar de novo', async ({
  page,
}) => {
  await openApp(page, 'colecao', {
    games: [game('manual-dread', 'Metroid Dread', 'Nintendo Switch'), game('hades', 'Hades', 'PC')],
  });
  await chooseFile(page, GAMEEYE_CSV);
  await expect(dialog(page)).toContainText('O arquivo do GameEye tem 5 jogos (1 console ou acessório ignorado)');
  await dialog(page)
    .getByRole('button', { name: /Mesclar com a coleção/ })
    .click();
  await expect(notice(page)).toContainText(
    '4 jogos novos e 0 atualizados do GameEye. 1 jogo já cadastrado pulado; 1 console ou acessório ignorado.',
  );
  const games = await remoteGames(page);
  expect(games).toHaveLength(6);
  expect(games.filter((g) => g.title === 'Metroid Dread')).toHaveLength(1);
  const copies = games.filter((g) => g.title === 'Plataforma Teste') as { digital?: boolean }[];
  expect(copies.map((g) => g.digital).sort()).toEqual([false, true]);
  expect(games.find((g) => g.title === 'RPG Azul')).toMatchObject({
    platform: 'Xbox 360',
    status: 'Quero jogar',
    date: '2026-10-30',
    notes: 'Importado do GameEye · Região: Reino Unido · Caixa amassada',
  });
  expect(games.find((g) => g.title === 'Desejo Teste')).toMatchObject({ platform: 'PlayStation 5', wishlist: true });

  await chooseFile(page, GAMEEYE_CSV);
  await dialog(page)
    .getByRole('button', { name: /Mesclar com a coleção/ })
    .click();
  await expect(notice(page)).toContainText('Nada a importar');
  expect(await remoteGames(page)).toHaveLength(6);

  await chooseFile(page, GAMEEYE_CSV);
  await dialog(page)
    .getByRole('button', { name: /Substituir a coleção/ })
    .click();
  await expect(notice(page)).toContainText('5 jogos importados do GameEye. 1 console ou acessório ignorado.');
  expect(await remoteGames(page)).toHaveLength(5);
});

test('coleção vazia importa direto, sem perguntar', async ({ page }) => {
  await openApp(page, 'colecao', { games: [] });
  await chooseFile(page, GAMEEYE_CSV);
  await expect(notice(page)).toContainText('5 jogos importados do GameEye.');
  await expect(page.getByTestId('contagem')).toHaveText('4 jogos'); // 1 dos 5 é desejo
});

test('exportar baixa o backup com toda a coleção', async ({ page }) => {
  await openApp(page);
  await openAccount(page);
  const download = page.waitForEvent('download');
  await dialog(page)
    .getByRole('button', { name: /Exportar coleção/ })
    .click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^collection-era-\d{4}-\d{2}-\d{2}\.json$/);
  const parts: Buffer[] = [];
  for await (const part of await file.createReadStream()) parts.push(part as Buffer);
  const backup = JSON.parse(Buffer.concat(parts).toString('utf8')) as { games: { id: string }[] };
  expect(backup.games.map((g) => g.id).sort()).toEqual((await remoteGames(page)).map((g) => g.id).sort());
  await expect(dialog(page)).toHaveCount(0);
  await expect(notice(page)).toHaveText('Backup exportado com sucesso.');
});

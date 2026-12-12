// Cadastro, edição e exclusão de jogos pelo formulário.
import {
  backToTab,
  cardTitles,
  dialog,
  expect,
  mockSearch,
  openApp,
  openCard,
  openManualForm,
  remoteGame,
  remoteGames,
  test,
} from './helpers.ts';

test.beforeEach(({ page }) => openApp(page, 'colecao'));

test('cadastro manual grava no banco e aparece na coleção', async ({ page }) => {
  await openManualForm(page);
  const form = dialog(page);
  await expect(form.getByLabel('Título')).toBeFocused();
  await form.getByLabel('Título').fill('Astro Bot');
  await form.getByLabel('Plataforma').selectOption('PlayStation 5');
  await form.getByRole('button', { name: 'Adicionar à coleção' }).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.getByTestId('aviso')).toHaveText('Jogo adicionado à coleção.');
  expect(await cardTitles(page)).toContain('Astro Bot');
  const saved = (await remoteGames(page)).find((g) => g.title === 'Astro Bot');
  expect(saved).toMatchObject({ platform: 'PlayStation 5', wishlist: false, digital: false, status: 'Quero jogar' });
});

test('título e plataforma são obrigatórios', async ({ page }) => {
  const count = (await remoteGames(page)).length;
  await openManualForm(page);
  await dialog(page).getByRole('button', { name: 'Adicionar à coleção' }).click();
  await expect(dialog(page)).toBeVisible(); // o navegador barra o envio e aponta o campo vazio
  expect(await remoteGames(page)).toHaveLength(count);
});

test('jogo repetido avisa antes e só grava no segundo clique', async ({ page }) => {
  const count = (await remoteGames(page)).length;
  await openManualForm(page);
  const form = dialog(page);
  await form.getByLabel('Título').fill('pokemon red');
  await form.getByLabel('Plataforma').selectOption('Game Boy');
  await form.getByRole('button', { name: 'Adicionar à coleção' }).click();
  await expect(form.getByRole('alert')).toContainText('Você já tem “Pokémon Red” (Game Boy) na sua coleção.');
  expect(await remoteGames(page)).toHaveLength(count);
  await form.getByRole('button', { name: 'Adicionar mesmo assim' }).click();
  await expect(dialog(page)).toHaveCount(0);
  expect(await remoteGames(page)).toHaveLength(count + 1);
  // Um cadastro novo começa sem o aviso.
  await openManualForm(page);
  await expect(dialog(page).getByRole('alert')).toHaveCount(0);
});

test('cópia digital não repete a física, mas duas digitais repetem', async ({ page }) => {
  const addDigital = async () => {
    await openManualForm(page);
    const form = dialog(page);
    await form.getByLabel('Título').fill('Pokémon Red');
    await form.getByLabel('Plataforma').selectOption('Game Boy');
    await form.getByLabel('Cópia digital (sem mídia física)').check();
    await form.getByRole('button', { name: 'Adicionar à coleção' }).click();
  };
  await addDigital();
  await expect(dialog(page)).toHaveCount(0);
  const digital = page.getByTestId('cartao-jogo').filter({ hasText: /Game Boy.*Digital/ });
  await expect(digital).toHaveCount(1);
  await addDigital();
  await expect(dialog(page).getByRole('alert')).toBeVisible();
  await dialog(page).getByRole('button', { name: 'Cancelar' }).click();
  // A edição abre com a caixa marcada.
  await digital.getByRole('button', { name: /^Editar jogo/ }).click();
  await expect(dialog(page).getByLabel('Cópia digital (sem mídia física)')).toBeChecked();
});

test('clicar no cartão abre a edição; pelo teclado também', async ({ page }) => {
  await openCard(page, 'Elden Ring');
  const form = dialog(page);
  await expect(form.getByRole('heading', { name: 'Editar jogo' })).toBeVisible();
  await expect(form.getByLabel('Título')).toHaveValue('Elden Ring');
  await expect(form.getByLabel('Título')).not.toBeFocused(); // abre sem cursor em nenhum campo
  await expect(form).toBeFocused();
  await expect(form.getByRole('button', { name: 'Excluir jogo' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toHaveCount(0);

  await page.getByRole('button', { name: 'Editar jogo: Super Metroid' }).focus();
  await page.keyboard.press('Enter');
  await expect(dialog(page).getByLabel('Título')).toHaveValue('Super Metroid');
  await dialog(page).getByRole('button', { name: 'Fechar' }).click();

  // Um jogo novo não tem o botão Excluir.
  await openManualForm(page);
  await expect(dialog(page).getByRole('button', { name: 'Excluir jogo' })).toHaveCount(0);
});

test('editar sem trocar título e plataforma salva direto', async ({ page }) => {
  await openCard(page, 'Pokémon Red');
  await dialog(page).getByLabel('Notas').fill('editado');
  await dialog(page).getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.getByTestId('aviso')).toHaveText('Jogo atualizado.');
  await expect(page.getByTestId('estado-salvamento')).toContainText('Coleção online e atualizada');
  expect((await remoteGame(page, 'ffffff'))?.notes).toBe('editado');
});

test('"Finalizado em" aparece com o status Finalizado e some ao trocar', async ({ page }) => {
  await openCard(page, 'Hades');
  const form = dialog(page);
  await expect(form.getByLabel('Finalizado em')).toHaveCount(0);
  await form.getByRole('radio', { name: 'Finalizado' }).check({ force: true });
  await expect(form.getByLabel('Finalizado em')).toHaveValue(/^\d{4}-\d{2}-\d{2}$/); // hoje, para trocar se quiser
  await form.getByLabel('Finalizado em').fill('2026-01-15');
  await form.getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(dialog(page)).toHaveCount(0);
  expect(await remoteGame(page, 'dddd')).toMatchObject({ status: 'Finalizado', finishedAt: '2026-01-15' });

  await openCard(page, 'Hades');
  await dialog(page).getByRole('radio', { name: 'Jogando' }).check({ force: true });
  await dialog(page).getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(dialog(page)).toHaveCount(0);
  expect(await remoteGame(page, 'dddd')).toMatchObject({ status: 'Jogando', finishedAt: '' });
});

test('excluir pela edição e desfazer devolve o jogo à mesma posição', async ({ page }) => {
  const before = (await remoteGames(page)).map((g) => g.id);
  await openCard(page, 'Elden Ring');
  await dialog(page).getByRole('button', { name: 'Excluir jogo' }).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.getByTestId('aviso')).toContainText('“Elden Ring” excluído.');
  expect(await cardTitles(page)).not.toContain('Elden Ring');
  expect((await remoteGames(page)).map((g) => g.id)).not.toContain('bb');
  await page.getByTestId('aviso').getByRole('button', { name: 'Desfazer' }).click();
  await expect(page.getByTestId('aviso')).toHaveText('Jogo restaurado.');
  expect((await remoteGames(page)).map((g) => g.id)).toEqual(before);
  expect(await cardTitles(page)).toContain('Elden Ring');
});

test('jogo escolhido na pesquisa da IGDB entra com a capa e o vínculo', async ({ page }) => {
  await mockSearch(page, [
    { id: 77, name: 'Astral Chain', platforms: ['Nintendo Switch'], coverImage: 'co1abc', genres: ['Action'] },
  ]);
  await page.getByRole('button', { name: 'Adicionar jogo' }).click();
  const form = dialog(page);
  await expect(form.getByRole('searchbox', { name: 'Nome do jogo' })).toBeFocused();
  await form.getByRole('searchbox', { name: 'Nome do jogo' }).fill('astral');
  await form.getByRole('button', { name: 'Pesquisar', exact: true }).click();
  await expect(form.getByRole('status')).toHaveText('1 resultado.');
  await form.getByRole('button', { name: 'Usar Astral Chain' }).click();
  await expect(form.getByRole('img', { name: 'Capa escolhida' })).toHaveAttribute('src', /co1abc\.jpg$/);
  await expect(form.getByTestId('capa-status')).toHaveText('Capa: IGDB.');
  await expect(form.getByLabel('Plataforma')).toHaveValue('Nintendo Switch');
  await form.getByRole('button', { name: 'Adicionar à coleção' }).click();
  await expect(dialog(page)).toHaveCount(0);
  const saved = (await remoteGames(page)).find((g) => g.title === 'Astral Chain');
  expect(saved).toMatchObject({ platform: 'Nintendo Switch', igdbId: 77, coverImage: 'co1abc', genre: 'Action' });
});

test('jogo do TheGamesDB (IGDB fora do ar) entra com a capa dele e sem vínculo com a IGDB', async ({ page }) => {
  const COVER = 'https://cdn.thegamesdb.net/images/thumb/boxart/front/53-1.jpg';
  await mockSearch(page, [
    {
      id: 53,
      name: 'Sonic the Hedgehog',
      platforms: ['Sega Genesis'],
      coverUrl: COVER,
      summary: 'Corre',
      source: 'tgdb',
    },
  ]);
  await page.getByRole('button', { name: 'Adicionar jogo' }).click();
  const form = dialog(page);
  await form.getByRole('searchbox', { name: 'Nome do jogo' }).fill('sonic');
  await form.getByRole('button', { name: 'Pesquisar', exact: true }).click();
  await expect(form.getByRole('list', { name: 'Resultados da pesquisa' }).locator('img')).toHaveAttribute('src', COVER);
  await form.getByRole('button', { name: 'Usar Sonic the Hedgehog' }).click();
  await expect(form.getByTestId('capa-status')).toHaveText('Capa: TheGamesDB.');
  await expect(form.getByLabel('Notas')).toHaveValue('Resumo TheGamesDB: Corre');
  await expect(form.getByLabel('Plataforma')).toHaveValue('Mega Drive/Genesis');
  await form.getByRole('button', { name: 'Adicionar à coleção' }).click();
  await expect(dialog(page)).toHaveCount(0);
  const saved = (await remoteGames(page)).find((g) => g.title === 'Sonic the Hedgehog');
  expect(saved).toMatchObject({
    igdbId: null,
    coverImage: null,
    coverUrl: COVER,
    coverSource: 'tgdb',
    sources: { tgdb: 53 },
  });
  await expect(page.getByTestId('cartao-jogo').filter({ hasText: 'Sonic' }).locator('img')).toHaveAttribute(
    'src',
    COVER,
  );
});

test('pesquisa sem resultado e com erro da função avisam', async ({ page }) => {
  await mockSearch(page, []);
  await page.getByRole('button', { name: 'Adicionar jogo' }).click();
  const form = dialog(page);
  await form.getByRole('searchbox', { name: 'Nome do jogo' }).fill('x');
  await form.getByRole('button', { name: 'Pesquisar', exact: true }).click();
  await expect(form.getByRole('status')).toHaveText('Digite pelo menos 2 caracteres para pesquisar.');
  await form.getByRole('searchbox', { name: 'Nome do jogo' }).fill('nada');
  await form.getByRole('button', { name: 'Pesquisar', exact: true }).click();
  await expect(form.getByRole('status')).toHaveText('Nenhum jogo encontrado. Confira o nome ou tente outro termo.');
});

test('remover a capa volta para a capa gerada', async ({ page }) => {
  await mockSearch(page, [{ id: 77, name: 'Astral Chain', platforms: ['Nintendo Switch'], coverImage: 'co1abc' }]);
  await page.getByRole('button', { name: 'Adicionar jogo' }).click();
  const form = dialog(page);
  await form.getByRole('searchbox', { name: 'Nome do jogo' }).fill('astral');
  await form.getByRole('button', { name: 'Pesquisar', exact: true }).click();
  await form.getByRole('button', { name: 'Usar Astral Chain' }).click();
  await form.getByRole('button', { name: 'Remover capa' }).click();
  await expect(form.getByTestId('capa-status')).toHaveText('Capa removida. Salve para gravar.');
  await expect(form.getByRole('img', { name: 'Capa escolhida' })).toHaveCount(0);
  await form.getByRole('button', { name: 'Adicionar à coleção' }).click();
  await expect(dialog(page)).toHaveCount(0);
  // O vínculo com a IGDB continua (a capa pode ser buscada de novo depois).
  expect((await remoteGames(page)).find((g) => g.title === 'Astral Chain')).toMatchObject({
    igdbId: 77,
    coverImage: null,
  });
});

test('falha ao salvar: avisa no rodapé, mantém a janela aberta e desfaz a alteração', async ({ page }) => {
  await page.evaluate(() => ((window as unknown as { MOCK_SAVE_ERROR: string }).MOCK_SAVE_ERROR = 'erro simulado'));
  await openCard(page, 'Pokémon Red');
  await dialog(page).getByLabel('Notas').fill('não vai salvar');
  await dialog(page).getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(page.getByTestId('estado-salvamento')).toContainText('Falha ao salvar: erro simulado');
  // A janela continua aberta com o que foi digitado, para tentar de novo.
  await expect(dialog(page).getByLabel('Notas')).toHaveValue('não vai salvar');
  expect((await remoteGame(page, 'ffffff'))?.notes).toBe('');
  // Com o banco de volta, o mesmo envio grava.
  await page.evaluate(() => ((window as unknown as { MOCK_SAVE_ERROR: null }).MOCK_SAVE_ERROR = null));
  await dialog(page).getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(dialog(page)).toHaveCount(0);
  expect((await remoteGame(page, 'ffffff'))?.notes).toBe('não vai salvar');
});

test('alterações de outro dispositivo aparecem ao voltar para a aba', async ({ page }) => {
  // O app espera 5 s entre duas buscas no banco; a primeira foi ao abrir.
  await page.waitForTimeout(5200);
  await page.evaluate(() =>
    (
      window as unknown as { MOCK_REMOTE_EDIT: (fn: (g: { id: string; title: string }[]) => unknown[]) => void }
    ).MOCK_REMOTE_EDIT((games) => [
      { ...games[0], id: 'novo', title: 'Jogo do celular', updatedAt: Date.now() },
      ...games.map((g) =>
        g.id === 'bb' ? { ...g, title: 'Elden Ring (editado no celular)', updatedAt: Date.now() } : g,
      ),
    ]),
  );
  await backToTab(page);
  await expect(page.getByTestId('aviso')).toHaveText('A coleção foi atualizada com alterações de outro dispositivo.');
  expect(await cardTitles(page)).toEqual(
    expect.arrayContaining(['Jogo do celular', 'Elden Ring (editado no celular)']),
  );
});

test('Nota aceita só 0 a 10 e Preço pago vira reais', async ({ page }) => {
  await openManualForm(page);
  const form = dialog(page);
  await form.getByLabel('Título').fill('Celeste');
  await form.getByLabel('Plataforma').selectOption('PC');
  await form.getByRole('radio', { name: 'Finalizado' }).check({ force: true }); // só finalizado recebe nota

  const rating = form.getByLabel('Nota (0 a 10)');
  await rating.pressSequentially('12'); // o 2 faria 12: fica só o 1
  await expect(rating).toHaveValue('1');
  await rating.clear();
  await rating.pressSequentially('8,5');
  await expect(rating).toHaveValue('8,5');
  await rating.pressSequentially('7'); // uma casa decimal só
  await expect(rating).toHaveValue('8,5');
  await rating.pressSequentially('x');
  await expect(rating).toHaveValue('8,5');

  const price = form.getByLabel('Preço pago');
  await price.pressSequentially('1990');
  await expect(price).toHaveValue(/^R\$\s19,90$/);
  await price.pressSequentially('0');
  await expect(price).toHaveValue(/^R\$\s199,00$/);
  await price.press('Backspace');
  await expect(price).toHaveValue(/^R\$\s19,90$/);

  await form.getByRole('button', { name: 'Adicionar à coleção' }).click();
  await expect(dialog(page)).toHaveCount(0);
  expect((await remoteGames(page)).find((g) => g.title === 'Celeste')).toMatchObject({ rating: 8.5, price: 19.9 });
});

test('Nota só para jogo finalizado: travada com a dica e liberada ao escolher Finalizado', async ({ page }) => {
  await openManualForm(page);
  const form = dialog(page);
  await form.getByLabel('Título').fill('Celeste');
  await form.getByLabel('Plataforma').selectOption('PC');
  const rating = form.getByLabel('Nota (0 a 10)');
  await expect(rating).toBeDisabled(); // o cadastro começa em "Quero jogar"
  await expect(rating).toHaveAccessibleDescription('Só jogos finalizados recebem nota.');

  await form.getByRole('radio', { name: 'Finalizado' }).check({ force: true });
  await expect(rating).toBeEnabled();
  await expect(form.getByText('Só jogos finalizados recebem nota.')).toHaveCount(0);
  await rating.fill('9');
  await form.getByRole('radio', { name: 'Jogando' }).check({ force: true });
  await expect(rating).toBeDisabled();
  await expect(rating).toHaveValue(''); // jogo novo: não tem nota guardada
  await form.getByRole('radio', { name: 'Finalizado' }).check({ force: true });
  await expect(rating).toHaveValue('9'); // o que foi digitado volta

  await form.getByRole('button', { name: 'Adicionar à coleção' }).click();
  await expect(dialog(page)).toHaveCount(0);
  expect((await remoteGames(page)).find((g) => g.title === 'Celeste')).toMatchObject({
    status: 'Finalizado',
    rating: 9,
  });
});

test('nota antiga de jogo não finalizado fica guardada, travada, e volta a ser editável ao finalizar', async ({
  page,
}) => {
  // Hades está pausado com nota 8,5 (de antes da regra): a nota continua aparecendo no cartão.
  await expect(page.getByTestId('cartao-jogo').filter({ hasText: 'Hades' })).toContainText('Nota 8,5');
  await openCard(page, 'Hades');
  const form = dialog(page);
  const rating = form.getByLabel('Nota (0 a 10)');
  await expect(rating).toBeDisabled();
  await expect(rating).toHaveValue('8,5');

  // Outros campos continuam editáveis, e a nota é guardada.
  await form.getByLabel('Notas').fill('recomeçar');
  await form.getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(dialog(page)).toHaveCount(0);
  expect(await remoteGame(page, 'dddd')).toMatchObject({ status: 'Pausado', rating: 8.5, notes: 'recomeçar' });

  // Finalizar e mudar a nota na mesma edição.
  await openCard(page, 'Hades');
  await dialog(page).getByRole('radio', { name: 'Finalizado' }).check({ force: true });
  await expect(rating).toBeEnabled();
  await expect(rating).toHaveValue('8,5');
  await rating.fill('10');
  await dialog(page).getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(dialog(page)).toHaveCount(0);
  expect(await remoteGame(page, 'dddd')).toMatchObject({ status: 'Finalizado', rating: 10 });

  // Sair de Finalizado tentando mudar a nota: a nota fica a de antes.
  await openCard(page, 'Hades');
  await rating.fill('3');
  await dialog(page).getByRole('radio', { name: 'Pausado' }).check({ force: true });
  await expect(rating).toHaveValue('10');
  await dialog(page).getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(dialog(page)).toHaveCount(0);
  expect(await remoteGame(page, 'dddd')).toMatchObject({ status: 'Pausado', rating: 10 });
});

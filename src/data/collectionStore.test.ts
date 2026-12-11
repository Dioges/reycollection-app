// Testes da store da coleção com um Supabase falso (fakeSupabase.test-util.ts). Cada teste é uma situação
// que o app atual já trata em js/db.js: a store nova precisa se comportar igual.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { normalizeGame } from '@/lib/model';
import type { Game } from '@/lib/types';
import { STORAGE_KEYS } from './config';
import { accountFromUser, CollectionStore, databaseError, isNetworkError, OFFLINE_MESSAGE } from './collectionStore';
import { createFakeSupabase, fakeUser } from './fakeSupabase.test-util';
import { memoryStorage, readOfflineCopy } from './storage';

const game = (id: string, title = id, extra: Record<string, unknown> = {}): Game =>
  normalizeGame({ id, title, platform: 'PlayStation 2', addedAt: 1, updatedAt: 1, ...extra })!;

function setup({
  session = { user: fakeUser('user-1') } as { user: ReturnType<typeof fakeUser> } | null,
  rowGames = null as unknown[] | null,
  local = memoryStorage(),
  sessionStore = memoryStorage(),
} = {}) {
  const fake = createFakeSupabase({ session });
  if (rowGames && session) {
    fake.state.rows.set(session.user.id, {
      user_id: session.user.id,
      games: rowGames,
      updated_at: '2025-12-31T00:00:00.000Z',
      transferred_at: null,
    });
  }
  let clock = Date.UTC(2026, 0, 1);
  const reload = vi.fn();
  const store = new CollectionStore({
    client: fake.client,
    local,
    session: sessionStore,
    reload,
    redirectTo: () => 'https://rey.test/',
    now: () => (clock += 1000),
    reloadDelay: 0,
  });
  const advance = (ms: number) => (clock += ms);
  return { fake, store, reload, local, sessionStore, advance };
}

const ids = (list: unknown) => (list as { id: string }[]).map((g) => g.id);

describe('início', () => {
  it('primeiro acesso: cria uma sessão anônima e começa vazio, sem gravar nada', async () => {
    const { fake, store } = setup({ session: null });
    await store.start();
    expect(fake.state.calls.anonymous).toBe(1);
    expect(store.getSnapshot()).toMatchObject({
      status: 'online',
      games: [],
      sync: 'ok',
    });
    expect(store.getSnapshot().account).toMatchObject({ anonymous: true, name: 'Salvar coleção', initial: 'R' });
    expect(fake.state.rows.size).toBe(0);
  });

  it('start() só conecta uma vez, mesmo chamado de novo (StrictMode)', async () => {
    const { fake, store } = setup({ session: null });
    await Promise.all([store.start(), store.start()]);
    expect(fake.state.calls.anonymous).toBe(1);
    expect(fake.state.authListeners).toHaveLength(1);
  });

  it('conta existente: carrega e normaliza a coleção e salva a cópia offline', async () => {
    const { store, local } = setup({ rowGames: [game('a'), { title: '' }, game('b')] });
    await store.start();
    expect(ids(store.getSnapshot().games)).toEqual(['a', 'b']);
    expect(ids(readOfflineCopy(local)?.games)).toEqual(['a', 'b']);
  });

  it('migra a coleção antiga do localStorage para o banco e apaga a chave antiga', async () => {
    const local = memoryStorage({ [STORAGE_KEYS.legacy]: JSON.stringify([game('old')]) });
    const { store, fake } = setup({ local });
    await store.start();
    expect(ids(fake.state.rows.get('user-1')?.games)).toEqual(['old']);
    expect(local.getItem(STORAGE_KEYS.legacy)).toBeNull();
  });

  it('volta de um login: combina os jogos guardados antes com os da conta e limpa a chave', async () => {
    const sessionStore = memoryStorage({
      [STORAGE_KEYS.pendingAuth]: JSON.stringify([game('local'), game('both', 'Versão nova', { updatedAt: 9 })]),
    });
    const { store, fake } = setup({ sessionStore, rowGames: [game('conta'), game('both', 'Versão velha')] });
    await store.start();
    const saved = fake.state.rows.get('user-1')?.games as Game[];
    expect(ids(saved).sort()).toEqual(['both', 'conta', 'local']);
    expect(saved.find((g) => g.id === 'both')?.title).toBe('Versão nova');
    expect(sessionStore.getItem(STORAGE_KEYS.pendingAuth)).toBeNull();
  });

  it('sessão anônima com login não concluído: desfaz a marca de coleção transferida', async () => {
    const { store, fake } = setup({ rowGames: [] });
    fake.state.rows.get('user-1')!.transferred_at = '2026-01-01T00:00:00.000Z';
    await store.start();
    expect(fake.state.rows.get('user-1')?.transferred_at).toBeNull();
  });

  it('sem internet e com cópia salva: abre a cópia só para leitura', async () => {
    const local = memoryStorage();
    local.setItem(STORAGE_KEYS.offline, JSON.stringify({ userId: 'user-1', games: [game('a')], savedAt: 5 }));
    const { store, fake } = setup({ session: null, local });
    fake.state.offline = true;
    await store.start();
    const snap = store.getSnapshot();
    expect(snap.status).toBe('offline');
    expect(ids(snap.games)).toEqual(['a']);
    expect(snap.offlineSavedAt).toBe(5);
    expect(snap.sync).toBe('pending');

    // Alterar é bloqueado, com aviso, e nada muda.
    expect(await store.commit((games) => [game('b'), ...games], { changed: ['b'] })).toBe(false);
    expect(store.getSnapshot().notice?.text).toBe(OFFLINE_MESSAGE);
    expect(ids(store.getSnapshot().games)).toEqual(['a']);
  });

  it('sem internet e sem cópia: fica indisponível, com a mensagem do erro', async () => {
    const { store, fake } = setup({ session: null });
    fake.state.offline = true;
    await store.start();
    expect(store.getSnapshot()).toMatchObject({ status: 'unavailable', games: [] });
    expect(store.getSnapshot().syncError).toContain('Failed to fetch');
  });
});

describe('gravação', () => {
  it('commit mostra na hora, grava no banco e atualiza a cópia offline', async () => {
    const { store, fake, local } = setup({ rowGames: [game('a')] });
    await store.start();
    const seen: Game[][] = [];
    store.subscribe(() => seen.push(store.getSnapshot().games));
    const saving = store.commit((games) => [game('b'), ...games], { changed: ['b'] });
    expect(ids(store.getSnapshot().games)).toEqual(['b', 'a']); // antes de o banco responder
    expect(await saving).toBe(true);
    expect(ids(fake.state.rows.get('user-1')?.games)).toEqual(['b', 'a']);
    expect(ids(readOfflineCopy(local)?.games)).toEqual(['b', 'a']);
    expect(store.getSnapshot().sync).toBe('ok');
    expect(seen.length).toBeGreaterThan(0);
  });

  it('primeira gravação de uma conta sem linha usa insert', async () => {
    const { store, fake } = setup();
    await store.start();
    expect(await store.commit(() => [game('a')], { changed: ['a'] })).toBe(true);
    expect(ids(fake.state.rows.get('user-1')?.games)).toEqual(['a']);
  });

  it('conflito: outro dispositivo gravou antes; as duas alterações são combinadas', async () => {
    const { store, fake } = setup({ rowGames: [game('a')] });
    await store.start();
    fake.state.beforeWrite = () => fake.writeFromOtherDevice('user-1', [game('a'), game('outro')]);
    expect(await store.commit((games) => [game('meu'), ...games], { changed: ['meu'] })).toBe(true);
    expect(ids(fake.state.rows.get('user-1')?.games).sort()).toEqual(['a', 'meu', 'outro']);
    expect(ids(store.getSnapshot().games).sort()).toEqual(['a', 'meu', 'outro']);
    expect(store.getSnapshot().notice?.text).toMatch(/outro dispositivo/);
  });

  it('exclusão sobrevive a um conflito', async () => {
    const { store, fake } = setup({ rowGames: [game('a'), game('b')] });
    await store.start();
    fake.state.beforeWrite = () => fake.writeFromOtherDevice('user-1', [game('a'), game('b'), game('c')]);
    await store.commit((games) => games.filter((g) => g.id !== 'a'), { deleted: ['a'] });
    expect(ids(fake.state.rows.get('user-1')?.games).sort()).toEqual(['b', 'c']);
  });

  it('restaurar backup (replace) vence o conflito em vez de combinar', async () => {
    const { store, fake } = setup({ rowGames: [game('a')] });
    await store.start();
    fake.state.beforeWrite = () => fake.writeFromOtherDevice('user-1', [game('a'), game('outro')]);
    await store.commit(() => [game('backup')], { replace: true });
    expect(ids(fake.state.rows.get('user-1')?.games)).toEqual(['backup']);
  });

  it('falha ao gravar: desfaz só a operação que falhou e mostra o erro', async () => {
    const { store, fake } = setup({ rowGames: [game('a')] });
    await store.start();
    fake.state.failWrites = { code: '23514', message: 'check constraint' };
    expect(await store.commit((games) => [game('b'), ...games], { changed: ['b'] })).toBe(false);
    expect(ids(store.getSnapshot().games)).toEqual(['a']);
    expect(store.getSnapshot()).toMatchObject({
      sync: 'failed',
      syncError: 'Falha ao salvar: A coleção passou do limite permitido (5.000 jogos).',
    });

    // A próxima gravação não leva a alteração que falhou.
    fake.state.failWrites = null;
    await store.commit((games) => [game('c'), ...games], { changed: ['c'] });
    expect(ids(fake.state.rows.get('user-1')?.games)).toEqual(['c', 'a']);
  });

  it('gravações seguidas entram na fila, na ordem', async () => {
    const { store, fake } = setup({ rowGames: [] });
    await store.start();
    const first = store.commit((games) => [game('1'), ...games], { changed: ['1'] });
    const second = store.commit((games) => [game('2'), ...games], { changed: ['2'] });
    expect(await Promise.all([first, second])).toEqual([true, true]);
    expect(ids(fake.state.rows.get('user-1')?.games)).toEqual(['2', '1']);
  });

  it('o snapshot é sempre um objeto novo a cada mudança (o React depende disso)', async () => {
    const { store } = setup({ rowGames: [game('a')] });
    await store.start();
    const before = store.getSnapshot();
    const gamesBefore = before.games;
    await store.commit((games) => games.map((g) => ({ ...g, title: 'Novo' })), { changed: ['a'] });
    expect(store.getSnapshot()).not.toBe(before);
    expect(gamesBefore[0].title).toBe('a'); // a lista antiga não foi alterada
  });
});

describe('nota só em jogo finalizado', () => {
  it('jogos de outra sessão com nota e outro status entram sem a nota; a nota guardada no banco fica', async () => {
    const sessionStore = memoryStorage({
      [STORAGE_KEYS.pendingAuth]: JSON.stringify([
        game('anon', 'Anônimo', { status: 'Jogando', rating: 7 }),
        game('conta', 'Mudou a nota', { status: 'Pausado', rating: 2, updatedAt: 9 }),
      ]),
    });
    const { store, fake } = setup({
      sessionStore,
      rowGames: [game('conta', 'Da conta', { status: 'Pausado', rating: 8 })],
    });
    await store.start();
    const saved = fake.state.rows.get('user-1')?.games as Game[];
    expect(saved.map((g) => [g.id, g.rating]).sort()).toEqual([
      ['anon', ''],
      ['conta', 8],
    ]);
    expect(store.getSnapshot().games.find((g) => g.id === 'conta')?.rating).toBe(8);
  });

  it('commit fora da regra grava a nota de antes; finalizado grava a nota nova', async () => {
    const { store, fake } = setup({ rowGames: [game('a', 'A', { status: 'Pausado', rating: 8 })] });
    await store.start();
    const saved = () => (fake.state.rows.get('user-1')!.games as Game[])[0];
    await store.commit((list) => list.map((g) => ({ ...g, rating: 3 })), { changed: ['a'] });
    expect(saved().rating).toBe(8);
    await store.commit((list) => list.map((g) => ({ ...g, status: 'Finalizado' as const, rating: 3 })), {
      changed: ['a'],
    });
    expect(saved()).toMatchObject({ status: 'Finalizado', rating: 3 });
  });

  it('databaseError traduz a recusa do banco', () => {
    expect(databaseError({ code: 'RC001' })).toBe('Só jogos finalizados podem receber ou mudar a nota.');
  });
});

describe('outros dispositivos e outras abas', () => {
  it('refreshFromRemote traz alterações de outro dispositivo, no máximo a cada 5 segundos', async () => {
    const { store, fake } = setup({ rowGames: [game('a')] });
    await store.start();
    fake.writeFromOtherDevice('user-1', [game('a'), game('novo')]);
    expect(await store.refreshFromRemote()).toBe(true);
    expect(ids(store.getSnapshot().games)).toEqual(['a', 'novo']);
    expect(store.getSnapshot().notice?.text).toMatch(/atualizada/);

    fake.writeFromOtherDevice('user-1', [game('x')]);
    expect(await store.refreshFromRemote()).toBe(false); // logo depois: ignorado (o relógio do teste anda 1 s)
  });

  it('refreshFromRemote sem novidade não muda nada', async () => {
    const { store } = setup({ rowGames: [game('a')] });
    await store.start();
    const before = store.getSnapshot();
    expect(await store.refreshFromRemote()).toBe(false);
    expect(store.getSnapshot()).toBe(before);
  });

  it('saída ou troca de conta em outra aba: limpa a cópia e recarrega', async () => {
    const { store, fake, reload, local } = setup({ rowGames: [game('a')] });
    await store.start();
    fake.emitAuth('SIGNED_IN', { user: fakeUser('outra-conta') } as never);
    expect(store.getSnapshot().status).toBe('closing');
    expect(store.getSnapshot().notice?.text).toMatch(/trocada em outra aba/);
    expect(readOfflineCopy(local)).toBeNull();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(reload).toHaveBeenCalledOnce();
  });

  it('nome da conta atualizado (depois de vincular o Google): só atualiza o cartão', async () => {
    const { store, fake, reload } = setup({ rowGames: [] });
    await store.start();
    fake.emitAuth('USER_UPDATED', {
      user: fakeUser('user-1', { is_anonymous: false, email: 'rey@exemplo.com', user_metadata: { full_name: 'rey' } }),
    } as never);
    expect(store.getSnapshot().account).toEqual({
      anonymous: false,
      name: 'rey',
      email: 'rey@exemplo.com',
      initial: 'R',
    });
    expect(reload).not.toHaveBeenCalled();
  });
});

describe('conta', () => {
  it('vincular: chama linkIdentity voltando para a própria página', async () => {
    const { store, fake } = setup({ rowGames: [] });
    await store.start();
    await store.authenticate('google', 'link');
    expect(fake.state.calls.linkIdentity).toEqual([
      { provider: 'google', options: { redirectTo: 'https://rey.test/' } },
    ]);
    expect(store.getSnapshot().auth).toEqual({ busy: true, message: 'Redirecionando para autenticação…' });
  });

  it('entrar em outra conta: guarda os jogos para combinar na volta e marca a coleção anônima', async () => {
    const { store, fake, sessionStore } = setup({ rowGames: [game('a')] });
    await store.start();
    await store.authenticate('apple', 'signin');
    expect(ids(JSON.parse(sessionStore.getItem(STORAGE_KEYS.pendingAuth)!))).toEqual(['a']);
    expect(fake.state.rows.get('user-1')?.transferred_at).not.toBeNull();
    expect(fake.state.calls.signInWithOAuth).toHaveLength(1);
  });

  it('login recusado: desfaz a marca e mostra o erro', async () => {
    const { store, fake } = setup({ rowGames: [] });
    await store.start();
    fake.state.oauthError = { message: 'Provider is not enabled' };
    await store.authenticate('apple', 'signin');
    expect(fake.state.rows.get('user-1')?.transferred_at).toBeNull();
    expect(store.getSnapshot().auth).toEqual({ busy: false, message: 'Provider is not enabled' });
  });

  it('sair: encerra só esta sessão, limpa as cópias e recarrega', async () => {
    const sessionStore = memoryStorage();
    const { store, fake, reload, local } = setup({ rowGames: [game('a')], sessionStore });
    await store.start();
    sessionStore.setItem(STORAGE_KEYS.pendingAuth, '[]');
    await store.signOut();
    expect(fake.state.calls.signOut).toEqual([{ scope: 'local' }]);
    expect(readOfflineCopy(local)).toBeNull();
    expect(sessionStore.getItem(STORAGE_KEYS.pendingAuth)).toBeNull();
    expect(reload).toHaveBeenCalledOnce();
  });

  it('sair sem rede: descarta a sessão local mesmo assim', async () => {
    const local = memoryStorage();
    const { store, fake } = setup({ rowGames: [], local });
    await store.start();
    local.setItem(STORAGE_KEYS.auth, '{"token":"x"}');
    fake.state.offline = true;
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await store.signOut();
    expect(local.getItem(STORAGE_KEYS.auth)).toBeNull();
  });
});

describe('textos', () => {
  it('databaseError traduz o limite da coleção e tem uma mensagem padrão', () => {
    expect(databaseError({ code: '23514' })).toBe('A coleção passou do limite permitido (5.000 jogos).');
    expect(databaseError({ message: 'x' })).toBe('x');
    expect(databaseError(null)).toBe('Não foi possível conectar ao banco de dados.');
  });

  it('accountFromUser usa o nome, senão o e-mail', () => {
    expect(accountFromUser(null)).toMatchObject({ anonymous: true, name: 'Salvar coleção' });
    expect(accountFromUser(fakeUser('u', { is_anonymous: false, email: 'ana@x.com' }))).toMatchObject({
      name: 'ana@x.com',
      initial: 'A',
    });
  });
});

describe('conexão durante o uso', () => {
  afterEach(() => vi.useRealTimers());

  async function online() {
    vi.useFakeTimers(); // as novas tentativas automáticas ficam paradas: o teste chama checkConnection
    const ctx = setup({ rowGames: [game('a')] });
    await ctx.store.start();
    return ctx;
  }

  it('a internet cai no meio do uso: só vira offline na segunda falha, sem recarregar', async () => {
    const { store, fake, reload, advance } = await online();
    fake.state.offline = true;
    await store.checkConnection();
    expect(store.getSnapshot().status).toBe('online'); // uma falha só pode ser instabilidade
    advance(5000);
    await store.checkConnection();
    expect(store.getSnapshot()).toMatchObject({ status: 'offline', sync: 'pending' });
    expect(ids(store.getSnapshot().games)).toEqual(['a']); // a coleção continua na tela
    expect(await store.commit((games) => [game('b'), ...games], { changed: ['b'] })).toBe(false);
    expect(store.getSnapshot().notice?.text).toBe(OFFLINE_MESSAGE);
    expect(reload).not.toHaveBeenCalled();
  });

  it('uma falha seguida de sucesso não muda o estado (conexão instável)', async () => {
    const { store, fake } = await online();
    fake.state.offline = true;
    await store.checkConnection();
    fake.state.offline = false;
    await store.checkConnection();
    fake.state.offline = true;
    await store.checkConnection(); // a contagem recomeçou: ainda é a primeira falha
    expect(store.getSnapshot().status).toBe('online');
  });

  it('a conexão volta: relê a coleção, libera as alterações e não recarrega a página', async () => {
    const { store, fake, reload, advance } = await online();
    fake.state.offline = true;
    await store.checkConnection();
    advance(5000);
    await store.checkConnection();
    fake.writeFromOtherDevice('user-1', [game('a'), game('z')]);
    fake.state.offline = false;
    await store.checkConnection();
    expect(store.getSnapshot()).toMatchObject({ status: 'online', sync: 'ok' });
    expect(ids(store.getSnapshot().games)).toEqual(['a', 'z']);
    expect(await store.commit((games) => [game('b'), ...games], { changed: ['b'] })).toBe(true);
    expect(reload).not.toHaveBeenCalled();
  });

  it('abriu sem internet: quando ela volta, conecta sozinho e troca a cópia pela coleção do banco', async () => {
    vi.useFakeTimers();
    const local = memoryStorage();
    local.setItem(STORAGE_KEYS.offline, JSON.stringify({ userId: 'user-1', games: [game('old')], savedAt: 5 }));
    const { store, fake, reload } = setup({ rowGames: [game('new')], local });
    fake.state.offline = true;
    await store.start();
    expect(store.getSnapshot().status).toBe('offline');
    fake.state.offline = false;
    await store.checkConnection();
    expect(store.getSnapshot()).toMatchObject({ status: 'online', sync: 'ok', offlineSavedAt: null });
    expect(ids(store.getSnapshot().games)).toEqual(['new']);
    expect(reload).not.toHaveBeenCalled();
  });

  it('falha de rede ao salvar: desfaz, avisa como pendente e confere a conexão', async () => {
    const { store, fake } = await online();
    fake.state.offline = true;
    expect(await store.commit((games) => [game('b'), ...games], { changed: ['b'] })).toBe(false);
    expect(ids(store.getSnapshot().games)).toEqual(['a']);
    expect(store.getSnapshot().sync).toBe('pending');
  });

  it('recusa do banco (não é rede) não derruba a conexão', async () => {
    const { store, fake } = await online();
    fake.state.failWrites = { code: '23514', message: 'limite' };
    expect(await store.commit((games) => [game('b'), ...games], { changed: ['b'] })).toBe(false);
    await store.checkConnection();
    expect(store.getSnapshot()).toMatchObject({ status: 'online', sync: 'failed' });
  });

  it('isNetworkError separa rede de erro do banco', () => {
    expect(isNetworkError({ message: 'TypeError: Failed to fetch' })).toBe(true);
    expect(isNetworkError({ name: 'AuthRetryableFetchError', message: 'x' })).toBe(true);
    expect(isNetworkError({ code: '23514', message: 'limite' })).toBe(false);
    expect(isNetworkError({ message: 'permission denied' })).toBe(false);
  });
});

// A coleção e a ligação com o Supabase: sessão (anônima ou com conta), leitura, gravação com controle de versão,
// mesclagem em conflitos, fila de gravação com desfazer, cópia offline, entrar e sair da conta.
// É a tradução de js/db.js do app atual, com o mesmo comportamento e o mesmo formato no banco.
//
// A classe não conhece o React nem o DOM. Ela guarda um "retrato" (snapshot) do estado e avisa quem se inscreveu
// (subscribe) quando ele muda. O hook useCollection liga isso ao React com useSyncExternalStore. Separar assim
// permite testar toda a sincronização com um Supabase falso, sem navegador (collectionStore.test.ts).
//
// Regra importante: o snapshot nunca é alterado no lugar. Cada mudança cria um objeto novo (this.set), e a
// lista de jogos também é sempre uma lista nova. O React compara referências (===) para saber se algo mudou.
import type { AuthChangeEvent, Provider, Session, User } from '@supabase/auth-js';
import {
  applyLocalChanges,
  captureGames,
  enforceRatingRule,
  mergeByNewest,
  normalizeGames,
  revertOperation,
} from '@/lib/model';
import type { Game } from '@/lib/types';
import { STORAGE_KEYS } from './config';
import type { CollectionRow, Db } from './database';
import {
  clearOfflineCopy,
  type KeyValueStorage,
  readOfflineCopy,
  readStoredArray,
  removeKey,
  saveOfflineCopy,
  writeStoredArray,
} from './storage';

const MAX_SYNC_ATTEMPTS = 3;
const REFRESH_INTERVAL = 5000;
const RELOAD_DELAY = 1800;
// Conexão instável: só vira "offline" depois de 2 falhas de rede seguidas e no mínimo 3 s depois da última troca;
// enquanto não há conexão, testa de novo com intervalos crescentes (1 s até 30 s).
const FAILS_TO_OFFLINE = 2;
const MIN_DWELL = 3000;
const PROBE_BACKOFF = [1000, 2000, 4000, 8000, 16000, 30000];

export const OFFLINE_MESSAGE = 'Sem conexão: a coleção está só para leitura até a internet voltar.';
const UNAVAILABLE_MESSAGE = 'A coleção não está disponível para alteração agora.';

// syncing: lendo ou gravando no banco · ok: a coleção na tela é a do banco · pending: o banco não respondeu (rede)
// e a coleção pode estar desatualizada · failed: o banco recusou a leitura ou a gravação
export type SyncState = 'ok' | 'syncing' | 'pending' | 'failed';

// O erro é de rede (sem internet, servidor fora do ar) e não uma recusa do banco? Só a rede conta para a conexão.
export function isNetworkError(error: unknown): boolean {
  const { name, code, message } = (error ?? {}) as { name?: string; code?: string; message?: string };
  if (name === 'AuthRetryableFetchError') return true;
  if (code) return false; // o banco respondeu (com um código de erro)
  return /failed to fetch|networkerror|network request failed|load failed|fetch failed|timeout|offline/i.test(
    String(message ?? error),
  );
}

// connecting: ainda conectando · online: banco conectado · offline: sem banco, mostrando a cópia (só leitura)
// · unavailable: sem banco e sem cópia · closing: saindo da conta ou recarregando
export type ConnectionStatus = 'connecting' | 'online' | 'offline' | 'unavailable' | 'closing';

// O que a tela precisa saber da conta (o cartão da conta no menu).
export interface Account {
  anonymous: boolean;
  name: string; // "Salvar coleção" quando anônima
  email: string | null;
  initial: string; // letra do avatar
}

// Aviso passageiro (o "toast" do app). O id muda a cada aviso, mesmo com o mesmo texto repetido.
export interface Notice {
  id: number;
  text: string;
  action?: NoticeAction; // botão no aviso, como o "Desfazer" de uma exclusão
}

export interface NoticeAction {
  label: string;
  run: () => void;
}

export interface CollectionSnapshot {
  status: ConnectionStatus;
  games: Game[];
  account: Account | null;
  sync: SyncState;
  syncError: string; // o motivo, quando sync é "failed" ou o banco está indisponível
  offlineSavedAt: number | null; // quando a cópia offline em uso foi salva
  auth: { busy: boolean; message: string }; // janela da conta: botões travados e mensagem
  notice: Notice | null;
}

export interface CommitOptions {
  changed?: string[];
  deleted?: string[];
  replace?: boolean; // substitui a coleção inteira (restaurar backup): no conflito, a versão local vence
}

export type AuthMode = 'link' | 'signin';

export interface StoreDeps {
  client: Db;
  local: KeyValueStorage; // localStorage
  session: KeyValueStorage; // sessionStorage
  reload: () => void; // location.reload no navegador
  redirectTo: () => string; // para onde o login devolve (a própria página)
  now?: () => number;
  reloadDelay?: number;
}

// Traduz um erro do banco numa frase para a tela.
export function databaseError(error: unknown): string {
  const { code, message } = (error ?? {}) as { code?: string; message?: string };
  if (code === '23514') return 'A coleção passou do limite permitido (5.000 jogos).';
  if (code === 'RC001') return 'Só jogos finalizados podem receber ou mudar a nota.'; // collections_check_ratings
  return message || 'Não foi possível conectar ao banco de dados.';
}

export function accountFromUser(user: User | null): Account {
  const anonymous = !user || user.is_anonymous === true;
  const meta = (user?.user_metadata ?? {}) as { full_name?: string; name?: string };
  const name = meta.full_name || meta.name || user?.email || 'Conta conectada';
  return {
    anonymous,
    name: anonymous ? 'Salvar coleção' : name,
    email: user?.email ?? null,
    initial: anonymous ? 'R' : String(name).trim().charAt(0).toLocaleUpperCase('pt-BR') || 'R',
  };
}

const INITIAL: CollectionSnapshot = {
  status: 'connecting',
  games: [],
  account: null,
  sync: 'syncing',
  syncError: '',
  offlineSavedAt: null,
  auth: { busy: false, message: '' },
  notice: null,
};

export class CollectionStore {
  private snapshot: CollectionSnapshot = INITIAL;
  private listeners = new Set<() => void>();
  private noticeCount = 0;

  private user: User | null = null;
  private ready = false;
  // Fila de gravação: cada gravação espera a anterior terminar (uma Promise encadeada na outra).
  private saveQueue: Promise<unknown> = Promise.resolve();
  // Controle de sincronização: versão do banco lida por último e alterações locais ainda não confirmadas.
  private remoteVersion: string | null = null;
  // A lista como está no banco (lida ou gravada por último): a referência da regra da nota (enforceRatingRule).
  private remoteGames: Game[] = [];
  private replaceAll = false;
  private changedIds = new Set<string>();
  private deletedIds = new Set<string>();
  private lastRefresh = -Infinity;
  private saving = 0; // gravações em andamento
  private netFailures = 0; // falhas de rede seguidas (a conexão só cai com FAILS_TO_OFFLINE)
  private statusChangedAt = -Infinity;
  private probing: Promise<void> | null = null;
  private probeTimer: ReturnType<typeof setTimeout> | null = null;
  private probeAttempt = 0;
  private justConnected = false;
  private unsubscribeAuth: (() => void) | null = null;

  private readonly deps: Required<StoreDeps>;

  constructor(deps: StoreDeps) {
    this.deps = { now: Date.now, reloadDelay: RELOAD_DELAY, ...deps };
  }

  // --- Ligação com quem desenha a tela (useSyncExternalStore). As duas são arrow functions para poderem ser
  // passadas soltas (store.subscribe) sem perder o this.

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = (): CollectionSnapshot => this.snapshot;

  private set(patch: Partial<CollectionSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...patch };
    this.listeners.forEach((listener) => listener());
  }

  // Aviso rápido na tela (o Toast mostra). Público para as telas avisarem o resultado de uma ação.
  notify(text: string, action?: NoticeAction): void {
    this.set({ notice: { id: ++this.noticeCount, text, action } });
  }

  private get games(): Game[] {
    return this.snapshot.games;
  }

  // O cliente do Supabase, para quem precisa dele direto (a pesquisa em igdb.ts).
  get client(): Db {
    return this.deps.client;
  }

  // --- Início

  private started: Promise<void> | null = null;

  // Inicia uma vez só: chamadas repetidas devolvem a mesma Promise. O React, em desenvolvimento (StrictMode),
  // roda cada efeito duas vezes de propósito, e isso não pode conectar duas vezes.
  start(): Promise<void> {
    this.started ??= this.initialize();
    return this.started;
  }

  // Conecta e carrega a coleção. Sem banco (sem internet, por exemplo), abre a última cópia salva, só para
  // leitura. Nunca rejeita: o resultado fica em snapshot.status.
  async initialize(): Promise<void> {
    try {
      await this.connect();
    } catch (error) {
      this.goOfflineAtStart(error);
    }
  }

  // Sem banco no início: abre a última cópia salva (só leitura) ou, sem cópia, fica indisponível. Nos dois casos
  // continua testando a conexão em segundo plano, para voltar sozinho (sem recarregar a página).
  private goOfflineAtStart(error: unknown): void {
    const copy = readOfflineCopy(this.deps.local);
    if (copy) {
      this.set({
        status: 'offline',
        games: normalizeGames(copy.games),
        offlineSavedAt: copy.savedAt,
        sync: 'pending',
        syncError: databaseError(error),
      });
      this.notify('Sem conexão: mostrando a última cópia da coleção, só para leitura.');
    } else {
      this.set({ status: 'unavailable', games: [], sync: 'failed', syncError: databaseError(error) });
    }
    this.statusChangedAt = this.deps.now();
    this.scheduleProbe();
  }

  private async getOrCreateSession(): Promise<Session> {
    const { client } = this.deps;
    const {
      data: { session },
      error,
    } = await client.auth.getSession();
    if (error) throw error;
    if (session) return session;
    const result = await client.auth.signInAnonymously();
    if (result.error || !result.data.session) {
      throw new Error(
        `Não foi possível iniciar a sessão anônima. Ative o acesso anônimo no Supabase. ${result.error?.message ?? ''}`.trim(),
      );
    }
    return result.data.session;
  }

  // Resolve três casos de origem dos dados: volta de um login (jogos guardados antes do redirecionamento),
  // conta existente, ou migração da coleção antiga do localStorage.
  private async connect(): Promise<void> {
    const { local, session: sessionStorage } = this.deps;
    const session = await this.getOrCreateSession();
    this.user = session.user;
    const row = await this.fetchRemote(this.user.id);
    this.remoteVersion = row?.updated_at ?? null;
    const accountGames = normalizeGames(row?.games);
    this.remoteGames = accountGames;
    const pendingGames = readStoredArray(sessionStorage, STORAGE_KEYS.pendingAuth);

    if (pendingGames) {
      const localGames = normalizeGames(pendingGames);
      this.set({ games: mergeByNewest(localGames, accountGames) });
      localGames.forEach((g) => this.changedIds.add(g.id));
      await this.syncNow();
      removeKey(sessionStorage, STORAGE_KEYS.pendingAuth);
    } else if (row) {
      this.set({ games: accountGames });
    } else {
      const legacy = readStoredArray(local, STORAGE_KEYS.legacy);
      const games = normalizeGames(legacy);
      this.set({ games });
      if (games.length) {
        games.forEach((g) => this.changedIds.add(g.id));
        await this.syncNow();
      }
      if (legacy !== null) removeKey(local, STORAGE_KEYS.legacy);
    }

    // A sessão anônima tinha começado a entrar numa conta, mas o login não foi concluído e ela continua em uso:
    // desfaz a marca de coleção transferida, senão a limpeza automática poderia apagá-la.
    if (this.user.is_anonymous && row?.transferred_at) await this.setTransferred(this.user.id, false);

    this.ready = true;
    saveOfflineCopy(local, this.user.id, this.games, this.deps.now());
    this.set({
      status: 'online',
      account: accountFromUser(this.user),
      sync: 'ok',
      syncError: '',
      offlineSavedAt: null,
    });
    this.statusChangedAt = this.deps.now();
    const { data } = this.deps.client.auth.onAuthStateChange((event, s) => this.handleAuthChange(event, s));
    this.unsubscribeAuth = () => data.subscription.unsubscribe();
  }

  // Sessão alterada fora desta aba: saída ou troca de conta em outra aba (o Supabase avisa todas as abas) ou
  // sessão expirada. A coleção na tela deixa de ser a da sessão, então a página recarrega e começa de novo.
  // Mudanças da própria conta (ex.: nome depois de vincular o Google) só atualizam o cartão da conta.
  // Não chama o Supabase aqui dentro: o cliente proíbe chamadas aguardadas neste callback.
  private handleAuthChange(event: AuthChangeEvent, session: Session | null): void {
    if (!this.ready || !this.user) return; // o signOut desta aba já cuidou da saída
    const sessionUser = session?.user;
    if (event === 'SIGNED_OUT' || !sessionUser || sessionUser.id !== this.user.id) {
      this.ready = false;
      clearOfflineCopy(this.deps.local);
      this.set({ status: 'closing', sync: 'syncing' });
      this.notify(
        event === 'SIGNED_OUT'
          ? 'Você saiu da conta em outra aba ou a sessão expirou. Recarregando…'
          : 'A conta foi trocada em outra aba. Recarregando…',
      );
      setTimeout(this.deps.reload, this.deps.reloadDelay);
      return;
    }
    if (event === 'USER_UPDATED' || event === 'SIGNED_IN') {
      this.user = sessionUser;
      this.set({ account: accountFromUser(sessionUser) });
    }
  }

  // Para de ouvir as mudanças de sessão (o componente que criou a store saiu da tela).
  dispose(): void {
    if (this.probeTimer) clearTimeout(this.probeTimer);
    this.probeTimer = null;
    this.unsubscribeAuth?.();
    this.unsubscribeAuth = null;
  }

  // --- Banco

  // select('*') para não quebrar se a coluna transferred_at ainda não existir (schema.sql não reexecutado).
  private async fetchRemote(userId: string): Promise<CollectionRow | null> {
    const { data, error } = await this.deps.client.from('collections').select('*').eq('user_id', userId).maybeSingle();
    if (error) throw error;
    return data;
  }

  // Grava só se o banco ainda estiver na versão lida por último ("trava otimista"): o update filtra também por
  // updated_at, então, se outro dispositivo gravou antes, nenhuma linha muda. Devolve false nesse conflito.
  private async writeRemote(userId: string, games: Game[]): Promise<boolean> {
    const updated_at = new Date(this.deps.now()).toISOString();
    const table = this.deps.client.from('collections');
    const query =
      this.remoteVersion === null
        ? table.insert({ user_id: userId, games, updated_at })
        : table.update({ games, updated_at }).eq('user_id', userId).eq('updated_at', this.remoteVersion);
    const { data, error } = await query.select('updated_at');
    if (error) {
      if (error.code === '23505') return false; // outra aba ou dispositivo criou a linha antes
      throw error;
    }
    if (!data?.length) return false;
    this.remoteVersion = data[0].updated_at;
    return true;
  }

  private async setTransferred(userId: string, transferred: boolean): Promise<void> {
    const { error } = await this.deps.client
      .from('collections')
      .update({ transferred_at: transferred ? new Date(this.deps.now()).toISOString() : null })
      .eq('user_id', userId);
    if (error) console.error('transferred_at', error); // não impede o login: no pior caso a sessão anônima fica
  }

  private async currentUserId(): Promise<string | undefined> {
    const { data } = await this.deps.client.auth.getSession();
    return data.session?.user.id;
  }

  private async syncNow(): Promise<void> {
    const userId = await this.currentUserId();
    if (!userId) throw new Error('Sua sessão expirou. Recarregue a aplicação para reconectar.');
    for (let attempt = 0; attempt < MAX_SYNC_ATTEMPTS; attempt++) {
      const changed = new Set(this.changedIds);
      const deleted = new Set(this.deletedIds);
      const forceReplace = this.replaceAll;
      // Nota só em jogo finalizado, como o banco exige: um jogo vindo de outra conta, de um backup ou do app
      // antigo com nota e outro status entra sem ela (ou com a que o banco já tinha).
      const { games, reverted } = enforceRatingRule(this.games, this.remoteGames);
      if (reverted.length) this.set({ games });
      if (await this.writeRemote(userId, games)) {
        this.remoteGames = games;
        changed.forEach((id) => this.changedIds.delete(id));
        deleted.forEach((id) => this.deletedIds.delete(id));
        if (forceReplace) this.replaceAll = false;
        return;
      }
      // Conflito: outro dispositivo gravou antes. Relê o banco e reaplica as alterações locais pendentes.
      const row = await this.fetchRemote(userId);
      this.remoteVersion = row?.updated_at ?? null;
      this.remoteGames = normalizeGames(row?.games);
      if (!forceReplace) {
        this.set({
          games: applyLocalChanges(this.remoteGames, this.games, this.changedIds, this.deletedIds),
        });
        if (this.ready) this.notify('A coleção foi alterada em outro dispositivo; as mudanças foram combinadas.');
      }
    }
    throw new Error('A coleção está sendo alterada em outro dispositivo. Tente novamente.');
  }

  // Enfileira uma gravação. O rollback roda dentro da fila, antes da próxima gravação começar, para que ela
  // não envie ao banco uma alteração que já falhou.
  private save(rollback: () => void): Promise<boolean> {
    if (!this.ready || !this.user) {
      rollback();
      this.set({ sync: 'failed', syncError: 'Banco indisponível; alterações não foram sincronizadas' });
      return Promise.resolve(false);
    }
    const userId = this.user.id;
    this.saving++;
    this.set({ sync: 'syncing' });
    const pending = this.saveQueue.then(() =>
      this.syncNow().catch((error: unknown) => {
        rollback();
        throw error;
      }),
    );
    this.saveQueue = pending.catch(() => {});
    return pending.then(
      () => {
        this.saving--;
        saveOfflineCopy(this.deps.local, userId, this.games, this.deps.now());
        this.netFailures = 0;
        this.set({ sync: this.saving ? 'syncing' : 'ok', syncError: '' });
        return true;
      },
      (error: unknown) => {
        this.saving--;
        const network = isNetworkError(error);
        this.set({ sync: network ? 'pending' : 'failed', syncError: `Falha ao salvar: ${databaseError(error)}` });
        if (network) {
          // A gravação não chegou ao banco: conta como uma falha de rede e confere a conexão.
          this.netFailures++;
          void this.checkConnection();
        }
        return false;
      },
    );
  }

  // --- O que a tela chama

  // Aplica uma alteração, mostra na tela na hora e grava em seguida. mutate recebe a lista atual e devolve a
  // nova (sem alterar a recebida). Se a gravação falhar, desfaz só os jogos desta operação, preservando
  // alterações feitas depois dela. Devolve se gravou.
  async commit(mutate: (games: Game[]) => Game[], { changed = [], deleted = [], replace = false }: CommitOptions = {}) {
    // Só com o banco conectado: offline a coleção é só leitura (nada é guardado para gravar depois).
    if (this.snapshot.status !== 'online') {
      this.notify(this.snapshot.status === 'offline' ? OFFLINE_MESSAGE : UNAVAILABLE_MESSAGE);
      return false;
    }
    const ids = [...new Set([...changed, ...deleted])];
    const previous = this.games;
    const before = captureGames(previous, ids);
    const next = mutate(previous);
    const after = captureGames(next, ids);
    changed.forEach((id) => this.changedIds.add(id));
    deleted.forEach((id) => this.deletedIds.add(id));
    if (replace) this.replaceAll = true;
    this.set({ games: next });

    const rollback = () => {
      if (replace) {
        this.replaceAll = false;
        this.set({ games: previous });
        return;
      }
      const result = revertOperation(this.games, before, after);
      result.reverted.forEach((id) => {
        this.changedIds.delete(id);
        this.deletedIds.delete(id);
      });
      this.set({ games: result.games });
    };

    return this.save(rollback);
  }

  // Relê a coleção do banco (ao voltar para a aba) e mostra alterações feitas em outro dispositivo. Roda na fila
  // de gravação, para não competir com uma gravação em andamento; alterações locais ainda não confirmadas são
  // reaplicadas sobre a versão nova. No máximo uma vez a cada 5 segundos. Devolve se algo mudou.
  refreshFromRemote(force = false): Promise<boolean> {
    const now = this.deps.now();
    if (!this.ready || !this.user || (!force && now - this.lastRefresh < REFRESH_INTERVAL))
      return Promise.resolve(false);
    this.lastRefresh = now;
    const userId = this.user.id;
    const pending = this.saveQueue
      .then(async () => {
        if ((await this.currentUserId()) !== userId) return false;
        const row = await this.fetchRemote(userId);
        this.netFailures = 0;
        if ((this.snapshot.sync === 'failed' || this.snapshot.sync === 'pending') && !this.saving)
          this.set({ sync: 'ok', syncError: '' });
        if (!row || row.updated_at === this.remoteVersion) {
          if (force) saveOfflineCopy(this.deps.local, userId, this.games, this.deps.now());
          return false;
        }
        this.remoteVersion = row.updated_at;
        this.remoteGames = normalizeGames(row.games);
        const games = applyLocalChanges(this.remoteGames, this.games, this.changedIds, this.deletedIds);
        saveOfflineCopy(this.deps.local, userId, games, this.deps.now());
        this.set({ games });
        this.notify('A coleção foi atualizada com alterações de outro dispositivo.');
        return true;
      })
      .catch((error: unknown) => {
        console.error('refreshFromRemote', error); // sem rede, por exemplo: tenta de novo na próxima volta à aba
        if (isNetworkError(error)) {
          this.set({ sync: 'pending', syncError: databaseError(error) });
          void this.checkConnection();
        }
        return false;
      });
    this.saveQueue = pending;
    return pending;
  }

  // --- Conexão: quem avisa (eventos do navegador, falhas de leitura e gravação) chama checkConnection. A conexão
  // da rede não prova que o banco responde, então o teste lê a coleção de verdade.

  // A pessoa voltou para a aba: relê a coleção; sem conexão, em vez disso testa se ela voltou.
  resume(): Promise<unknown> {
    return this.snapshot.status === 'offline' || this.snapshot.status === 'unavailable'
      ? this.checkConnection()
      : this.refreshFromRemote();
  }

  // Testa o banco e ajusta o estado: cai para "offline" depois de falhas seguidas e volta a "online" no primeiro
  // sucesso, sem recarregar a página. Chamadas ao mesmo tempo compartilham o mesmo teste.
  checkConnection(): Promise<void> {
    this.probing ??= this.runProbe().finally(() => (this.probing = null));
    return this.probing;
  }

  private async runProbe(): Promise<void> {
    if (this.probeTimer) clearTimeout(this.probeTimer);
    this.probeTimer = null;
    const { status } = this.snapshot;
    if (status === 'closing') return;
    if (status === 'connecting') return; // o início ainda está tentando
    let reachable: boolean;
    try {
      reachable = await this.reach();
    } catch {
      return; // a sessão acabou: o handleAuthChange já recarrega
    }
    if (!reachable) {
      this.netFailures++;
      const settled = this.deps.now() - this.statusChangedAt >= MIN_DWELL;
      if (status === 'online' && this.netFailures >= FAILS_TO_OFFLINE && settled && this.ready) this.goOffline();
      this.scheduleProbe();
      return;
    }
    this.netFailures = 0;
    this.probeAttempt = 0;
    if (this.snapshot.status === 'offline' || this.snapshot.status === 'unavailable') await this.recover();
    else if (this.snapshot.sync === 'pending') await this.refreshFromRemote(true);
  }

  // O banco responde? Sem conexão anterior (abriu offline), tenta conectar de verdade.
  private async reach(): Promise<boolean> {
    if (!this.ready || !this.user) {
      try {
        await this.connect();
        this.justConnected = true;
        return true;
      } catch {
        return false;
      }
    }
    const { data, error } = await this.deps.client.auth.getSession();
    if (error && isNetworkError(error)) return false;
    if (!data.session) {
      this.handleAuthChange('SIGNED_OUT', null); // sessão expirada: mesmo caminho da saída em outra aba
      throw new Error('session');
    }
    try {
      await this.fetchRemote(this.user.id);
      return true;
    } catch (error) {
      if (isNetworkError(error)) return false;
      return true; // o banco respondeu, com um erro dele: há conexão
    }
  }

  private goOffline(): void {
    this.statusChangedAt = this.deps.now();
    this.set({ status: 'offline', sync: 'pending', offlineSavedAt: readOfflineCopy(this.deps.local)?.savedAt ?? null });
    this.notify(OFFLINE_MESSAGE);
  }

  // A conexão voltou: valida a sessão (reach), relê a coleção e libera as alterações. Sem recarregar a página.
  private async recover(): Promise<void> {
    this.statusChangedAt = this.deps.now();
    if (this.justConnected) {
      this.justConnected = false; // connect() acabou de carregar a coleção e deixou o estado "online"
    } else {
      this.set({ status: 'online', sync: 'syncing', syncError: '' });
      await this.refreshFromRemote(true);
      if (this.snapshot.sync === 'syncing' && !this.saving) this.set({ sync: 'ok' });
    }
    this.notify('Conexão restabelecida.');
  }

  private scheduleProbe(): void {
    if (this.probeTimer) return;
    const delay = PROBE_BACKOFF[Math.min(this.probeAttempt++, PROBE_BACKOFF.length - 1)];
    this.probeTimer = setTimeout(() => {
      this.probeTimer = null;
      void this.checkConnection();
    }, delay);
  }

  // mode "link": vincula a conta à sessão anônima atual (mantém a coleção).
  // mode "signin": entra numa conta existente; os jogos locais são guardados e combinados na volta do login.
  // Em caso de sucesso o navegador sai da página (redirecionamento do OAuth).
  async authenticate(provider: Provider, mode: AuthMode): Promise<void> {
    const { client, session: sessionStorage } = this.deps;
    if (!this.ready || !this.user) {
      this.set({
        auth: { busy: false, message: 'O banco ainda não está conectado. Atualize a página e tente novamente.' },
      });
      return;
    }
    const user = this.user;
    this.set({ auth: { busy: true, message: 'Redirecionando para autenticação…' } });
    try {
      const options = { redirectTo: this.deps.redirectTo() };
      if (mode === 'link') {
        const { error } = await client.auth.linkIdentity({ provider, options });
        if (error) throw error;
      } else {
        writeStoredArray(sessionStorage, STORAGE_KEYS.pendingAuth, this.games);
        if (user.is_anonymous) await this.setTransferred(user.id, true);
        const { error } = await client.auth.signInWithOAuth({ provider, options });
        if (error) throw error;
      }
    } catch (error) {
      if (mode !== 'link' && user.is_anonymous) await this.setTransferred(user.id, false);
      this.set({ auth: { busy: false, message: databaseError(error) } });
    }
  }

  // Sai da conta só neste dispositivo e recarrega: na volta, uma sessão anônima nova começa com a coleção vazia.
  // A coleção continua salva na conta.
  async signOut(): Promise<void> {
    const { client, local, session: sessionStorage } = this.deps;
    if (!this.ready) return;
    this.ready = false; // bloqueia novas alterações enquanto sai
    this.set({ status: 'closing', auth: { busy: true, message: 'Saindo…' } });
    await this.saveQueue; // espera a gravação em andamento terminar, para não perder alterações
    // scope "local": encerra só esta sessão; o padrão ("global") desconectaria também os outros dispositivos.
    const { error } = await client.auth.signOut({ scope: 'local' });
    if (error) {
      // Sem rede o servidor não confirma a saída; a sessão local é descartada mesmo assim.
      console.error('signOut', error);
      removeKey(local, STORAGE_KEYS.auth);
    }
    removeKey(sessionStorage, STORAGE_KEYS.pendingAuth);
    clearOfflineCopy(local);
    this.deps.reload();
  }
}

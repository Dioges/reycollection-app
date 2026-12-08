// Supabase falso, em memória, para os testes da store. Imita só o que a store usa: a sessão (auth) e a tabela
// collections com select/insert/update encadeados. Permite simular o que é difícil de reproduzir na mão:
// outro dispositivo gravando, rede caída, gravação recusada, troca de conta em outra aba.
// (Nome .test-util.ts: fica fora do build do app, como os testes.)
import type { AuthChangeEvent, Session, User } from '@supabase/supabase-js';
import type { Db } from './database';

export interface FakeRow {
  user_id: string;
  games: unknown;
  updated_at: string;
  transferred_at: string | null;
}

type DbError = { code?: string; message: string };
type Result = { data: unknown; error: DbError | null };

export function fakeUser(id = 'user-1', extra: Partial<User> = {}): User {
  return {
    id,
    is_anonymous: true,
    user_metadata: {},
    app_metadata: {},
    aud: 'authenticated',
    created_at: '',
    ...extra,
  } as User;
}

export function createFakeSupabase({ session = null as { user: User } | null } = {}) {
  const state = {
    session,
    rows: new Map<string, FakeRow>(),
    offline: false, // toda chamada falha como sem rede
    failWrites: null as DbError | null, // insert/update falham com este erro
    beforeWrite: null as (() => void) | null, // roda uma vez antes da próxima gravação (outro dispositivo)
    oauthError: null as DbError | null, // o login com Google/Apple falha com este erro
    version: 0,
    authListeners: [] as ((event: AuthChangeEvent, session: Session | null) => void)[],
    calls: { anonymous: 0, linkIdentity: [] as unknown[], signInWithOAuth: [] as unknown[], signOut: [] as unknown[] },
  };

  const network = (): DbError | null => (state.offline ? { message: 'Failed to fetch' } : null);
  const nextVersion = () => new Date(Date.UTC(2026, 0, 1, 0, 0, ++state.version)).toISOString();

  class Query {
    private op: 'select' | 'insert' | 'update' = 'select';
    private values: Record<string, unknown> = {};
    private filters: [string, unknown][] = [];
    private projection: string | null = null;

    select(columns = '*') {
      this.projection = columns;
      return this;
    }
    insert(values: Record<string, unknown>) {
      this.op = 'insert';
      this.values = values;
      return this;
    }
    update(values: Record<string, unknown>) {
      this.op = 'update';
      this.values = values;
      return this;
    }
    eq(column: string, value: unknown) {
      this.filters.push([column, value]);
      return this;
    }
    maybeSingle(): Promise<Result> {
      return this.run().then(({ data, error }) => ({ data: (data as FakeRow[] | null)?.[0] ?? null, error }));
    }
    then<A, B>(resolve: (r: Result) => A, reject?: (e: unknown) => B) {
      return this.run().then(resolve, reject);
    }

    private matches(row: FakeRow) {
      return this.filters.every(([column, value]) => row[column as keyof FakeRow] === value);
    }
    private project(rows: FakeRow[]) {
      if (!this.projection || this.projection === '*') return rows.map((r) => structuredClone(r));
      return rows.map((r) => ({ updated_at: r.updated_at }));
    }

    private async run(): Promise<Result> {
      await Promise.resolve(); // como a rede: responde depois, nunca na mesma hora
      const offline = network();
      if (offline) return { data: null, error: offline };
      if (this.op === 'select')
        return { data: this.project([...state.rows.values()].filter((r) => this.matches(r))), error: null };
      if (state.beforeWrite) {
        const run = state.beforeWrite;
        state.beforeWrite = null;
        run();
      }
      if (state.failWrites) return { data: null, error: state.failWrites };
      // O banco põe o próprio horário; usar uma versão sempre nova deixa o controle de conflito previsível.
      if (this.op === 'insert') {
        const userId = String(this.values.user_id);
        if (state.rows.has(userId)) return { data: null, error: { code: '23505', message: 'duplicate key' } };
        const row: FakeRow = {
          user_id: userId,
          games: structuredClone(this.values.games),
          updated_at: nextVersion(),
          transferred_at: null,
        };
        state.rows.set(userId, row);
        return { data: this.project([row]), error: null };
      }
      const changed = [...state.rows.values()].filter((r) => this.matches(r));
      for (const row of changed) {
        if ('games' in this.values) row.games = structuredClone(this.values.games);
        if ('transferred_at' in this.values) row.transferred_at = this.values.transferred_at as string | null;
        if ('updated_at' in this.values) row.updated_at = nextVersion();
      }
      return { data: this.project(changed), error: null };
    }
  }

  const sessionResult = () => ({ data: { session: state.session as Session | null }, error: null });

  const client = {
    from: () => new Query(),
    auth: {
      getSession: async () => {
        const offline = network();
        if (offline && !state.session) return { data: { session: null }, error: offline };
        return sessionResult();
      },
      signInAnonymously: async () => {
        const offline = network();
        if (offline) return { data: { session: null, user: null }, error: offline };
        state.calls.anonymous++;
        state.session = { user: fakeUser(`anon-${state.calls.anonymous}`) };
        return { data: { session: state.session, user: state.session.user }, error: null };
      },
      onAuthStateChange: (listener: (event: AuthChangeEvent, session: Session | null) => void) => {
        state.authListeners.push(listener);
        return {
          data: {
            subscription: { unsubscribe: () => state.authListeners.splice(state.authListeners.indexOf(listener), 1) },
          },
        };
      },
      signOut: async (options: unknown) => {
        state.calls.signOut.push(options);
        state.session = null;
        return { error: network() };
      },
      linkIdentity: async (options: unknown) => {
        state.calls.linkIdentity.push(options);
        return { data: {}, error: null };
      },
      signInWithOAuth: async (options: unknown) => {
        state.calls.signInWithOAuth.push(options);
        return { data: {}, error: state.oauthError };
      },
    },
  };

  // Outro dispositivo gravou: muda a linha e a versão no banco.
  const writeFromOtherDevice = (userId: string, games: unknown) => {
    const row = state.rows.get(userId);
    if (!row) throw new Error('sem linha para alterar');
    row.games = structuredClone(games);
    row.updated_at = nextVersion();
  };

  // Avisa a store de uma mudança de sessão, como o Supabase faz entre abas.
  const emitAuth = (event: AuthChangeEvent, session: Session | null) =>
    state.authListeners.forEach((listener) => listener(event, session));

  return { client: client as unknown as Db, state, writeFromOtherDevice, emitAuth };
}

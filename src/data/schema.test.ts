// Testa a regra da nota no próprio banco: a trigger collections_check_ratings de supabase/schema.sql roda num
// Postgres em memória (PGlite), sobre uma tabela collections mínima. É o que impede burlar a regra mandando a
// gravação direto para o Supabase, sem passar pelo app.
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

const SCHEMA = readFileSync(new URL('../../supabase/schema.sql', import.meta.url), 'utf8');
// Só o trecho da trigger (o resto do schema depende do Supabase: auth.users, papéis, outras tabelas).
const TRIGGER = SCHEMA.slice(
  SCHEMA.indexOf('create or replace function public.collections_check_ratings()'),
  SCHEMA.indexOf('for each row execute function public.collections_check_ratings();') +
    'for each row execute function public.collections_check_ratings();'.length,
);

type Row = Record<string, unknown>;
const game = (id: string, status: string, rating: unknown, extra: Row = {}) => ({
  id,
  title: id,
  status,
  rating,
  ...extra,
});

let db: PGlite;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create table public.collections (
      user_id text primary key,
      games jsonb not null default '[]'::jsonb,
      updated_at timestamptz not null default now(),
      transferred_at timestamptz
    );
  `);
  await db.exec(TRIGGER);
});

beforeEach(async () => {
  await db.exec('delete from public.collections');
});

const insert = (games: Row[]) =>
  db.query('insert into public.collections (user_id, games) values ($1, $2)', ['u', JSON.stringify(games)]);
const update = (games: Row[]) =>
  db.query('update public.collections set games = $1 where user_id = $2', [JSON.stringify(games), 'u']);
// Promessa recusada pela regra (código RC001).
const refused = (promise: Promise<unknown>) => expect(promise).rejects.toMatchObject({ code: 'RC001' });

describe('collections_check_ratings', () => {
  it('cadastro: finalizado com ou sem nota e não finalizado sem nota passam; não finalizado com nota é recusado', async () => {
    await insert([game('a', 'Finalizado', 8), game('b', 'Finalizado', ''), game('c', 'Jogando', '')]);
    await refused(update([game('a', 'Finalizado', 8), game('d', 'Quero jogar', 7)])); // jogo novo com nota
    await db.exec('delete from public.collections');
    await refused(insert([game('x', 'Pausado', 5)]));
  });

  it('finalizado: dá, muda e apaga a nota', async () => {
    await insert([game('a', 'Finalizado', '')]);
    await update([game('a', 'Finalizado', 9)]);
    await update([game('a', 'Finalizado', 9.5)]);
    await update([game('a', 'Finalizado', '')]);
  });

  it('não finalizado: não ganha, não muda e não apaga a nota', async () => {
    // Um jogo pausado com nota guardada: foi avaliado quando estava finalizado.
    await insert([game('a', 'Jogando', ''), game('h', 'Finalizado', 8)]);
    await update([game('a', 'Jogando', ''), game('h', 'Pausado', 8)]);
    await refused(update([game('a', 'Jogando', 6), game('h', 'Pausado', 8)]));
    await refused(update([game('a', 'Jogando', ''), game('h', 'Pausado', 3)]));
    await refused(update([game('a', 'Jogando', ''), game('h', 'Pausado', '')]));
  });

  it('mudança de status: a nota é guardada ao sair de Finalizado e volta a ser editável ao voltar', async () => {
    await insert([game('a', 'Finalizado', 9)]);
    await update([game('a', 'Pausado', 9)]); // sai de Finalizado guardando a nota
    await refused(update([game('a', 'Pausado', 4)])); // travada enquanto não é finalizado
    await update([game('a', 'Finalizado', 4)]); // volta e muda a nota na mesma gravação
    await refused(update([game('a', 'Jogando', 2)])); // sai de Finalizado e muda a nota juntos
  });

  it('outros campos de um jogo não finalizado com nota antiga continuam editáveis', async () => {
    await insert([game('a', 'Finalizado', 9)]);
    await update([game('a', 'Pausado', 9)]);
    await update([game('a', 'Pausado', 9, { title: 'Novo nome', price: 99 })]);
    await update([game('a', 'Quero jogar', 9, { notes: 'Recomeçar' })]);
  });

  it('lê a nota como o app: texto com número vale o mesmo número; fora de 0 a 10 conta como sem nota', async () => {
    await insert([game('a', 'Finalizado', '8'), game('b', 'Finalizado', 11)]);
    await update([game('a', 'Pausado', 8), game('b', 'Pausado', '')]);
    await update([game('a', 'Pausado', 8.0), game('b', 'Pausado', null)]);
  });

  it('excluir jogos e mudar só outra coluna não esbarram na regra', async () => {
    await insert([game('a', 'Finalizado', 9), game('b', 'Finalizado', 7)]);
    await update([game('a', 'Pausado', 9), game('b', 'Pausado', 7)]);
    await update([game('a', 'Pausado', 9)]);
    await db.query("update public.collections set transferred_at = now() where user_id = 'u'");
  });
});

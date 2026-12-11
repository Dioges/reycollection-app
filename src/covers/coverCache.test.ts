// Testes do cache de capas com um cache e um fetch falsos (nada vai à rede nem ao navegador).
import { describe, expect, it, vi } from 'vitest';
import { normalizeGame } from '@/lib/model';
import type { Game } from '@/lib/types';
import { type CoverCache, type CoverProgress, syncCovers, wantedCovers } from './coverCache';

const game = (id: string, extra: Record<string, unknown> = {}): Game =>
  normalizeGame({ id, title: id, platform: 'PC', addedAt: 1, updatedAt: 1, ...extra })!;
const url = (image: string) => `https://images.igdb.com/igdb/image/upload/t_cover_big_2x/${image}.jpg`;

function fakeCache(initial: string[] = []) {
  const store = new Map(initial.map((u) => [u, 'x']));
  const cache: CoverCache = {
    keys: async () => [...store.keys()].map((u) => ({ url: u }) as Request),
    put: vi.fn(async (request: RequestInfo | URL) => void store.set(String(request), 'x')),
    delete: vi.fn(async (request: RequestInfo | URL) => store.delete(String(request))),
  };
  return { cache, urls: () => [...store.keys()].sort() };
}

const ok = () => new Response('img', { status: 200 });
function options(over: Partial<Parameters<typeof syncCovers>[2]> = {}) {
  const progress: CoverProgress[] = [];
  return {
    progress,
    opts: {
      fetch: vi.fn(async () => ok()) as unknown as typeof fetch,
      download: true,
      shouldStop: () => false,
      onProgress: (p: CoverProgress) => progress.push(p),
      attempts: new Map<string, number>(),
      ...over,
    },
  };
}

describe('wantedCovers', () => {
  it('uma URL por capa da IGDB, no tamanho único; ignora sem capa e capas de outras fontes', () => {
    const games = [
      game('a', { coverImage: 'abc' }),
      game('b', { coverImage: 'abc' }),
      game('c', { coverUrl: 'https://cdn.thegamesdb.net/x.jpg' }),
      game('d'),
      game('e', { coverImage: 'def', wishlist: true }),
    ];
    expect(wantedCovers(games)).toEqual([url('abc'), url('def')]);
  });
});

describe('syncCovers', () => {
  it('baixa só o que falta, com CORS, e conta o andamento', async () => {
    const { cache, urls } = fakeCache([url('abc')]);
    const { opts, progress } = options();
    await syncCovers([game('a', { coverImage: 'abc' }), game('b', { coverImage: 'def' })], cache, opts);
    expect(opts.fetch).toHaveBeenCalledTimes(1);
    expect(opts.fetch).toHaveBeenCalledWith(url('def'), { mode: 'cors', credentials: 'omit' });
    expect(urls()).toEqual([url('abc'), url('def')].sort());
    expect(progress.at(-1)).toEqual({ done: 2, total: 2, downloading: false });
  });

  it('sem conexão só conta, sem baixar nem apagar', async () => {
    const { cache, urls } = fakeCache([url('velha')]);
    const { opts, progress } = options({ download: false });
    await syncCovers([game('a', { coverImage: 'abc' })], cache, opts);
    expect(opts.fetch).not.toHaveBeenCalled();
    expect(progress.at(-1)).toEqual({ done: 0, total: 1, downloading: false });
    expect(urls()).toEqual([url('velha')]);
  });

  it('capa trocada ou jogo excluído: apaga a que ninguém usa mais, só da IGDB', async () => {
    const other = 'https://example.com/outra.jpg';
    const { cache, urls } = fakeCache([url('velha'), url('abc'), other]);
    await syncCovers([game('a', { coverImage: 'abc' })], cache, options().opts);
    expect(urls()).toEqual([url('abc'), other].sort());
  });

  it('coleção vazia não apaga o cache', async () => {
    const { cache, urls } = fakeCache([url('abc')]);
    await syncCovers([], cache, options().opts);
    expect(urls()).toEqual([url('abc')]);
  });

  it('falha de download: tenta no máximo 2 vezes por sessão, sem perder as outras', async () => {
    const { cache, urls } = fakeCache();
    const fetchMock = vi.fn(async (input: RequestInfo | URL) =>
      String(input).includes('ruim') ? Response.error() : ok(),
    );
    const { opts } = options({ fetch: fetchMock as unknown as typeof fetch });
    const games = [game('a', { coverImage: 'ruim' }), game('b', { coverImage: 'boa' })];
    for (let i = 0; i < 4; i++) await syncCovers(games, cache, opts);
    expect(fetchMock.mock.calls.filter(([u]) => String(u).includes('ruim'))).toHaveLength(2);
    expect(urls()).toEqual([url('boa')]);
  });

  it('resposta que não é 200 não é guardada', async () => {
    const { cache, urls } = fakeCache();
    const { opts } = options({ fetch: (async () => new Response('', { status: 404 })) as unknown as typeof fetch });
    await syncCovers([game('a', { coverImage: 'abc' })], cache, opts);
    expect(urls()).toEqual([]);
  });

  it('para quando a conexão cai ou o aparelho está sem espaço', async () => {
    const games = ['a', 'b', 'c', 'd'].map((id) => game(id, { coverImage: id }));
    const stopped = fakeCache();
    await syncCovers(games, stopped.cache, options({ shouldStop: () => true }).opts);
    expect(stopped.urls()).toEqual([]);

    const full = fakeCache();
    await syncCovers(games, full.cache, options({ usedShare: async () => 0.9 }).opts);
    expect(full.urls()).toEqual([]);
  });

  it('cota estourada durante a gravação interrompe sem quebrar', async () => {
    const { cache, urls } = fakeCache();
    cache.put = vi.fn(async () => {
      throw new DOMException('cheio', 'QuotaExceededError');
    });
    const games = ['a', 'b', 'c'].map((id) => game(id, { coverImage: id }));
    await expect(syncCovers(games, cache, options().opts)).resolves.toBeUndefined();
    expect(urls()).toEqual([]);
  });
});

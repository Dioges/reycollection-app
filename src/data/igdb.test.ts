// Testes da chamada à função igdb: o corpo enviado e a tradução dos erros.
import { describe, expect, it, vi } from 'vitest';
import type { Db } from './database';
import { fetchIgdbCovers, IgdbError, invokeIgdb, searchCoverOptions, searchGames } from './igdb';

// Cliente falso só com functions.invoke, que devolve o que o teste mandar.
function clientReturning(result: { data?: unknown; error?: unknown }) {
  const invoke = vi.fn(async () => ({ data: result.data ?? null, error: result.error ?? null }));
  return { client: { functions: { invoke } } as unknown as Db, invoke };
}

// Erro como o supabase-js entrega quando a função responde fora de 2xx: a resposta fica em error.context.
const httpError = (status: number, body: unknown) => ({
  message: 'Edge Function returned a non-2xx status code',
  context: { status, json: async () => body },
});

describe('igdb', () => {
  it('searchGames manda a ação search com os filtros e devolve a lista', async () => {
    const { client, invoke } = clientReturning({ data: { games: [{ id: 1, name: 'Ico' }] } });
    expect(await searchGames(client, 'ico', '8', '')).toEqual([{ id: 1, name: 'Ico' }]);
    expect(invoke).toHaveBeenCalledWith('igdb', { body: { action: 'search', q: 'ico', platform: '8', genre: '' } });
  });

  it('searchCoverOptions pede versões, capas e 30 resultados', async () => {
    const { client, invoke } = clientReturning({ data: { games: [] } });
    await searchCoverOptions(client, 'ico');
    expect(invoke).toHaveBeenCalledWith('igdb', {
      body: { action: 'search', q: 'ico', platform: '', genre: '', versions: true, covers: true, limit: 30 },
    });
  });

  it('resposta sem lista vira lista vazia', async () => {
    expect(await searchGames(clientReturning({ data: null }).client, 'x')).toEqual([]);
    expect(await fetchIgdbCovers(clientReturning({ data: { covers: 'x' } }).client, [1])).toEqual({});
  });

  it('erro: usa a mensagem da função e guarda o limite atingido', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { client } = clientReturning({
      error: httpError(429, { error: 'Limite diário atingido', limit: 'day', resetAt: '2026-12-09T00:00:00Z' }),
    });
    const error = await invokeIgdb(client, { action: 'filters' }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(IgdbError);
    expect(error).toMatchObject({
      message: 'Limite diário atingido',
      status: 429,
      limit: 'day',
      resetAt: '2026-12-09T00:00:00Z',
    });
  });

  it('erro 401: explica que a sessão expirou', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { client } = clientReturning({ error: httpError(401, { message: 'Invalid JWT' }) });
    await expect(invokeIgdb(client, { action: 'filters' })).rejects.toThrow(/Sessão inválida ou expirada/);
  });

  it('erro sem corpo legível: diz o status HTTP', async () => {
    const { client } = clientReturning({
      error: { message: 'x', context: { status: 502, json: async () => JSON.parse('<html>') } },
    });
    await expect(invokeIgdb(client, { action: 'filters' })).rejects.toThrow(
      'O serviço da IGDB respondeu com erro (HTTP 502).',
    );
  });
});

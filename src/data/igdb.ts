// Pesquisa de jogos e capas. Toda consulta passa pela Edge Function "igdb" do Supabase, que fala com a IGDB,
// o TheGamesDB e a SteamGridDB; as chaves dessas fontes ficam só lá. É a parte de js/igdb.js que não desenha
// nada: as listas de filtros e os resultados na tela chegam na fase 4.
import type { SearchResult } from '@/lib/types';
import type { Db } from './database';

// Erro da função com o que a tela precisa para reagir: o status HTTP e, no limite de pesquisas (429),
// qual limite foi ('minute' ou 'day') e quando volta.
export class IgdbError extends Error {
  readonly status?: number;
  readonly limit?: string;
  readonly resetAt?: string;

  constructor(message: string, details: { status?: number; limit?: string; resetAt?: string } = {}) {
    super(message);
    this.name = 'IgdbError';
    this.status = details.status;
    this.limit = details.limit;
    this.resetAt = details.resetAt;
  }
}

// O corpo que a função aceita (supabase/functions/igdb/index.ts).
export type IgdbRequest =
  | {
      action: 'search';
      q: string;
      platform: string;
      genre: string;
      versions?: boolean;
      covers?: boolean;
      limit?: number;
    }
  | { action: 'coverOptions'; q: string }
  | { action: 'covers'; ids: number[] }
  | { action: 'filters' };

// Plataformas, gêneros e temas da IGDB, para os filtros da pesquisa.
export interface IgdbFilterOptions {
  platforms?: { id: number; name: string; generation?: number | null; platformType?: string }[];
  genres?: { id: number; name: string }[];
  themes?: { id: number; name: string }[];
}

// Por padrão o cliente devolve só "Edge Function returned a non-2xx status code". Aqui a mensagem real, que a
// função manda no corpo da resposta, substitui a genérica.
export async function invokeIgdb(client: Db, body: IgdbRequest): Promise<unknown> {
  const { data, error } = await client.functions.invoke('igdb', { body });
  if (!error) return data;
  const context = (error as { context?: { status?: number; json?: () => Promise<unknown> } }).context;
  const status = context?.status;
  let message = error.message;
  let limit: string | undefined;
  let resetAt: string | undefined;
  try {
    const payload = (await context?.json?.()) as
      { error?: string; message?: string; limit?: string; resetAt?: string } | undefined;
    limit = payload?.limit;
    resetAt = payload?.resetAt;
    if (payload?.error) message = payload.error;
    else if (payload?.message)
      message =
        status === 401 ? 'Sessão inválida ou expirada. Recarregue a página e tente novamente.' : payload.message;
    console.error('IGDB Edge Function', status, payload);
  } catch {
    if (status) message = `O serviço da IGDB respondeu com erro (HTTP ${status}).`;
  }
  throw new IgdbError(message, { status, limit, resetAt });
}

const gamesOf = (data: unknown): SearchResult[] => {
  const games = (data as { games?: unknown } | null)?.games;
  return Array.isArray(games) ? (games as SearchResult[]) : [];
};

// Pesquisa do formulário: nome, e filtros de plataforma e gênero no formato dos <select> da tela.
export async function searchGames(client: Db, q: string, platform = '', genre = ''): Promise<SearchResult[]> {
  return gamesOf(await invokeIgdb(client, { action: 'search', q, platform, genre }));
}

// Pesquisa feita para achar capas: inclui edições e remasters (versions) e, se a IGDB só tiver jogos sem capa,
// a função tenta o TheGamesDB (resultados com source 'tgdb' e a capa em coverUrl). limit vai até 50.
export async function searchCovers(
  client: Db,
  q: string,
  platform = '',
  { limit }: { limit?: number } = {},
): Promise<SearchResult[]> {
  return gamesOf(
    await invokeIgdb(client, {
      action: 'search',
      q,
      platform,
      genre: '',
      versions: true,
      covers: true,
      ...(limit ? { limit } : {}),
    }),
  );
}

// Opções para escolher a capa: só pelo nome, de todas as plataformas, com mais resultados.
export const COVER_OPTIONS_LIMIT = 30;
export const searchCoverOptions = (client: Db, q: string) =>
  searchCovers(client, q, '', { limit: COVER_OPTIONS_LIMIT });

// Mais opções de capa, da SteamGridDB. Só para o botão "Mais opções" do formulário: os termos da SteamGridDB
// não permitem uso automatizado, então a busca em lote nunca chama isto.
export async function fetchMoreCoverOptions(client: Db, q: string): Promise<SearchResult[]> {
  return gamesOf(await invokeIgdb(client, { action: 'coverOptions', q }));
}

// Capas de jogos já vinculados à IGDB: devolve { [igdbId]: imageId } só com os que têm capa.
// Cada chamada (até 500 ids) conta como uma pesquisa no limite.
export async function fetchIgdbCovers(client: Db, ids: number[]): Promise<Record<string, string>> {
  const covers = ((await invokeIgdb(client, { action: 'covers', ids })) as { covers?: unknown } | null)?.covers;
  return covers && typeof covers === 'object' ? (covers as Record<string, string>) : {};
}

// Listas para os filtros (não gasta pesquisas do limite).
export async function fetchIgdbFilters(client: Db): Promise<IgdbFilterOptions> {
  return ((await invokeIgdb(client, { action: 'filters' })) ?? {}) as IgdbFilterOptions;
}

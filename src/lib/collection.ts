// Regras das telas da coleção: busca, filtros, ordenação e o resumo da visão geral. Funções puras.
import type { Game, Status } from './types';

export type SortKey = 'recent' | 'title' | 'rating' | 'value';
export type MediaFilter = '' | 'fisico' | 'digital';

export interface CollectionFilters {
  query: string;
  status: Status | ''; // '' = todos
  platform: string;
  genre: string;
  media: MediaFilter;
  sort: SortKey;
}

export const NO_FILTERS: CollectionFilters = {
  query: '',
  status: '',
  platform: '',
  genre: '',
  media: '',
  sort: 'recent',
};

export const SORT_LABELS: Record<SortKey, string> = {
  recent: 'Mais recentes',
  title: 'Título (A–Z)',
  rating: 'Maior nota',
  value: 'Maior valor',
};

export const owned = (games: readonly Game[]) => games.filter((g) => !g.wishlist);
export const wishes = (games: readonly Game[]) => games.filter((g) => g.wishlist);
export const hasRating = (g: Pick<Game, 'rating'>) => g.rating !== '' && g.rating != null;
export const ratingText = (g: Pick<Game, 'rating'>) =>
  hasRating(g) ? `★ ${Number(g.rating).toLocaleString('pt-BR')}` : 'Sem nota';

const byName = (a: string, b: string) => a.localeCompare(b, 'pt-BR');
const newestFirst = (a: Game, b: Game) => (b.addedAt || 0) - (a.addedAt || 0);

// Minúsculas e sem acentos: "pokemon" encontra "Pokémon".
export const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase('pt-BR');

export const splitGenres = (genre: string) =>
  genre
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean);

// Plataformas e gêneros da coleção, para as opções dos filtros (sem repetir, em ordem alfabética).
export function platformOptions(games: readonly Game[]): string[] {
  return [
    ...new Set(
      owned(games)
        .map((g) => g.platform)
        .filter(Boolean),
    ),
  ].sort(byName);
}

export function genreOptions(games: readonly Game[]): string[] {
  const names = new Map(owned(games).flatMap((g) => splitGenres(g.genre).map((name) => [fold(name), name] as const)));
  return [...names.values()].sort(byName);
}

const SORTERS: Record<SortKey, (a: Game, b: Game) => number> = {
  recent: newestFirst,
  title: (a, b) => byName(a.title, b.title),
  // Sem nota vai para o fim; notas iguais ficam em ordem alfabética.
  rating: (a, b) =>
    Number(hasRating(b)) - Number(hasRating(a)) || Number(b.rating) - Number(a.rating) || byName(a.title, b.title),
  value: (a, b) => (Number(b.price) || 0) - (Number(a.price) || 0) || byName(a.title, b.title),
};

// Jogos da coleção que aparecem com os filtros e a busca dados, já ordenados.
export function visibleGames(games: readonly Game[], f: CollectionFilters): Game[] {
  const query = fold(f.query.trim());
  const genre = fold(f.genre);
  return owned(games)
    .filter((g) => !f.platform || g.platform === f.platform)
    .filter((g) => !genre || splitGenres(g.genre).some((name) => fold(name) === genre))
    .filter((g) => !f.status || g.status === f.status)
    .filter((g) => !f.media || g.digital === (f.media === 'digital'))
    .filter((g) => !query || fold(`${g.title} ${g.platform} ${g.genre} ${g.notes}`).includes(query))
    .sort(SORTERS[f.sort] ?? newestFirst);
}

export interface PlatformShare {
  platform: string;
  count: number;
  share: number; // 0 a 1
}

// Resumo da visão geral e do bloco "Jogando agora". Só os jogos possuídos entram nas contas.
export function overview(games: readonly Game[]) {
  const list = owned(games);
  const counts = new Map<string, number>();
  list.forEach((g) => counts.set(g.platform, (counts.get(g.platform) ?? 0) + 1));
  const finished = list.filter((g) => g.status === 'Finalizado').length;
  return {
    total: list.length,
    wishes: games.length - list.length,
    finished,
    finishedShare: list.length ? finished / list.length : 0,
    // O que mexeu por último primeiro: o jogo em destaque é o mais recente.
    playing: list.filter((g) => g.status === 'Jogando').sort((a, b) => b.updatedAt - a.updatedAt),
    queue: list.filter((g) => g.status === 'Quero jogar').length,
    paused: list.filter((g) => g.status === 'Pausado').length,
    value: list.reduce((sum, g) => sum + (Number(g.price) || 0), 0),
    platforms: [...counts]
      .map(([platform, count]): PlatformShare => ({ platform, count, share: count / list.length }))
      .sort((a, b) => b.count - a.count || byName(a.platform, b.platform)),
    recent: [...list].sort(newestFirst),
  };
}

export type Overview = ReturnType<typeof overview>;

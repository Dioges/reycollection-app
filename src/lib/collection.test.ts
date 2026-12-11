import { describe, expect, it } from 'vitest';
import {
  type CollectionFilters,
  genreOptions,
  NO_FILTERS,
  overview,
  platformOptions,
  visibleGames,
} from './collection';
import { normalizeGame } from './model';
import { type Game, STATUSES } from './types';

const game = (id: string, title: string, extra: Partial<Game> = {}) =>
  normalizeGame({ id, title, platform: 'PC', status: 'Quero jogar', addedAt: 1, updatedAt: 1, ...extra })!;

const GAMES = [
  game('a', 'Pokémon Red', {
    platform: 'Game Boy',
    genre: 'RPG',
    status: 'Finalizado',
    rating: 9,
    price: 50,
    addedAt: 3,
  }),
  game('b', 'Hades', { genre: 'Ação, Roguelike', status: 'Jogando', digital: true, rating: 8, price: 80, addedAt: 2 }),
  game('c', 'Celeste', { genre: 'Plataforma', status: 'Pausado', addedAt: 4, notes: 'zerar o lado B' }),
  game('d', 'Alan Wake', { platform: 'Xbox', genre: 'ação', addedAt: 1, price: 120 }),
  game('w', 'Silksong', { wishlist: true, price: 300, addedAt: 9 }),
];
const titles = (f: Partial<CollectionFilters>) => visibleGames(GAMES, { ...NO_FILTERS, ...f }).map((g) => g.title);

describe('visibleGames', () => {
  it('sem filtros: só a coleção (sem desejos), mais recentes primeiro', () => {
    expect(titles({})).toEqual(['Celeste', 'Pokémon Red', 'Hades', 'Alan Wake']);
  });

  it('busca sem diferenciar maiúsculas nem acentos, também na plataforma, gênero e notas', () => {
    expect(titles({ query: 'pokemon' })).toEqual(['Pokémon Red']);
    expect(titles({ query: 'GAME BOY' })).toEqual(['Pokémon Red']);
    expect(titles({ query: 'roguelike' })).toEqual(['Hades']);
    expect(titles({ query: 'lado b' })).toEqual(['Celeste']);
    expect(titles({ query: '  ' })).toHaveLength(4);
  });

  it('filtra por status, plataforma, gênero e mídia', () => {
    expect(titles({ status: 'Jogando' })).toEqual(['Hades']);
    expect(titles({ platform: 'PC' })).toEqual(['Celeste', 'Hades']);
    expect(titles({ genre: 'Ação' })).toEqual(['Hades', 'Alan Wake']); // "Ação" e "ação" são o mesmo gênero
    expect(titles({ media: 'digital' })).toEqual(['Hades']);
    expect(titles({ media: 'fisico' })).toEqual(['Celeste', 'Pokémon Red', 'Alan Wake']);
  });

  it('ordena por título, nota (sem nota no fim) e valor', () => {
    expect(titles({ sort: 'title' })).toEqual(['Alan Wake', 'Celeste', 'Hades', 'Pokémon Red']);
    expect(titles({ sort: 'rating' })).toEqual(['Pokémon Red', 'Hades', 'Alan Wake', 'Celeste']);
    expect(titles({ sort: 'value' })).toEqual(['Alan Wake', 'Hades', 'Pokémon Red', 'Celeste']);
  });
});

describe('opções dos filtros', () => {
  it('plataformas e gêneros da coleção, sem repetir e em ordem alfabética', () => {
    expect(platformOptions(GAMES)).toEqual(['Game Boy', 'PC', 'Xbox']);
    expect(genreOptions(GAMES)).toEqual(['ação', 'Plataforma', 'Roguelike', 'RPG']);
  });
});

describe('overview', () => {
  it('conta só os jogos possuídos', () => {
    const o = overview(GAMES);
    expect(o).toMatchObject({ total: 4, wishes: 1, finished: 1, finishedShare: 0.25, queue: 1, paused: 1, value: 250 });
    expect(o.playing.map((g) => g.title)).toEqual(['Hades']);
    expect(o.recent.map((g) => g.id)).toEqual(['c', 'a', 'b', 'd']);
    expect(o.platforms).toEqual([
      { platform: 'PC', count: 2, share: 0.5 },
      { platform: 'Game Boy', count: 1, share: 0.25 },
      { platform: 'Xbox', count: 1, share: 0.25 },
    ]);
  });

  it('conta todas as plataformas, físicas e digitais, de qualquer status: a soma fecha com o total', () => {
    const platforms = Array.from({ length: 14 }, (_, i) => `Plataforma ${i}`);
    const list = platforms.flatMap((platform, i) =>
      Array.from({ length: i + 1 }, (_, n) =>
        game(`${i}-${n}`, `Jogo ${i}-${n}`, { platform, digital: n % 2 === 0, status: STATUSES[n % STATUSES.length] }),
      ),
    );
    const o = overview(list);
    expect(o.platforms).toHaveLength(14);
    expect(o.platforms.reduce((sum, p) => sum + p.count, 0)).toBe(o.total);
    expect(o.platforms.reduce((sum, p) => sum + p.share, 0)).toBeCloseTo(1);
    expect(o.platforms[0]).toMatchObject({ platform: 'Plataforma 13', count: 14 }); // ordem decrescente
  });

  it('coleção vazia não divide por zero', () => {
    expect(overview([])).toMatchObject({ total: 0, finishedShare: 0, platforms: [], playing: [] });
  });
});

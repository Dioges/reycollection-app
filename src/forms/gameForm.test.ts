import { describe, expect, it } from 'vitest';
import { normalizeGame } from '@/lib/model';
import type { Game } from '@/lib/types';
import {
  coverDetails,
  withChosenCover,
  buildGame,
  canToggleWishlist,
  duplicateOf,
  fromSearchResult,
  initialCover,
  initialValues,
  NO_COVER,
  platformGroups,
  priceDisplay,
  priceFromInput,
  ratingDisplay,
  ratingFromInput,
  withStatus,
} from './gameForm';

const TODAY = '2026-12-08';
const game = (extra: Record<string, unknown> = {}) =>
  normalizeGame({
    id: 'g1',
    title: 'Hades',
    platform: 'PC',
    status: 'Jogando',
    addedAt: 10,
    updatedAt: 10,
    cover: 3,
    ...extra,
  })!;

describe('valores iniciais', () => {
  it('cadastro novo: campos vazios, data de hoje, Quero jogar', () => {
    expect(initialValues(null, 'add', TODAY)).toMatchObject({
      title: '',
      status: 'Quero jogar',
      date: TODAY,
      wishlist: false,
    });
    expect(initialValues(null, 'add', TODAY, true).wishlist).toBe(true);
  });

  it('edição: os valores do jogo, números como texto', () => {
    const v = initialValues(game({ rating: 8.5, price: 79.9, date: '2025-01-02', digital: true }), 'edit', TODAY);
    expect(v).toMatchObject({ title: 'Hades', rating: '8.5', price: '79.9', date: '2025-01-02', digital: true });
  });

  it('compra: sai da lista de desejos, com a data de hoje e o preço em branco', () => {
    const v = initialValues(game({ wishlist: true, price: 300, date: '2020-01-01' }), 'buy', TODAY);
    expect(v).toMatchObject({ wishlist: false, price: '', date: TODAY });
  });

  it('só um cadastro novo ou um desejo oferecem a lista de desejos', () => {
    expect(canToggleWishlist('add', null)).toBe(true);
    expect(canToggleWishlist('edit', game({ wishlist: true }))).toBe(true);
    expect(canToggleWishlist('edit', game())).toBe(false);
    expect(canToggleWishlist('buy', game({ wishlist: true }))).toBe(false);
  });
});

describe('status Finalizado', () => {
  it('escolher Finalizado preenche a data vazia com hoje e mantém uma já preenchida', () => {
    const v = initialValues(null, 'add', TODAY);
    expect(withStatus(v, 'Finalizado', TODAY).finishedAt).toBe(TODAY);
    expect(withStatus({ ...v, finishedAt: '2026-01-15' }, 'Finalizado', TODAY).finishedAt).toBe('2026-01-15');
  });

  it('sair de Finalizado apaga a data ao gravar', () => {
    const v = {
      ...initialValues(game({ status: 'Finalizado', finishedAt: '2026-01-15' }), 'edit', TODAY),
      status: 'Jogando' as const,
    };
    expect(buildGame(v, NO_COVER, game(), 99).finishedAt).toBe('');
  });
});

describe('resultado da pesquisa', () => {
  it('da IGDB: título, gêneros, plataforma única, resumo e capa com vínculo', () => {
    const { values, cover, platforms } = fromSearchResult(
      {
        id: 77,
        name: 'Astral Chain',
        platforms: ['Nintendo Switch'],
        genres: ['Action'],
        coverImage: 'co1abc',
        summary: 'Polícia',
      },
      '',
      TODAY,
      false,
    );
    expect(values).toMatchObject({
      title: 'Astral Chain',
      platform: 'Nintendo Switch',
      genre: 'Action',
      notes: 'Resumo IGDB: Polícia',
    });
    expect(cover).toEqual({ igdbId: 77, coverImage: 'co1abc', coverUrl: null, coverSource: null, sources: {} });
    expect(platforms).toEqual(['Nintendo Switch']);
  });

  it('de outra fonte: capa pelo endereço, id guardado em sources e sem vínculo com a IGDB', () => {
    const url = 'https://cdn.thegamesdb.net/images/thumb/boxart/front/53-1.jpg';
    const { values, cover } = fromSearchResult(
      { id: 53, name: 'Sonic', platforms: ['Sega Genesis', 'PC'], coverUrl: url, source: 'tgdb', summary: 'Corre' },
      '',
      TODAY,
      false,
    );
    expect(values.platform).toBe(''); // várias plataformas: a pessoa escolhe
    expect(values.notes).toBe('Resumo TheGamesDB: Corre');
    expect(cover).toEqual({
      igdbId: null,
      coverImage: null,
      coverUrl: url,
      coverSource: 'tgdb',
      sources: { tgdb: 53 },
    });
  });

  it('com a plataforma filtrada na pesquisa, ela já vem escolhida', () => {
    const { values } = fromSearchResult(
      { id: 1, name: 'X', platforms: ['PC (Microsoft Windows)', 'PlayStation 5'] },
      'PlayStation 5',
      TODAY,
      false,
    );
    expect(values.platform).toBe('PlayStation 5');
  });
});

describe('select de plataforma', () => {
  it('as do jogo primeiro; um nome fora da lista entra em Outras', () => {
    const groups = platformGroups('Console Inventado', ['PC', 'PlayStation 5']);
    expect(groups[0]).toEqual(['Plataformas deste jogo', ['PC', 'PlayStation 5']]);
    expect(groups.at(-1)![1][0]).toBe('Console Inventado');
    expect(platformGroups('PC').some(([label]) => label === 'Plataformas deste jogo')).toBe(false);
  });
});

describe('buildGame', () => {
  const values = {
    ...initialValues(null, 'add', TODAY),
    title: '  Astro Bot ',
    platform: 'PlayStation 5',
    status: 'Finalizado' as const,
    rating: '9',
    price: '199.9',
  };

  it('novo: id, números convertidos, data de entrada e cor da capa', () => {
    const g = buildGame(values, NO_COVER, null, 1000, () => 0.5);
    expect(g).toMatchObject({ title: 'Astro Bot', rating: 9, price: 199.9, addedAt: 1000, updatedAt: 1000, cover: 6 });
    expect(g.id).toMatch(/^game-1000-/);
  });

  it('edição: mantém id, data de entrada e cor; nota vazia fica sem nota', () => {
    const old = game();
    const g = buildGame({ ...initialValues(old, 'edit', TODAY), rating: '' }, initialCover(old), old, 2000);
    expect(g).toMatchObject({ id: 'g1', addedAt: 10, updatedAt: 2000, cover: 3, rating: '' });
  });

  it('compra de um desejo: entra na coleção como recém-adicionado', () => {
    const old = game({ wishlist: true });
    const g = buildGame({ ...initialValues(old, 'buy', TODAY), price: '149.90' }, initialCover(old), old, 3000);
    expect(g).toMatchObject({ wishlist: false, price: 149.9, date: TODAY, addedAt: 3000 });
  });
});

describe('jogo repetido', () => {
  const list: Game[] = [game({ id: 'p', title: 'Pokémon Red', platform: 'Game Boy' })];
  const candidate = (extra: Record<string, unknown>) =>
    game({ id: 'novo', title: 'pokemon red', platform: 'Game Boy', ...extra });

  it('mesmo título (sem acentos e caixa), plataforma e mídia', () => {
    expect(duplicateOf(list, candidate({}), null)?.id).toBe('p');
    expect(duplicateOf(list, candidate({ digital: true }), null)).toBeNull(); // a digital não repete a física
    expect(duplicateOf(list, candidate({ platform: 'PC' }), null)).toBeNull();
  });

  it('na edição, só avisa se título, plataforma ou mídia mudaram', () => {
    const old = candidate({});
    expect(duplicateOf(list, { ...old, notes: 'nova nota' }, old)).toBeNull();
  });
});

describe('busca de capa', () => {
  const linked = { igdbId: 7, coverImage: 'co1', coverUrl: null, coverSource: null, sources: { tgdb: 3 } };

  it('capa da IGDB: um jogo vinculado mantém o vínculo; um sem vínculo ganha o do resultado', () => {
    const result = { id: 99, name: 'Remaster', coverImage: 'co2' };
    expect(withChosenCover(linked, result)).toEqual({ ...linked, coverImage: 'co2' });
    expect(withChosenCover({ ...linked, igdbId: null }, result).igdbId).toBe(99);
  });

  it('capa de outra fonte tira a da IGDB e guarda o id daquela fonte', () => {
    const result = { id: 55, name: 'X', source: 'sgdb', coverUrl: 'https://cdn2.steamgriddb.com/x.png' };
    expect(withChosenCover(linked, result)).toEqual({
      igdbId: 7,
      coverImage: null,
      coverUrl: 'https://cdn2.steamgriddb.com/x.png',
      coverSource: 'sgdb',
      sources: { tgdb: 3, sgdb: 55 },
    });
  });

  it('detalhes mostram ano, plataformas e a fonte com o autor', () => {
    expect(
      coverDetails({
        id: 1,
        name: 'A',
        first_release_date: 1700000000,
        platforms: ['PC'],
        source: 'sgdb',
        author: 'Ana',
      }),
    ).toBe('2023 · PC · SteamGridDB, por Ana');
    expect(coverDetails({ id: 1, name: 'A' })).toBe('IGDB');
  });
});

describe('máscara da nota', () => {
  it('aceita 0 a 10 com uma casa decimal, com vírgula ou ponto', () => {
    expect(ratingFromInput('8', '')).toBe('8');
    expect(ratingFromInput('8,5', '8')).toBe('8.5');
    expect(ratingFromInput('8.5', '8')).toBe('8.5');
    expect(ratingFromInput('10', '1')).toBe('10');
    expect(ratingFromInput('10.0', '10')).toBe('10.0');
    expect(ratingFromInput('0', '')).toBe('0');
    expect(ratingFromInput('', '8.5')).toBe('');
  });
  it('mantém o valor anterior quando o que foi digitado não vale', () => {
    expect(ratingFromInput('11', '1')).toBe('1');
    expect(ratingFromInput('10.5', '10')).toBe('10');
    expect(ratingFromInput('8.55', '8.5')).toBe('8.5');
    expect(ratingFromInput('abc', '8')).toBe('8');
    expect(ratingFromInput('05', '0')).toBe('0');
    expect(ratingFromInput('-1', '')).toBe('');
  });
  it('mostra com vírgula', () => {
    expect(ratingDisplay('8.5')).toBe('8,5');
    expect(ratingDisplay('')).toBe('');
  });
});

describe('máscara do preço em reais', () => {
  it('os dígitos entram pelos centavos', () => {
    expect(priceFromInput('1')).toBe('0.01');
    expect(priceFromInput('R$ 0,01')).toBe('0.01');
    expect(priceFromInput('1990')).toBe('19.90');
    expect(priceFromInput('149.90')).toBe('149.90'); // colar ou digitar "149.90" dá R$ 149,90
    expect(priceFromInput('R$ 1.234,56')).toBe('1234.56');
  });
  it('apagar tira o último dígito e zero fica vazio', () => {
    expect(priceFromInput('R$ 1,2')).toBe('0.12');
    expect(priceFromInput('')).toBe('');
    expect(priceFromInput('0')).toBe('');
    expect(priceFromInput('abc')).toBe('');
  });
  it('limita em R$ 9.999.999,99', () => {
    expect(priceFromInput('12345678901')).toBe('1234567.89');
  });
  it('mostra em reais', () => {
    expect(priceDisplay('19.90').replace(/\s/g, ' ')).toBe('R$ 19,90');
    expect(priceDisplay('1234.5').replace(/\s/g, ' ')).toBe('R$ 1.234,50');
    expect(priceDisplay('')).toBe('');
    expect(priceDisplay('0')).toBe('');
  });
});

describe('buildGame: nota só em jogo finalizado', () => {
  const values = (old: Game | null, extra: Partial<ReturnType<typeof initialValues>>) => ({
    ...initialValues(old, old ? 'edit' : 'add', TODAY),
    title: 'Hades',
    platform: 'PC',
    ...extra,
  });

  it('cadastro: finalizado com ou sem nota; não finalizado entra sem nota', () => {
    expect(buildGame(values(null, { status: 'Finalizado', rating: '8.5' }), NO_COVER, null, 1).rating).toBe(8.5);
    expect(buildGame(values(null, { status: 'Finalizado', rating: '' }), NO_COVER, null, 1).rating).toBe('');
    expect(buildGame(values(null, { status: 'Jogando', rating: '' }), NO_COVER, null, 1).rating).toBe('');
    expect(buildGame(values(null, { status: 'Jogando', rating: '8' }), NO_COVER, null, 1).rating).toBe('');
  });

  it('edição: finalizado dá e muda a nota; mudar para Finalizado e dar a nota juntos vale', () => {
    const done = game({ status: 'Finalizado', rating: 6 });
    expect(buildGame(values(done, { rating: '9' }), NO_COVER, done, 2).rating).toBe(9);
    const paused = game({ status: 'Pausado', rating: '' });
    expect(buildGame(values(paused, { status: 'Finalizado', rating: '7' }), NO_COVER, paused, 2).rating).toBe(7);
  });

  it('não finalizado: não ganha nem muda a nota, e a nota antiga é guardada ao mudar outros campos', () => {
    const paused = game({ status: 'Pausado', rating: 8 });
    expect(buildGame(values(paused, { rating: '3' }), NO_COVER, paused, 2).rating).toBe(8);
    expect(buildGame(values(paused, { title: 'Hades II' }), NO_COVER, paused, 2)).toMatchObject({
      title: 'Hades II',
      rating: 8,
    });
    const playing = game({ status: 'Jogando', rating: '' });
    expect(buildGame(values(playing, { rating: '5' }), NO_COVER, playing, 2).rating).toBe('');
  });

  it('sair de Finalizado e mudar a nota juntos: a nota fica a de antes', () => {
    const done = game({ status: 'Finalizado', rating: 9 });
    const g = buildGame(values(done, { status: 'Pausado', rating: '2' }), NO_COVER, done, 2);
    expect(g).toMatchObject({ status: 'Pausado', rating: 9 });
  });
});

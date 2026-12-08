import { describe, expect, it } from 'vitest';
import { IgdbError } from '@/data/igdb';
import { normalizeGame } from '@/lib/model';
import type { Game, SearchResult } from '@/lib/types';
import { type CoverSearchDeps, type CoverUpdate, coverSummary, platformFilter, runCoverSearch } from './coverSearch';

const game = (id: string, title: string, platform: string, extra: Partial<Game> = {}) =>
  normalizeGame({ id, title, platform, status: 'Quero jogar', addedAt: 1, updatedAt: 1, ...extra })!;

const RESULTS: Record<string, SearchResult[]> = {
  'Elden Ring': [
    { id: 11, name: 'Elden Ring', coverImage: 'capaA' },
    { id: 12, name: 'Elden Ring Nightreign', coverImage: 'capaB' },
    { id: 13, name: 'Sem capa', coverImage: null },
  ],
  Hades: [{ id: 21, name: 'Hades II', coverImage: 'capaH' }],
};

// Relógio de mentira: dormir só avança o tempo. searches guarda cada pesquisa com a hora dela.
function fakeDeps(overrides: Partial<CoverSearchDeps> = {}) {
  let clock = 0;
  const searches: { title: string; platform: string; limit?: number; t: number }[] = [];
  const saved: Map<string, CoverUpdate>[] = [];
  const deps: CoverSearchDeps = {
    search: async (title, platform, limit) => {
      searches.push({ title, platform, limit, t: clock });
      return RESULTS[title] ?? [];
    },
    fetchCovers: async () => ({}),
    save: async (updates) => {
      saved.push(updates);
      return true;
    },
    sleep: async (ms) => {
      clock += Math.max(0, ms);
    },
    stopped: () => false,
    now: () => clock,
    ...overrides,
  };
  return { deps, searches, saved };
}

describe('runCoverSearch', () => {
  it('aplica a capa quando o título bate, espaça as pesquisas e lista o resto para escolher', async () => {
    const { deps, searches, saved } = fakeDeps();
    const queue = [
      game('elden', 'Elden Ring', 'PlayStation 5'),
      game('elden-2', 'Elden Ring', 'PlayStation 5', { digital: true }),
      game('hades', 'Hades', 'PC'),
      game('red', 'Pokémon Red', 'Game Boy'),
    ];
    const progress: string[] = [];
    const result = await runCoverSearch(queue, deps, (p) => progress.push(`${p.done}/${p.total}`));

    // As duas cópias de Elden Ring usam a mesma pesquisa. Sem resultado com capa na plataforma, pesquisa de novo
    // só pelo nome (Pokémon Red); Hades achou capa na plataforma, mas de outro jogo (Hades II).
    expect(searches.map((s) => `${s.title}|${s.platform}|${s.limit ?? ''}`)).toEqual([
      'Elden Ring|platform-name:PlayStation%205|',
      'Hades|platform-name:PC|',
      'Pokémon Red|platform-name:Game%20Boy|',
      'Pokémon Red||30',
    ]);
    for (let i = 1; i < searches.length; i++) expect(searches[i].t - searches[i - 1].t).toBeGreaterThanOrEqual(3200);
    expect(result).toMatchObject({ done: 4, total: 4, found: 2, pending: ['hades', 'red'], failed: [], error: '' });
    expect(saved).toHaveLength(1);
    expect([...saved[0].entries()]).toEqual([
      ['elden', { coverImage: 'capaA', coverUrl: null, coverSource: null, igdbId: 11 }],
      ['elden-2', { coverImage: 'capaA', coverUrl: null, coverSource: null, igdbId: 11 }],
    ]);
    // Só guarda opções de quem foi pesquisado sem a plataforma (Pokémon Red, sem nenhuma capa).
    expect([...result.options.keys()]).toEqual(['red']);
    expect(progress.at(-1)).toBe('4/4');
  });

  it('jogos vinculados à IGDB pegam a capa pelo id, sem pesquisar o título', async () => {
    const { deps, searches, saved } = fakeDeps({
      fetchCovers: async (ids): Promise<Record<string, string>> => (ids.includes(77) ? { 77: 'capaV' } : {}),
    });
    const result = await runCoverSearch([game('v', 'Qualquer', 'PC', { igdbId: 77 })], deps, () => {});
    expect(searches).toEqual([]);
    expect(result.found).toBe(1);
    expect(saved[0].get('v')).toEqual({ coverImage: 'capaV' });
  });

  it('erro passageiro: tenta de novo uma vez; se falhar, o jogo vai para a lista e a busca segue', async () => {
    const notes: string[] = [];
    const { deps } = fakeDeps({
      search: async (title) => {
        if (title === 'Hades') throw new IgdbError('Não foi possível acessar a IGDB.', { status: 502 });
        return RESULTS[title] ?? [];
      },
    });
    const result = await runCoverSearch(
      [game('hades', 'Hades', 'PC'), game('elden', 'Elden Ring', 'PS5')],
      deps,
      (p) => p.note && notes.push(p.note),
    );
    expect(notes).toContain('A pesquisa falhou; tentando de novo…');
    expect(result).toMatchObject({ found: 1, pending: ['hades'], failed: ['hades'], error: '' });
  });

  it('limite diário para a busca e diz quando ela pode continuar', async () => {
    const { deps } = fakeDeps({
      search: async () => {
        throw new IgdbError('Limite', { status: 429, limit: 'day', resetAt: '2026-12-08T13:30:00Z' });
      },
    });
    const result = await runCoverSearch([game('a', 'A jogo', 'PC'), game('b', 'B jogo', 'PC')], deps, () => {});
    expect(result.error).toMatch(/^Limite de 2\.000 pesquisas por dia atingido\. A busca pode continuar a partir de /);
    expect(result.done).toBe(0);
  });

  it('limite por minuto espera o minuto acabar e continua', async () => {
    let calls = 0;
    const notes: string[] = [];
    const { deps } = fakeDeps({
      search: async (title) => {
        if (++calls === 1) throw new IgdbError('Limite', { status: 429 });
        return RESULTS[title] ?? [];
      },
    });
    const result = await runCoverSearch([game('e', 'Elden Ring', 'PS5')], deps, (p) => p.note && notes.push(p.note));
    expect(notes).toContain('Limite de pesquisas por minuto atingido; continuando em 61 s…');
    expect(result.found).toBe(1);
  });

  it('parar no meio grava o que já achou', async () => {
    let stop = false;
    const { deps, saved } = fakeDeps({
      stopped: () => stop,
      search: async (title) => {
        stop = true; // a pessoa clica em Parar durante a primeira pesquisa
        return RESULTS[title] ?? [];
      },
    });
    const result = await runCoverSearch([game('e', 'Elden Ring', 'PS5'), game('h', 'Hades', 'PC')], deps, () => {});
    expect(result).toMatchObject({ stopped: true, done: 1, found: 1 });
    expect(saved[0].has('e')).toBe(true);
  });
});

describe('ajudantes', () => {
  it('filtro de plataforma pelo nome; sem plataforma ou "Outro", sem filtro', () => {
    expect(platformFilter('Nintendo Switch')).toBe('platform-name:Nintendo%20Switch');
    expect(platformFilter('Outro')).toBe('');
    expect(platformFilter('')).toBe('');
  });

  it('resumo', () => {
    expect(coverSummary(2, 2, 0)).toBe('2 capas aplicadas; 2 jogos para escolher.');
    expect(coverSummary(1, 1, 1)).toBe('1 capa aplicada; 1 jogo para escolher (1 por falha na pesquisa).');
    expect(coverSummary(0, 0, 0)).toBe('0 capas aplicadas.');
  });
});

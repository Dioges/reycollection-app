import { describe, expect, it } from 'vitest';
import { allSelected, bulkPlatformGroups, platformsToRestore, setPlatforms, toggleAll } from './bulk';
import { normalizeGame } from './model';

const game = (id: string, platform: string) =>
  normalizeGame({ id, title: id, platform, status: 'Quero jogar', addedAt: 1, updatedAt: 1 })!;

const GAMES = [game('a', 'PS4 Pro'), game('b', 'PS4 Pro'), game('c', 'PlayStation 4')];

describe('bulkPlatformGroups', () => {
  it('põe no topo as plataformas da coleção que não estão no formulário', () => {
    const groups = bulkPlatformGroups(GAMES);
    expect(groups[0]).toEqual(['Da sua coleção', ['PS4 Pro']]);
    expect(groups.flatMap(([, names]) => names)).toContain('PlayStation 4');
  });

  it('sem nomes diferentes, são só os grupos do formulário', () => {
    expect(bulkPlatformGroups([game('c', 'PlayStation 4')])[0][0]).not.toBe('Da sua coleção');
  });
});

describe('toggleAll', () => {
  it('marca todos os visíveis e, se já estão todos, desmarca só eles', () => {
    const start = new Set(['x']);
    const all = toggleAll(start, ['a', 'b']);
    expect([...all].sort()).toEqual(['a', 'b', 'x']);
    expect(allSelected(all, ['a', 'b'])).toBe(true);
    expect([...toggleAll(all, ['a', 'b'])]).toEqual(['x']);
    expect(allSelected(new Set(), [])).toBe(false);
  });
});

describe('setPlatforms e platformsToRestore', () => {
  it('troca só quem estava diferente e marca a hora da alteração', () => {
    const result = setPlatforms(GAMES, new Map(['a', 'b', 'c'].map((id) => [id, 'PlayStation 4'])), 99);
    expect(result.changed).toEqual(['a', 'b']);
    expect(result.games.map((g) => [g.platform, g.updatedAt])).toEqual([
      ['PlayStation 4', 99],
      ['PlayStation 4', 99],
      ['PlayStation 4', 1],
    ]);
  });

  it('o Desfazer não mexe num jogo que mudou de plataforma depois', () => {
    const previous = new Map([
      ['a', 'PS4 Pro'],
      ['b', 'PS4 Pro'],
    ]);
    const now = [game('a', 'PlayStation 4'), game('b', 'PC'), game('c', 'PlayStation 4')];
    expect([...platformsToRestore(now, previous, 'PlayStation 4')]).toEqual([['a', 'PS4 Pro']]);
  });
});

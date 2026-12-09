import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { backupFileName, backupJson, type ImportFile, importQuestion, planImport, readImportFile } from './backup';
import { normalizeGame } from './model';
import type { Game } from './types';

const game = (id: string, title: string, extra: Partial<Game> = {}) =>
  normalizeGame({ id, title, platform: 'PC', status: 'Quero jogar', addedAt: 1, updatedAt: 1, ...extra })!;

// O mesmo CSV de mentira dos testes de ponta a ponta (5 jogos e 1 console).
const GAMEEYE_CSV = readFileSync(new URL('../../e2e/fixtures/gameeye.csv', import.meta.url), 'utf8');

const file = (result: ReturnType<typeof readImportFile>) => {
  if ('error' in result) throw new Error(result.error);
  return result;
};

describe('backupJson e readImportFile', () => {
  it('o backup exportado volta igual na importação', () => {
    const games = [game('a', 'Hades'), game('b', 'Celeste', { wishlist: true })];
    const text = backupJson(games, new Date('2026-12-08T12:00:00Z'));
    expect(JSON.parse(text)).toMatchObject({
      app: 'Rey Collection',
      version: 1,
      exportedAt: '2026-12-08T12:00:00.000Z',
    });
    expect(readImportFile(text)).toEqual({ games, source: '', ignored: [] });
    expect(backupFileName('2026-12-08')).toBe('rey-collection-2026-12-08.json');
  });

  it('aceita uma lista pura e conta os itens inválidos', () => {
    const result = file(readImportFile(JSON.stringify([{ id: 'x', title: 'Hades', platform: 'PC' }, { title: '' }])));
    expect(result.games.map((g) => g.id)).toEqual(['x']);
    expect(result.ignored).toEqual(['1 item inválido ignorado']);
  });

  it('recusa o que não é backup nem CSV do GameEye', () => {
    expect(readImportFile('não é json')).toHaveProperty('error');
    expect(readImportFile('{"jogos": []}')).toHaveProperty('error');
  });

  it('lê o CSV do GameEye e ignora consoles', () => {
    const result = file(readImportFile(GAMEEYE_CSV));
    expect(result.source).toBe('GameEye');
    expect(result.games).toHaveLength(5);
    expect(result.ignored).toEqual(['1 console ou acessório ignorado']);
  });
});

describe('importQuestion', () => {
  it('diz quantos jogos o arquivo tem e o que foi ignorado', () => {
    const backup: ImportFile = { games: [game('a', 'Hades')], source: '', ignored: ['1 item inválido ignorado'] };
    expect(importQuestion(backup, 3)).toBe(
      'O arquivo tem 1 jogo (1 item inválido ignorado). Sua coleção atual tem 3, contando a lista de desejos.',
    );
    expect(importQuestion(file(readImportFile(GAMEEYE_CSV)), 0)).toContain('O arquivo do GameEye tem 5 jogos');
  });
});

describe('planImport', () => {
  const current = [game('a', 'Zelda', { updatedAt: 10 }), game('b', 'Elden Ring', { updatedAt: 10 })];

  it('mesclar adiciona os novos, atualiza os mais recentes e não apaga nada', () => {
    const backup: ImportFile = {
      games: [
        game('a', 'Zelda (mais nova)', { updatedAt: 20 }),
        game('b', 'Elden Ring (antiga)', { updatedAt: 1 }),
        game('n', 'Novo'),
      ],
      source: '',
      ignored: ['1 item inválido ignorado'],
    };
    const plan = planImport(current, backup, 'merge');
    expect(plan.games?.map((g) => g.title)).toEqual(['Novo', 'Zelda (mais nova)', 'Elden Ring']);
    expect(plan.changed).toEqual(['n', 'a']);
    expect(plan.replace).toBe(false);
    expect(plan.message).toBe('1 jogo novo e 1 atualizado. 1 item inválido ignorado.');
  });

  it('mesclar sem nada novo não grava', () => {
    const plan = planImport(current, { games: current, source: '', ignored: [] }, 'merge');
    expect(plan.games).toBeNull();
    expect(plan.message).toContain('Nada a importar');
  });

  it('substituir deixa a coleção igual ao arquivo', () => {
    const plan = planImport(current, { games: [game('n', 'Novo')], source: '', ignored: [] }, 'replace');
    expect(plan).toEqual({ games: [game('n', 'Novo')], changed: [], replace: true, message: '1 jogo importado.' });
  });

  it('do GameEye, pula o que já foi cadastrado à mão e não duplica ao importar de novo', () => {
    const gameEye = file(readImportFile(GAMEEYE_CSV));
    const mine = [game('manual', 'Metroid Dread', { platform: 'Nintendo Switch' })];
    const first = planImport(mine, gameEye, 'merge');
    expect(first.message).toBe(
      '4 jogos novos e 0 atualizados do GameEye. 1 jogo já cadastrado pulado; 1 console ou acessório ignorado.',
    );
    expect(first.games).toHaveLength(5);
    expect(planImport(first.games!, gameEye, 'merge').games).toBeNull();
  });
});

describe('planImport: nota só em jogo finalizado', () => {
  const current = [game('p', 'Pausado com nota', { status: 'Pausado', rating: 8 })];
  const backup: ImportFile = {
    games: [
      game('p', 'Pausado com nota', { status: 'Pausado', rating: 3, updatedAt: 5 }), // tenta mudar: fica 8
      game('j', 'Jogando com nota', { status: 'Jogando', rating: 7 }), // novo não finalizado: sem nota
      game('f', 'Finalizado com nota', { status: 'Finalizado', rating: 9 }), // finalizado: com nota
    ],
    source: '',
    ignored: [],
  };

  it('mesclar: notas de jogos não finalizados ficam de fora e o aviso conta quantas', () => {
    const plan = planImport(current, backup, 'merge');
    expect(plan.games?.map((g) => [g.id, g.rating])).toEqual([
      ['j', ''],
      ['f', 9],
      ['p', 8],
    ]);
    expect(plan.message).toBe('2 jogos novos e 1 atualizado. 2 notas de jogos não finalizados ficaram de fora.');
  });

  it('substituir: o mesmo, comparando com a coleção atual', () => {
    const plan = planImport(current, backup, 'replace');
    expect(plan.games?.map((g) => [g.id, g.rating])).toEqual([
      ['p', 8],
      ['j', ''],
      ['f', 9],
    ]);
    expect(plan.message).toBe('3 jogos importados. 2 notas de jogos não finalizados ficaram de fora.');
  });
});

// Testes do que o app guarda no navegador: mesmo formato e mesmas chaves do app atual.
import { describe, expect, it } from 'vitest';
import { normalizeGame } from '@/lib/model';
import { STORAGE_KEYS } from './config';
import {
  clearOfflineCopy,
  type KeyValueStorage,
  memoryStorage,
  readOfflineCopy,
  readPendingCovers,
  readStoredArray,
  saveOfflineCopy,
  stillPending,
  writePendingCovers,
} from './storage';

const game = normalizeGame({ id: 'a', title: 'Ico', platform: 'PlayStation 2' })!;

// Armazenamento que recusa tudo, como o Safari em modo privado antigo ou uma cota estourada.
const broken: KeyValueStorage = {
  getItem: () => {
    throw new Error('bloqueado');
  },
  setItem: () => {
    throw new Error('cheio');
  },
  removeItem: () => {
    throw new Error('bloqueado');
  },
};

describe('cópia offline', () => {
  it('grava e lê no formato do app atual', () => {
    const storage = memoryStorage();
    saveOfflineCopy(storage, 'user-1', [game], 123);
    expect(JSON.parse(storage.getItem(STORAGE_KEYS.offline)!)).toEqual({
      userId: 'user-1',
      games: [game],
      savedAt: 123,
    });
    expect(readOfflineCopy(storage)).toEqual({ userId: 'user-1', games: [game], savedAt: 123 });
    clearOfflineCopy(storage);
    expect(readOfflineCopy(storage)).toBeNull();
  });

  it('lê a cópia gravada pelo app atual (o JSON exato que js/offline.js grava)', () => {
    const storage = memoryStorage({
      [STORAGE_KEYS.offline]: '{"userId":"u","games":[{"id":"x","title":"Okami"}],"savedAt":1765000000000}',
    });
    expect(readOfflineCopy(storage)).toMatchObject({ userId: 'u', savedAt: 1765000000000, games: [{ id: 'x' }] });
  });

  it('conteúdo inválido ou corrompido vale como sem cópia', () => {
    expect(readOfflineCopy(memoryStorage({ [STORAGE_KEYS.offline]: '{quebrado' }))).toBeNull();
    expect(readOfflineCopy(memoryStorage({ [STORAGE_KEYS.offline]: '{"games":"não é lista"}' }))).toBeNull();
  });

  it('armazenamento bloqueado não derruba o app', () => {
    expect(() => saveOfflineCopy(broken, 'u', [game])).not.toThrow();
    expect(readOfflineCopy(broken)).toBeNull();
    expect(() => clearOfflineCopy(broken)).not.toThrow();
  });
});

describe('listas guardadas', () => {
  it('readStoredArray só aceita listas', () => {
    expect(readStoredArray(memoryStorage({ k: '[1,2]' }), 'k')).toEqual([1, 2]);
    expect(readStoredArray(memoryStorage({ k: '{}' }), 'k')).toBeNull();
    expect(readStoredArray(memoryStorage(), 'k')).toBeNull();
  });
});

describe('capas pendentes', () => {
  it('grava, lê e apaga a chave quando a lista fica vazia', () => {
    const storage = memoryStorage();
    writePendingCovers(storage, [{ id: 'a', title: 'Ico', platform: 'PlayStation 2' }]);
    expect(readPendingCovers(storage)).toEqual([{ id: 'a', title: 'Ico', platform: 'PlayStation 2' }]);
    writePendingCovers(storage, []);
    expect(storage.getItem(STORAGE_KEYS.pendingCovers)).toBeNull();
  });

  it('ignora itens sem id', () => {
    const storage = memoryStorage({ [STORAGE_KEYS.pendingCovers]: '[{"title":"sem id"},{"id":"b"},null]' });
    expect(readPendingCovers(storage)).toEqual([{ id: 'b', title: '', platform: '' }]);
  });

  it('stillPending: sai da lista quando ganha capa ou muda de título ou plataforma', () => {
    const snapshot = { id: 'a', title: 'Ico', platform: 'PlayStation 2' };
    expect(stillPending(game, snapshot, false)).toBe(true);
    expect(stillPending(game, snapshot, true)).toBe(false);
    expect(stillPending({ ...game, title: 'ICO HD' }, snapshot, false)).toBe(false);
    expect(stillPending(game, undefined, false)).toBe(true);
  });
});

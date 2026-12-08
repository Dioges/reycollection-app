// O que o app guarda no navegador além da sessão: a cópia offline da coleção, os jogos guardados antes de
// entrar numa conta, a coleção antiga (sem banco) e a lista de capas pendentes. Mesmas chaves e mesmo formato
// do app atual (js/offline.js, js/db.js, js/covers.js).
//
// As funções recebem o armazenamento como parâmetro em vez de usar localStorage direto: no app vai o
// localStorage (ou sessionStorage), nos testes vai um armazenamento em memória. Isso se chama injeção de
// dependência. Todas toleram armazenamento cheio, bloqueado ou com conteúdo corrompido: no pior caso o app
// segue funcionando sem a cópia.
import type { Game } from '@/lib/types';
import { STORAGE_KEYS } from './config';

// Só os três métodos usados. localStorage, sessionStorage e um Map adaptado servem.
export type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function readJson(storage: KeyValueStorage, key: string): unknown {
  try {
    const raw = storage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null; // armazenamento indisponível ou JSON corrompido: tratado como vazio
  }
}

function writeJson(storage: KeyValueStorage, key: string, value: unknown): void {
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Sem espaço ou bloqueado: o app segue, só sem esta cópia.
  }
}

export function removeKey(storage: KeyValueStorage, key: string): void {
  try {
    storage.removeItem(key);
  } catch {
    // Nada a remover.
  }
}

// Uma lista guardada (jogos ainda não normalizados), ou null se não houver uma lista válida.
export function readStoredArray(storage: KeyValueStorage, key: string): unknown[] | null {
  const value = readJson(storage, key);
  return Array.isArray(value) ? value : null;
}

export function writeStoredArray(storage: KeyValueStorage, key: string, list: unknown[]): void {
  writeJson(storage, key, list);
}

// --- Cópia offline: a última coleção lida ou gravada no banco, para abrir sem internet (só leitura).

export interface OfflineCopy {
  userId: string;
  games: unknown[]; // passa por normalizeGames ao abrir
  savedAt: number;
}

export function saveOfflineCopy(storage: KeyValueStorage, userId: string, games: Game[], now = Date.now()): void {
  writeJson(storage, STORAGE_KEYS.offline, { userId, games, savedAt: now } satisfies OfflineCopy);
}

export function readOfflineCopy(storage: KeyValueStorage): OfflineCopy | null {
  const copy = readJson(storage, STORAGE_KEYS.offline);
  if (!copy || typeof copy !== 'object') return null;
  const { userId, games, savedAt } = copy as Record<string, unknown>;
  if (!Array.isArray(games)) return null;
  return { userId: String(userId ?? ''), games, savedAt: Number(savedAt) || 0 };
}

export const clearOfflineCopy = (storage: KeyValueStorage) => removeKey(storage, STORAGE_KEYS.offline);

// --- Capas pendentes: jogos sem resultado claro na última busca de capas, com o título e a plataforma da época.
// Se o título ou a plataforma mudar, o jogo volta a ser pesquisado (stillPending).

export interface PendingCover {
  id: string;
  title: string;
  platform: string;
}

export function readPendingCovers(storage: KeyValueStorage): PendingCover[] {
  const list = readStoredArray(storage, STORAGE_KEYS.pendingCovers) ?? [];
  return list
    .filter((item): item is Record<string, unknown> => typeof (item as { id?: unknown })?.id === 'string')
    .map((item) => ({ id: item.id as string, title: String(item.title ?? ''), platform: String(item.platform ?? '') }));
}

// Lista vazia apaga a chave, como no app atual.
export function writePendingCovers(storage: KeyValueStorage, list: PendingCover[]): void {
  if (list.length) writeStoredArray(storage, STORAGE_KEYS.pendingCovers, list);
  else removeKey(storage, STORAGE_KEYS.pendingCovers);
}

// O jogo continua pendente se ainda não tem capa e não mudou de título nem de plataforma desde a busca.
export function stillPending(
  game: Pick<Game, 'id' | 'title' | 'platform'>,
  snapshot: PendingCover | undefined,
  hasCover: boolean,
): boolean {
  return !hasCover && (!snapshot || (snapshot.title === game.title && snapshot.platform === game.platform));
}

// Armazenamento em memória com a mesma interface, para testes (e como reserva se o navegador bloquear o real).
export function memoryStorage(
  initial: Record<string, string> = {},
): KeyValueStorage & { dump(): Record<string, string> } {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, String(value)),
    removeItem: (key) => void data.delete(key),
    dump: () => Object.fromEntries(data),
  };
}

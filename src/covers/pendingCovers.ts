// Jogos sem resultado claro na busca de capas, para a pessoa escolher. A lista fica guardada no navegador com o
// título e a plataforma da época: assim a próxima busca (mesmo depois de recarregar a página) não gasta pesquisas
// com eles; se o título ou a plataforma mudar, o jogo volta a ser pesquisado.
// Fica neste módulo (e não na janela) para valer entre uma abertura e outra da janela de capas.
import {
  type KeyValueStorage,
  type PendingCover,
  readPendingCovers,
  stillPending,
  writePendingCovers,
} from '@/data/storage';
import { hasCover } from '@/lib/model';
import type { Game, SearchResult } from '@/lib/types';

const storage = (): KeyValueStorage | null => {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null; // navegador bloqueou o armazenamento: a lista vale só até recarregar
  }
};

let snapshot: Map<string, PendingCover> | null = null;
// Jogos que entraram na lista por erro na pesquisa: não ficam guardados, a próxima busca tenta de novo.
const failed = new Set<string>();
// Opções de capa (com capa) já pesquisadas pelo nome, de todas as plataformas: id → resultados.
export const pendingOptions = new Map<string, SearchResult[]>();

function current(): Map<string, PendingCover> {
  if (!snapshot) {
    const store = storage();
    snapshot = new Map((store ? readPendingCovers(store) : []).map((item) => [item.id, item]));
  }
  return snapshot;
}

function save(): void {
  const store = storage();
  if (store)
    writePendingCovers(
      store,
      [...current().values()].filter((item) => !failed.has(item.id)),
    );
}

// Os jogos da lista que continuam sem capa e com o mesmo título e plataforma. Tira da lista os que não estão mais.
export function pendingGames(games: Game[]): Game[] {
  const byId = new Map(games.map((g) => [g.id, g]));
  const list = [...current().values()]
    .map((item) => byId.get(item.id))
    .filter((g): g is Game => Boolean(g && stillPending(g, current().get(g.id), hasCover(g))));
  if (list.length !== current().size) {
    snapshot = new Map(list.map((g) => [g.id, current().get(g.id)!]));
    save();
  }
  return list;
}

// Ids que a próxima busca deve pular: os da lista, menos os que entraram nela por erro.
export const skipIds = (games: Game[]) =>
  new Set(
    pendingGames(games)
      .filter((g) => !failed.has(g.id))
      .map((g) => g.id),
  );

// Começo de uma busca: os que entraram por erro saem da lista, para serem pesquisados de novo.
export function beginSearch(): void {
  for (const id of failed) {
    current().delete(id);
    pendingOptions.delete(id);
  }
  failed.clear();
  save();
}

// Acrescenta o que a busca não resolveu (com o título e a plataforma de agora).
export function addPending(games: Game[], ids: string[], failedIds: string[], options: Map<string, SearchResult[]>) {
  const byId = new Map(games.map((g) => [g.id, g]));
  for (const id of ids) {
    const g = byId.get(id);
    if (g && !current().has(id)) current().set(id, { id, title: g.title, platform: g.platform });
  }
  failedIds.forEach((id) => failed.add(id));
  options.forEach((list, id) => pendingOptions.set(id, list));
  save();
}

// "Pesquisar estes jogos de novo na próxima busca": esvazia a lista.
export function clearPending(): void {
  snapshot = new Map();
  failed.clear();
  pendingOptions.clear();
  save();
}

// Quantos da lista entraram por erro (para o texto da janela).
export const failedCount = () => failed.size;

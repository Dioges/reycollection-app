// Capas para usar sem internet. O service worker (vite.config.ts) guarda as capas que a tela pede, mas só as que
// a pessoa chegou a ver. Este módulo completa: depois de uma sincronização válida, baixa em segundo plano as
// capas da coleção que ainda faltam no cache, e apaga as que nenhum jogo usa mais (capa trocada, jogo excluído).
//
// O cache é o mesmo do service worker (rey-covers-v1, chave = endereço da capa), e todas as telas pedem o mesmo
// tamanho (coverUrl em src/lib/model.ts): uma cópia por capa. As funções recebem o cache e o fetch como
// parâmetros, para testar sem navegador.
import { coverSrc } from '@/lib/model';
import type { Game } from '@/lib/types';

export const COVER_CACHE = 'rey-covers-v1';
const IGDB_COVERS = 'https://images.igdb.com/igdb/image/upload/';
const CONCURRENCY = 3;
const MAX_ATTEMPTS = 2; // por capa e por sessão; a volta da conexão zera
const QUOTA_LIMIT = 0.8; // para de baixar quando o aparelho passa de 80% da cota do navegador

export type CoverCache = Pick<Cache, 'keys' | 'put' | 'delete'>;

export interface CoverProgress {
  done: number; // capas da coleção já guardadas
  total: number; // capas que a coleção usa
  downloading: boolean;
}

// As capas da IGDB que a coleção usa (jogos e desejos), sem repetir. As de outras fontes não entram: os
// servidores delas não liberam CORS, então não dá para guardar uma cópia útil (a tela mostra as iniciais).
export function wantedCovers(games: readonly Game[]): string[] {
  const urls = new Set<string>();
  for (const game of games) {
    const url = coverSrc({ coverImage: game.coverImage });
    if (url) urls.add(url);
  }
  return [...urls];
}

async function cachedUrls(cache: CoverCache): Promise<Set<string>> {
  return new Set((await cache.keys()).map((request) => request.url));
}

export interface SyncOptions {
  fetch: typeof fetch;
  download: boolean; // false: só conta o que há guardado (sem internet)
  shouldStop: () => boolean; // a conexão caiu ou a coleção mudou: para sem começar novas capas
  onProgress: (progress: CoverProgress) => void;
  attempts: Map<string, number>; // tentativas por capa (vive entre uma chamada e outra)
  usedShare?: () => Promise<number | null>; // fração da cota do navegador em uso (null: não se sabe)
}

// Deixa o cache igual à coleção: baixa as que faltam e, se a coleção não está vazia, apaga as que sobram.
export async function syncCovers(games: readonly Game[], cache: CoverCache, options: SyncOptions): Promise<void> {
  const wanted = wantedCovers(games);
  const have = await cachedUrls(cache);
  const report = (downloading: boolean) =>
    options.onProgress({ done: wanted.filter((url) => have.has(url)).length, total: wanted.length, downloading });

  const queue = wanted.filter((url) => !have.has(url) && (options.attempts.get(url) ?? 0) < MAX_ATTEMPTS);
  report(options.download && queue.length > 0);
  if (!options.download) return;

  let full = false;
  const worker = async () => {
    for (let url = queue.shift(); url && !full && !options.shouldStop(); url = queue.shift()) {
      if (((await options.usedShare?.()) ?? 0) > QUOTA_LIMIT) {
        full = true;
        return;
      }
      try {
        // Com CORS (a IGDB libera): a resposta guardada não é "opaca", que o navegador conta como vários MB.
        const response = await options.fetch(url, { mode: 'cors', credentials: 'omit' });
        if (response.status !== 200) throw new Error(`HTTP ${response.status}`);
        await cache.put(url, response);
        have.add(url);
        report(true);
      } catch (error) {
        options.attempts.set(url, (options.attempts.get(url) ?? 0) + 1);
        if (error instanceof DOMException && error.name === 'QuotaExceededError') full = true;
      }
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  report(false);

  // Limpeza: só com a coleção carregada (uma lista vazia por erro não pode esvaziar o cache) e só capas da IGDB.
  if (wanted.length && !options.shouldStop()) {
    const keep = new Set(wanted);
    for (const url of have) if (url.startsWith(IGDB_COVERS) && !keep.has(url)) await cache.delete(url);
  }
}

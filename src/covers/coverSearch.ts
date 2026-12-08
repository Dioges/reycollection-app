// Busca em lote das capas que faltam: pesquisa cada jogo sem capa (pelo título e pela plataforma), aplica sozinha a
// capa quando o título bate e junta os demais numa lista para a pessoa escolher. Sem tela e sem banco: quem chama
// passa as funções de pesquisa, de espera e de gravação, então os testes rodam sem esperar de verdade.
import { COVER_OPTIONS_LIMIT, IgdbError } from '@/data/igdb';
import { plural } from '@/lib/format';
import { type CoverFields, coverFields, hasCover, isImageId, pickCover } from '@/lib/model';
import { normalizeName } from '@/lib/platforms';
import type { Game, SearchResult } from '@/lib/types';

// Uma pesquisa a cada 3,2 s (até 19 por minuto), abaixo do limite de 20 por minuto da função igdb.
export const PACE_MS = 3200;
// Grava a cada 10 capas encontradas, para não regravar a coleção inteira a cada jogo.
const SAVE_EVERY = 10;
export const DAILY_LIMIT = 2000;
// Erro passageiro (IGDB fora do ar, conexão instável): tenta de novo uma vez depois de RETRY_MS. MAX_FAILURES
// jogos seguidos com erro param a busca.
const RETRY_MS = 5000;
const MAX_FAILURES = 3;
const IDS_PER_REQUEST = 500;

export type CoverUpdate = Partial<Pick<Game, 'coverImage' | 'coverUrl' | 'coverSource' | 'igdbId' | 'sources'>>;

export interface CoverSearchDeps {
  search: (title: string, platform: string, limit?: number) => Promise<SearchResult[]>;
  fetchCovers: (ids: number[]) => Promise<Record<string, string>>;
  save: (updates: Map<string, CoverUpdate>) => Promise<boolean>; // só preenche quem continua sem capa
  sleep: (ms: number) => Promise<void>; // termina antes se a pessoa pedir para parar
  stopped: () => boolean;
  now: () => number;
  pace?: number;
  retryDelay?: number;
}

export interface CoverProgress {
  done: number;
  total: number;
  found: number;
  pending: number; // jogos para escolher até agora (os de antes mais os desta busca)
  note: string; // aviso passageiro ("Limite por minuto atingido…"); vazio no andamento normal
}

export interface CoverSearchResult {
  done: number;
  total: number;
  found: number;
  pending: string[]; // ids sem resultado claro nesta busca
  failed: string[]; // ids que entraram na lista por erro na pesquisa (a próxima busca tenta de novo)
  options: Map<string, SearchResult[]>; // opções de capa já pesquisadas pelo nome (todas as plataformas)
  stopped: boolean;
  error: string; // vazio se terminou bem ou se a pessoa parou
}

// Filtro de plataforma para a função igdb, que aceita o nome no lugar do id.
export const platformFilter = (platform: string) =>
  !platform || platform === 'Outro' ? '' : `platform-name:${encodeURIComponent(platform)}`;

const withCover = (games: SearchResult[]) => games.filter(hasCover);

class Stopped extends Error {}
class Skippable extends Error {}

const time = (date: Date) =>
  date.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

const messageOf = (error: unknown) =>
  error instanceof Error && error.message ? error.message : 'Não foi possível acessar a IGDB.';

// Pesquisa um jogo, reagindo aos erros:
// - limite diário (429 com limit 'day'): para a busca, dizendo quando ela pode continuar;
// - limite por minuto (429): espera o minuto acabar e tenta de novo, até duas vezes;
// - sessão inválida (401/403): para a busca;
// - pesquisa recusada (400, ex.: título curto demais): o jogo vai para a lista, sem tentar de novo;
// - outros (IGDB fora do ar, conexão): tenta de novo uma vez; se falhar, o jogo vai para a lista.
export async function searchWithRetry(
  deps: CoverSearchDeps,
  title: string,
  platform: string,
  note: (text: string) => void,
  limit?: number,
): Promise<SearchResult[]> {
  let limitWaits = 0;
  let retried = false;
  for (;;) {
    try {
      return await deps.search(title, platform, limit);
    } catch (error) {
      if (deps.stopped()) throw new Stopped();
      const status = error instanceof IgdbError ? error.status : undefined;
      if (status === 429 && error instanceof IgdbError) {
        if (error.limit === 'day') {
          const reset = new Date(error.resetAt ?? '');
          throw new Error(
            Number.isNaN(reset.getTime())
              ? error.message
              : `Limite de ${DAILY_LIMIT.toLocaleString('pt-BR')} pesquisas por dia atingido. A busca pode continuar a partir de ${time(reset)}.`,
          );
        }
        if (limitWaits >= 2) throw error;
        limitWaits++;
        const untilReset = Date.parse(error.resetAt ?? '') - deps.now();
        const wait = Number.isFinite(untilReset) ? Math.min(61000, Math.max(2000, untilReset + 1000)) : 61000;
        note(`Limite de pesquisas por minuto atingido; continuando em ${Math.ceil(wait / 1000)} s…`);
        await deps.sleep(wait);
      } else if (status === 401 || status === 403) {
        throw error;
      } else if (status === 400 || retried) {
        throw new Skippable(messageOf(error));
      } else {
        retried = true;
        note('A pesquisa falhou; tentando de novo…');
        await deps.sleep(deps.retryDelay ?? RETRY_MS);
      }
      if (deps.stopped()) throw new Stopped();
    }
  }
}

// Resultados de um jogo: pela plataforma dele (para a capa aplicada sozinha ser a do jogo certo) e, se nada com
// capa aparecer, de novo só pelo nome, já com as opções de escolha (todas as plataformas).
async function searchFor(deps: CoverSearchDeps, game: Game, note: (text: string) => void) {
  const filter = platformFilter(game.platform);
  if (filter) {
    const games = await searchWithRetry(deps, game.title, filter, note);
    if (games.some(hasCover)) return { games, allPlatforms: false };
    await deps.sleep(deps.pace ?? PACE_MS);
    if (deps.stopped()) throw new Stopped();
  }
  return { games: await searchWithRetry(deps, game.title, '', note, COVER_OPTIONS_LIMIT), allPlatforms: true };
}

// Campos de capa a gravar (coverFields só devolve os que existem em Game).
const toUpdate = (fields: CoverFields): CoverUpdate => ({ ...fields }) as CoverUpdate;

// queue: os jogos sem capa a pesquisar (quem chama já tirou os da lista para escolher).
export async function runCoverSearch(
  queue: Game[],
  deps: CoverSearchDeps,
  onProgress: (progress: CoverProgress) => void,
  pendingBefore = 0,
): Promise<CoverSearchResult> {
  const pace = deps.pace ?? PACE_MS;
  const total = queue.length;
  const result: CoverSearchResult = {
    done: 0,
    total,
    found: 0,
    pending: [],
    failed: [],
    options: new Map(),
    stopped: false,
    error: '',
  };
  const updates = new Map<string, CoverUpdate>();
  const report = (note = '') =>
    onProgress({
      done: result.done,
      total,
      found: result.found,
      pending: pendingBefore + result.pending.length,
      note,
    });
  const flush = async () => {
    if (!updates.size) return true;
    const batch = new Map(updates);
    updates.clear();
    return deps.save(batch);
  };
  report();

  // Primeiro, os jogos já vinculados à IGDB: a capa vem pelo id, exata, numa pesquisa para até 500 jogos.
  // Se falhar (ou a função for antiga, sem essa ação), eles seguem pela pesquisa por título.
  let rest = queue;
  const ids = [...new Set(queue.map((g) => g.igdbId).filter((id): id is number => Boolean(id)))];
  if (ids.length) {
    report('Buscando as capas dos jogos já vinculados à IGDB…');
    const covers: Record<string, string> = {};
    for (let i = 0; i < ids.length && !deps.stopped(); i += IDS_PER_REQUEST) {
      try {
        Object.assign(covers, await deps.fetchCovers(ids.slice(i, i + IDS_PER_REQUEST)));
      } catch {
        break;
      }
      await deps.sleep(pace);
    }
    rest = queue.filter((g) => {
      const image = g.igdbId ? covers[g.igdbId] : undefined;
      if (!isImageId(image)) return true;
      updates.set(g.id, { coverImage: image });
      result.found++;
      result.done++;
      return false;
    });
    report();
  }

  // Cópias do mesmo jogo na mesma plataforma usam a mesma pesquisa.
  const searched = new Map<string, { games: SearchResult[]; allPlatforms: boolean }>();
  let failuresInRow = 0;
  for (const game of rest) {
    if (deps.stopped()) break;
    const key = `${normalizeName(game.title)}|${game.platform}`;
    if (!searched.has(key)) {
      const started = deps.now();
      let failure: unknown = null;
      try {
        searched.set(key, await searchFor(deps, game, (text) => report(text)));
        failuresInRow = 0;
      } catch (caught) {
        failure = caught;
      }
      if (failure instanceof Stopped) break;
      if (failure && (!(failure instanceof Skippable) || ++failuresInRow >= MAX_FAILURES)) {
        result.error = messageOf(failure);
        break;
      }
      if (result.done + 1 < total) await deps.sleep(pace - (deps.now() - started));
      if (failure) {
        // Erro só neste jogo: ele vai para a lista para escolher e a busca segue.
        result.failed.push(game.id);
        result.pending.push(game.id);
        result.done++;
        report();
        continue;
      }
    }
    const found = searched.get(key)!;
    const match = pickCover(game.title, found.games);
    if (match) {
      // Um jogo já vinculado à IGDB mantém o vínculo; só ganha a capa.
      updates.set(game.id, toUpdate(coverFields(match, game)));
      result.found++;
    } else {
      result.pending.push(game.id);
      // Só guarda as opções quando já são de todas as plataformas; senão, a escolha pesquisa pelo nome.
      if (found.allPlatforms) result.options.set(game.id, withCover(found.games));
    }
    result.done++;
    report();
    if (updates.size >= SAVE_EVERY && !(await flush())) {
      result.error = 'Não foi possível salvar as capas no banco.';
      break;
    }
  }
  if (!(await flush()) && !result.error) result.error = 'Não foi possível salvar as capas no banco.';
  result.stopped = deps.stopped();
  return result;
}

// Frase do resumo: "2 capas aplicadas; 1 jogo para escolher (1 por falha na pesquisa)."
export function coverSummary(found: number, pending: number, failed: number): string {
  return (
    plural(found, 'capa aplicada', 'capas aplicadas') +
    (pending ? `; ${plural(pending, 'jogo para escolher', 'jogos para escolher')}` : '') +
    (failed ? ` (${failed} por falha na pesquisa)` : '') +
    '.'
  );
}

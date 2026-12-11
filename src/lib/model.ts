// Regras de dados da coleção. Funções puras, sem DOM nem rede, para poderem ser testadas sem navegador.
import { canonicalPlatform, normalizeName } from './platforms';
import { type Game, type SearchResult, type SourceIds, type Status, STATUSES } from './types';

export { STATUSES };

// Cores das capas geradas (fundo, destaque, sombra).
export const palettes: readonly (readonly [string, string, string])[] = [
  ['#4e657a', '#b28f66', '#1d303e'],
  ['#63547f', '#c88b65', '#352c54'],
  ['#527877', '#cfb36a', '#253b3c'],
  ['#846050', '#d6a878', '#4c3530'],
  ['#566a9b', '#d6a85f', '#283453'],
  ['#766d58', '#d09d74', '#36362e'],
  ['#644f70', '#cf7e6c', '#382940'],
  ['#3c6f72', '#b9b46b', '#263d40'],
  ['#875c58', '#e3aa6d', '#4b3637'],
  ['#597c5b', '#d9c778', '#293b2d'],
  ['#536777', '#bc946e', '#303944'],
  ['#776044', '#d0ad63', '#44382b'],
];

const IMAGE_ID = /^[a-zA-Z0-9]+$/;
// "value is string": se der true, o TypeScript passa a tratar o valor como texto (um type guard).
export const isImageId = (value: unknown): value is string => IMAGE_ID.test(String(value ?? ''));
// Endereço de uma capa da IGDB. O app inteiro (cartões, detalhes e edição) usa o tamanho padrão, t_cover_big_2x
// (528×748, nítido em telas de alta densidade): assim há uma cópia só de cada capa no cache offline
// (src/covers/coverCache.ts). t_cover_small e outros só servem para miniaturas de resultados de pesquisa.
export const coverUrl = (imageId: string, size = 't_cover_big_2x') =>
  `https://images.igdb.com/igdb/image/upload/${size}/${imageId}.jpg`;

const isDate = (value: unknown): value is string => /^\d{4}-\d{2}-\d{2}$/.test(String(value ?? ''));

// Capa vinda de uma fonte que não é a IGDB (TheGamesDB, SteamGridDB...): endereço completo, só https.
export function isCoverUrl(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 500) return false;
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

// Nome de uma fonte de dados de jogos ("igdb", "tgdb", "sgdb"...).
const SOURCE_NAME = /^[a-z][a-z0-9-]{0,19}$/;
const SOURCE_ID = /^[\w.:-]{1,64}$/;
const MAX_SOURCES = 10;

// Ids do jogo em cada fonte ({ tgdb: 1234, sgdb: 10 }). O da IGDB continua em igdbId.
function normalizeSources(raw: unknown): SourceIds {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const entries = Object.entries(raw)
    .filter(
      (entry): entry is [string, string | number] =>
        SOURCE_NAME.test(entry[0]) &&
        (typeof entry[1] === 'number' || typeof entry[1] === 'string') &&
        SOURCE_ID.test(String(entry[1])),
    )
    .slice(0, MAX_SOURCES);
  return Object.fromEntries(entries);
}

// Qualquer coisa que possa ter capa: um jogo ou um resultado de pesquisa.
type WithCover = { coverImage?: string | null; coverUrl?: string | null };

// O jogo (ou resultado de pesquisa) tem capa: da IGDB (coverImage) ou de outra fonte (coverUrl).
export const hasCover = (g: WithCover | null | undefined): boolean =>
  isImageId(g?.coverImage) || isCoverUrl(g?.coverUrl);

// Nome de cada fonte para mostrar na tela.
export const SOURCE_LABELS: Record<string, string> = { igdb: 'IGDB', tgdb: 'TheGamesDB', sgdb: 'SteamGridDB' };
export const sourceLabel = (source?: string | null): string => (source && SOURCE_LABELS[source]) || source || 'IGDB';

// Endereço da capa de um jogo ou resultado: a da IGDB no tamanho pedido (size) ou o endereço da outra fonte,
// que tem um tamanho só. null quando não há capa.
export function coverSrc(g: WithCover | null | undefined, size?: string): string | null {
  if (isImageId(g?.coverImage)) return coverUrl(g.coverImage, size);
  return isCoverUrl(g?.coverUrl) ? g.coverUrl : null;
}

// Campos a gravar no jogo ao usar a capa de um resultado de pesquisa. Um resultado da IGDB (ou de uma função
// antiga, sem source) dá a capa e o vínculo igdbId, se o jogo ainda não tiver um. O de outra fonte dá coverUrl e
// guarda o id dele em sources (o id do TheGamesDB não é um id da IGDB). Uma capa sempre substitui a outra.
export type CoverFields =
  | { coverImage: string | null | undefined; coverUrl: null; coverSource: null; igdbId: number }
  | { coverImage: null; coverUrl: string | null | undefined; coverSource: string; sources: SourceIds; igdbId?: never };

export function coverFields(
  result: Pick<SearchResult, 'id' | 'source' | 'coverImage' | 'coverUrl'>,
  game: { igdbId?: number | null; sources?: SourceIds } | null = null,
): CoverFields {
  const source = result?.source || 'igdb';
  if (source === 'igdb') {
    return { coverImage: result.coverImage, coverUrl: null, coverSource: null, igdbId: game?.igdbId || result.id };
  }
  return {
    coverImage: null,
    coverUrl: result.coverUrl,
    coverSource: source,
    sources: { ...(game?.sources || {}), [source]: result.id },
  };
}

// Valida e normaliza um jogo vindo do banco, do localStorage antigo ou de um backup importado.
// raw é unknown: pode vir qualquer coisa, e cada campo é conferido antes de entrar no Game.
export function normalizeGame(input: unknown, index = 0): Game | null {
  if (!input || typeof input !== 'object') return null;
  const raw = input as Record<string, unknown>;
  const text = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
  const title = text(raw.title, 200);
  if (!title) return null;
  const rating = raw.rating === '' || raw.rating == null ? NaN : Number(raw.rating);
  const price = Number(raw.price);
  const cover = Number(raw.cover);
  const igdbId = Number(raw.igdbId);
  const coverImage = String(raw.coverImage ?? '');
  return {
    id: String(raw.id ?? '').trim() || `import-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 7)}`,
    title,
    // Nomes antigos ou da IGDB viram o nome da lista (ex.: "Sega Mega Drive/Genesis" → "Mega Drive/Genesis"),
    // para a mesma plataforma não aparecer duas vezes. A coleção é regravada assim na próxima alteração.
    platform: canonicalPlatform(text(raw.platform, 100)) || 'Outro',
    genre: text(raw.genre, 200),
    status: STATUSES.includes(raw.status as Status) ? (raw.status as Status) : 'Quero jogar',
    rating: Number.isFinite(rating) && rating >= 0 && rating <= 10 ? rating : '',
    price: Number.isFinite(price) && price >= 0 ? price : 0,
    date: isDate(raw.date) ? raw.date : '',
    // Data em que o jogo foi finalizado (só para o status Finalizado); jogos antigos não têm.
    finishedAt: raw.status === 'Finalizado' && isDate(raw.finishedAt) ? raw.finishedAt : '',
    notes: text(raw.notes, 500),
    wishlist: raw.wishlist === true || raw.wishlist === 'true',
    // Cópia digital (sem mídia física). Jogos antigos, sem o campo, contam como físicos.
    digital: raw.digital === true || raw.digital === 'true',
    addedAt: Number(raw.addedAt) || Date.now(),
    updatedAt: Number(raw.updatedAt) || 0,
    cover: Number.isInteger(cover) && cover >= 0 ? cover : index % palettes.length,
    igdbId: Number.isInteger(igdbId) && igdbId > 0 ? igdbId : null,
    coverImage: isImageId(coverImage) ? coverImage : null,
    // Capa de outra fonte; vale quando não há capa da IGDB. coverSource diz de qual fonte ela veio.
    coverUrl: isCoverUrl(raw.coverUrl) ? raw.coverUrl : null,
    coverSource:
      isCoverUrl(raw.coverUrl) && SOURCE_NAME.test(String(raw.coverSource ?? '')) ? String(raw.coverSource) : null,
    sources: normalizeSources(raw.sources),
  };
}

// Normaliza uma lista, descartando itens inválidos e ids repetidos (vence o primeiro).
export function normalizeGames(list: unknown): Game[] {
  if (!Array.isArray(list)) return [];
  const byId = new Map<string, Game>();
  list.forEach((raw, i) => {
    const game = normalizeGame(raw, i);
    if (game && !byId.has(game.id)) byId.set(game.id, game);
  });
  return [...byId.values()];
}

// O mínimo para comparar versões de um jogo: o id e os carimbos de tempo.
type Stamped = { id: string; updatedAt?: number; addedAt?: number };

export const gameStamp = (g: Stamped): number => Number(g.updatedAt) || Number(g.addedAt) || 0;

// Combina duas listas por id mantendo a versão mais recente; em empate vence a lista "preferred".
// <T extends Stamped>: funciona com qualquer tipo que tenha esses campos, e devolve o mesmo tipo.
export function mergeByNewest<T extends Stamped>(other: T[], preferred: T[]): T[] {
  const merged = new Map(other.map((g) => [g.id, g]));
  for (const g of preferred) {
    const current = merged.get(g.id);
    if (!current || gameStamp(g) >= gameStamp(current)) merged.set(g.id, g);
  }
  return [...merged.values()];
}

// Mescla um backup importado com a coleção atual sem apagar nada: jogos novos entram no início da lista
// e um jogo que já existe só é trocado se a versão do arquivo for mais recente.
// Devolve a lista nova e os ids adicionados e atualizados.
export function mergeImport<T extends Stamped>(
  current: T[],
  imported: T[],
): { games: T[]; added: string[]; updated: string[] } {
  const currentById = new Map(current.map((g) => [g.id, g]));
  const added: T[] = [];
  const updated = new Map<string, T>();
  for (const g of imported) {
    const existing = currentById.get(g.id);
    if (!existing) added.push(g);
    else if (gameStamp(g) > gameStamp(existing)) updated.set(g.id, g);
  }
  return {
    games: [...added, ...current.map((g) => updated.get(g.id) || g)],
    added: added.map((g) => g.id),
    updated: [...updated.keys()],
  };
}

// O que findDuplicate compara.
type Comparable = { id: string; title: string; platform: string; digital?: boolean; igdbId?: number | null };

// Outro jogo que parece o mesmo: mesma plataforma, mesma mídia (física ou digital) e mesmo id da IGDB ou
// mesmo título (ignorando acentos, caixa e pontuação). Devolve o primeiro encontrado ou null.
export function findDuplicate<T extends Comparable>(games: T[], candidate: Comparable): T | null {
  const title = normalizeName(candidate.title);
  return (
    games.find(
      (g) =>
        g.id !== candidate.id &&
        g.platform === candidate.platform &&
        Boolean(g.digital) === Boolean(candidate.digital) &&
        ((candidate.igdbId && g.igdbId === candidate.igdbId) || normalizeName(g.title) === title),
    ) || null
  );
}

// Só jogo finalizado recebe nota ou tem a nota mudada. Num jogo com outro status a nota antiga é guardada (e
// continua aparecendo), mas fica travada até ele voltar a ser finalizado. O banco confere a mesma regra
// (collections_check_ratings, em supabase/schema.sql), então o app aplica antes de gravar para não ser recusado.
export const canRate = (status: Status) => status === 'Finalizado';

// Aplica a regra a uma lista que vai ser gravada. previous: a lista como está no banco. Um jogo não finalizado fica
// com a nota que tinha em previous (sem nota, se é novo). Devolve a lista (a mesma, se nada mudou) e os ids dos
// jogos cuja nota foi desfeita.
export function enforceRatingRule(next: Game[], previous: Game[]): { games: Game[]; reverted: string[] } {
  const before = new Map(previous.map((g) => [g.id, g.rating]));
  const reverted: string[] = [];
  const games = next.map((g) => {
    if (canRate(g.status)) return g;
    const rating = before.get(g.id) ?? '';
    if (g.rating === rating) return g;
    reverted.push(g.id);
    return { ...g, rating };
  });
  return { games: reverted.length ? games : next, reverted };
}

// Reaplica as alterações locais pendentes sobre a versão mais nova do banco (gravada por outro dispositivo).
export function applyLocalChanges<T extends { id: string }>(
  remote: T[],
  local: T[],
  changed: ReadonlySet<string>,
  deleted: ReadonlySet<string>,
): T[] {
  const localById = new Map(local.map((g) => [g.id, g]));
  const remoteIds = new Set(remote.map((g) => g.id));
  const result = remote
    .filter((g) => !deleted.has(g.id))
    .map((g) => (changed.has(g.id) && localById.has(g.id) ? localById.get(g.id)! : g));
  for (const id of changed) {
    if (!remoteIds.has(id) && !deleted.has(id) && localById.has(id)) result.unshift(localById.get(id)!);
  }
  return result;
}

// Retrato dos jogos afetados por uma operação: o objeto (ou undefined) e a posição na lista.
export type Snapshot<T> = Map<string, { game: T | undefined; index: number }>;

export function captureGames<T extends { id: string }>(games: T[], ids: string[]): Snapshot<T> {
  return new Map(
    ids.map((id) => {
      const index = games.findIndex((g) => g.id === id);
      return [id, { game: index >= 0 ? games[index] : undefined, index }];
    }),
  );
}

// Desfaz uma operação que falhou ao gravar. Só reverte um jogo se ele ainda estiver exatamente como
// a operação o deixou; se foi alterado de novo depois, a alteração mais nova é preservada.
// Devolve a nova lista e os ids revertidos.
export function revertOperation<T extends { id: string }>(
  games: T[],
  before: Snapshot<T>,
  after: Snapshot<T>,
): { games: T[]; reverted: string[] } {
  const next = [...games];
  const reverted: string[] = [];
  for (const [id, { game: old, index: oldIndex }] of before) {
    const index = next.findIndex((g) => g.id === id);
    const current = index >= 0 ? next[index] : undefined;
    if (current !== after.get(id)?.game) continue;
    if (index >= 0 && old)
      next[index] = old; // edição: volta a versão anterior
    else if (index >= 0)
      next.splice(index, 1); // inclusão: remove o jogo novo
    else if (old) next.splice(Math.min(Math.max(oldIndex, 0), next.length), 0, old); // exclusão: devolve na mesma posição
    reverted.push(id);
  }
  return { games: next, reverted };
}

// Na importação de outro app, tira os jogos que a coleção já tem cadastrados por outro caminho (id diferente,
// mas mesmo título, plataforma e mídia). Jogos de uma importação anterior do mesmo app ("isSameSource")
// mantêm o id e são tratados por mergeImport; por isso não contam como repetidos.
export function skipRegistered<C extends Comparable, I extends Comparable>(
  current: C[],
  imported: I[],
  isSameSource: (g: C) => boolean,
): { games: I[]; skipped: I[] } {
  const currentIds = new Set(current.map((g) => g.id));
  const others = current.filter((g) => !isSameSource(g));
  const games: I[] = [];
  const skipped: I[] = [];
  for (const g of imported) (currentIds.has(g.id) || !findDuplicate(others, g) ? games : skipped).push(g);
  return { games, skipped };
}

// Chave para comparar o título da coleção com o da IGDB: ignora acentos, caixa, pontuação e um "The" inicial
// ("Legend of Zelda: Echoes of Wisdom", como vem do GameEye, = "The Legend of Zelda: Echoes of Wisdom").
const titleKey = (title: unknown) =>
  normalizeName(
    String(title ?? '')
      .trim()
      .replace(/^the\s+/i, ''),
  );

// Escolhe, entre os resultados da pesquisa, o jogo com o mesmo título e com capa. Devolve null quando não há um
// resultado claro; nesse caso a pessoa escolhe a capa no formulário. Jogos diferentes com o mesmo nome e capas
// diferentes (ex.: "Resident Evil 4" de 2005 e o remake de 2023) também não são um resultado claro.
//
// Sem nenhum título igual, tenta uma comparação mais tolerante (looseTitleMatch). Ela só vale como segunda opção,
// para não trocar um acerto exato ("Mega Man X") por um parecido ("Mega Man 10").
export function pickCover<T extends WithCover & { name: string }>(
  title: string,
  results: T[] | null | undefined,
): T | null {
  const withCover = (results || []).filter(hasCover);
  const key = titleKey(title);
  const unique = (matches: T[]) => (new Set(matches.map((r) => coverSrc(r))).size === 1 ? matches[0] : null);
  const exact = withCover.filter((r) => titleKey(r.name) === key);
  if (exact.length) return unique(exact);
  return unique(withCover.filter((r) => looseTitleMatch(title, r.name)));
}

// Algarismos romanos de II a XX, como palavra solta.
const ROMAN: Record<string, number> = {
  ii: 2,
  iii: 3,
  iv: 4,
  v: 5,
  vi: 6,
  vii: 7,
  viii: 8,
  ix: 9,
  x: 10,
  xi: 11,
  xii: 12,
  xiii: 13,
  xiv: 14,
  xv: 15,
  xvi: 16,
  xvii: 17,
  xviii: 18,
  xix: 19,
  xx: 20,
};
const looseKey = (title: unknown) =>
  titleKey(
    String(title ?? '')
      .replace(/&/g, ' and ')
      .replace(/\b[ivx]+\b/gi, (word) => String(ROMAN[word.toLowerCase()] ?? word)),
  );

// Comparação tolerante: algarismos romanos ou arábicos ("Final Fantasy 7" = "Final Fantasy VII"), "&" ou "and",
// e o nome da série encurtado antes do subtítulo ("Zelda: A Link Between Worlds" =
// "The Legend of Zelda: A Link Between Worlds": o subtítulo é igual e a série da IGDB termina com a do título).
// Edições ("Physical Edition", "GOTY") continuam diferentes do jogo base.
export function looseTitleMatch(title: string, name: string): boolean {
  if (looseKey(title) === looseKey(name)) return true;
  const split = (text: string): [string, string] | null => {
    const index = String(text ?? '').lastIndexOf(':');
    return index < 0 ? null : [looseKey(text.slice(0, index)), looseKey(text.slice(index + 1))];
  };
  const [ours, theirs] = [split(title), split(name)];
  return Boolean(
    ours && theirs && ours[0] && ours[1].length >= 4 && ours[1] === theirs[1] && theirs[0].endsWith(ours[0]),
  );
}

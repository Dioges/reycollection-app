// Regras do formulário de jogo, sem tela: valores iniciais de cada modo, preenchimento a partir de um resultado
// da pesquisa, o jogo montado para gravar e o aviso de jogo repetido. Funções puras, testadas em gameForm.test.ts.
import { joinWithinLimit } from '@/lib/format';
import { canRate, coverFields, findDuplicate, palettes, sourceLabel } from '@/lib/model';
import { formPlatformGroups, platformChoice } from '@/lib/platforms';
import type { Game, SearchResult, SourceIds, Status } from '@/lib/types';

// add: cadastro novo; edit: edição; buy: "Comprei!" de um desejo (registra a compra e leva para a coleção).
export type FormMode = 'add' | 'edit' | 'buy';

// Os campos como estão na tela (números ainda como texto, como os inputs devolvem).
export interface FormValues {
  title: string;
  platform: string;
  genre: string;
  status: Status;
  finishedAt: string;
  rating: string;
  price: string;
  date: string;
  notes: string;
  wishlist: boolean;
  digital: boolean;
}

// Capa e vínculos do jogo: mudam ao escolher um resultado da pesquisa ou remover a capa.
export interface CoverState {
  igdbId: number | null;
  coverImage: string | null;
  coverUrl: string | null;
  coverSource: string | null;
  sources: SourceIds;
}

export const NO_COVER: CoverState = { igdbId: null, coverImage: null, coverUrl: null, coverSource: null, sources: {} };

// Usa a capa de um resultado da busca de capas. Um jogo já vinculado à IGDB mantém o vínculo (a capa pode ser de
// outra edição); um sem vínculo passa a ter o do resultado da IGDB. Uma capa de outra fonte tira a da IGDB e guarda
// o id do jogo naquela fonte (coverFields).
export function withChosenCover(cover: CoverState, result: SearchResult): CoverState {
  const fields = coverFields(result, cover);
  if (fields.coverSource === null) {
    return {
      ...cover,
      igdbId: fields.igdbId,
      coverImage: fields.coverImage ?? null,
      coverUrl: null,
      coverSource: null,
    };
  }
  return {
    ...cover,
    coverImage: null,
    coverUrl: fields.coverUrl ?? null,
    coverSource: fields.coverSource,
    sources: fields.sources,
  };
}

// "2023 · PS5, PC · SteamGridDB, por Fulano": o que ajuda a escolher entre capas parecidas.
export function coverDetails(result: SearchResult): string {
  const year = result.first_release_date ? new Date(result.first_release_date * 1000).getUTCFullYear() : '';
  const credit = result.author ? `${sourceLabel(result.source)}, por ${result.author}` : sourceLabel(result.source);
  return [year, (result.platforms || []).join(', '), credit].filter(Boolean).join(' · ');
}

// Máscara da nota: só 0 a 10, com uma casa decimal ("8,5"). Devolve o valor guardado ("8.5"), ou o anterior se o
// que foi digitado não vale (letra, 11, duas casas...). Aceita vírgula ou ponto.
export function ratingFromInput(text: string, previous: string): string {
  const typed = text.trim().replaceAll(',', '.');
  if (typed === '') return '';
  if (!/^\d{1,2}(\.\d?)?$/.test(typed) || /^0\d/.test(typed)) return previous;
  return Number(typed) <= 10 ? typed : previous;
}
export const ratingDisplay = (value: string) => value.replace('.', ',');

// Máscara do preço em reais: os dígitos digitados entram pelos centavos ("1", "9", "9", "0" → R$ 19,90).
// Guarda o valor com ponto ("19.90"); vazio quando é zero. Até R$ 9.999.999,99.
export function priceFromInput(text: string): string {
  const cents = Number(text.replace(/\D/g, '').slice(0, 9));
  return cents ? (cents / 100).toFixed(2) : '';
}
export function priceDisplay(value: string): string {
  const number = Number(value);
  return number > 0 ? number.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '';
}

export function initialValues(game: Game | null, mode: FormMode, today: string, wishlist = false): FormValues {
  return {
    title: game?.title ?? '',
    platform: game?.platform ?? '',
    genre: game?.genre ?? '',
    status: game?.status ?? 'Quero jogar',
    finishedAt: game?.finishedAt ?? '',
    rating: game && game.rating !== '' ? String(game.rating) : '',
    // A compra começa com a data de hoje e o preço em branco (o do desejo era só uma referência).
    price: mode === 'buy' || !game?.price ? '' : String(game.price),
    date: mode === 'buy' ? today : game?.date || today,
    notes: game?.notes ?? '',
    wishlist: mode === 'buy' ? false : (game?.wishlist ?? wishlist),
    digital: game?.digital ?? false,
  };
}

export function initialCover(game: Game | null): CoverState {
  if (!game) return NO_COVER;
  const { igdbId, coverImage, coverUrl, coverSource, sources } = game;
  return { igdbId, coverImage, coverUrl, coverSource, sources: { ...sources } };
}

// Um jogo que você já tem (ou que acabou de comprar) não volta para a lista de desejos.
export const canToggleWishlist = (mode: FormMode, game: Game | null) =>
  mode === 'add' || (mode === 'edit' && Boolean(game?.wishlist));

// "Finalizado em" só existe com o status Finalizado. Ao escolher esse status, um campo vazio ganha a data de hoje.
export function withStatus(values: FormValues, status: Status, today: string): FormValues {
  return { ...values, status, finishedAt: status === 'Finalizado' ? values.finishedAt || today : values.finishedAt };
}

// Formulário preenchido com um resultado da pesquisa (da IGDB ou de outra fonte, se ela estiver fora do ar).
// preferredPlatform: a plataforma filtrada na pesquisa, se houver. platforms: as do jogo, para o select.
export function fromSearchResult(result: SearchResult, preferredPlatform: string, today: string, wishlist: boolean) {
  const choice = platformChoice(result.platforms ?? [], preferredPlatform);
  const fields = coverFields(result);
  const values: FormValues = {
    ...initialValues(null, 'add', today, wishlist),
    title: result.name ?? '',
    genre: joinWithinLimit(result.genres ?? [], 200),
    platform: choice.value,
    notes: result.summary ? `Resumo ${sourceLabel(result.source)}: ${result.summary}`.slice(0, 500) : '',
  };
  const cover: CoverState = {
    igdbId: fields.igdbId ?? null,
    coverImage: fields.coverImage ?? null,
    coverUrl: fields.coverUrl ?? null,
    coverSource: fields.coverSource,
    sources: 'sources' in fields ? fields.sources : {},
  };
  return { values, cover, platforms: choice.options };
}

// Grupos do select de plataforma: as plataformas do jogo escolhido (se forem várias) primeiro; uma plataforma fora
// da lista (nome antigo ou raro) entra em "Outras", para a edição não perder o valor.
export function platformGroups(value: string, gamePlatforms: string[] = []): [string, string[]][] {
  const groups = formPlatformGroups();
  const known = new Set([...gamePlatforms, ...groups.flatMap(([, names]) => names)]);
  if (value && !known.has(value)) {
    const [label, names] = groups[groups.length - 1];
    groups[groups.length - 1] = [label, [value, ...names]];
  }
  if (gamePlatforms.length > 1) groups.unshift(['Plataformas deste jogo', gamePlatforms]);
  return groups;
}

export const newGameId = (now: number, random: number) => `game-${now}-${random.toString(36).slice(2, 7)}`;

// O jogo a gravar. old: o jogo em edição (ou o desejo comprado).
export function buildGame(
  values: FormValues,
  cover: CoverState,
  old: Game | null,
  now: number,
  random: () => number = Math.random,
): Game {
  const wishlist = values.wishlist;
  // Ao sair da lista de desejos, o jogo conta como adicionado agora (aparece nos recentes).
  const leftWishlist = Boolean(old?.wishlist) && !wishlist;
  return {
    id: old?.id ?? newGameId(now, random()),
    title: values.title.trim(),
    platform: values.platform,
    genre: values.genre.trim(),
    status: values.status,
    // Nota só em jogo finalizado: com outro status, fica a que já estava guardada (canRate, em model.ts).
    rating: !canRate(values.status) ? (old?.rating ?? '') : values.rating.trim() === '' ? '' : Number(values.rating),
    price: Number(values.price) || 0,
    date: values.date,
    finishedAt: values.status === 'Finalizado' ? values.finishedAt : '',
    notes: values.notes.trim(),
    wishlist,
    digital: values.digital,
    addedAt: old && !leftWishlist ? old.addedAt || now : now,
    updatedAt: now,
    cover: old?.cover ?? Math.floor(random() * palettes.length),
    ...cover,
  };
}

// Outro jogo igual (mesma plataforma e mídia, mesmo título ou id da IGDB), para avisar antes de gravar. Na edição,
// só se título, plataforma ou mídia mudaram: senão, salvar uma nota não pode reclamar de um repetido antigo.
export function duplicateOf(games: Game[], game: Game, old: Game | null): Game | null {
  if (old && old.title === game.title && old.platform === game.platform && old.digital === game.digital) return null;
  return findDuplicate(games, game);
}

export function duplicateMessage(duplicate: Game, mode: FormMode): string {
  const where = duplicate.wishlist ? 'na sua lista de desejos' : 'na sua coleção';
  const media = duplicate.digital ? ', digital' : '';
  const again = mode === 'add' ? 'Adicionar mesmo assim' : 'Salvar mesmo assim';
  return `Você já tem “${duplicate.title}” (${duplicate.platform}${media}) ${where}. Use “${again}” se quiser as duas cópias.`;
}

// A chave do que foi confirmado: trocar título, plataforma ou mídia pede confirmar de novo.
export const duplicateKey = (game: Pick<Game, 'title' | 'platform' | 'digital'>) =>
  `${game.title}\n${game.platform}\n${game.digital}`;

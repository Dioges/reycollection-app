// Backup da coleção em JSON e importação de um arquivo: backup da Collection Era ou CSV exportado pelo GameEye.
// Só lógica (sem tela e sem banco), para dar para testar cada caso.
import { BRAND } from './brand';
import { plural } from './format';
import { gameEyeToGames, isGameEyeCsv } from './gameye';
import { enforceRatingRule, mergeImport, normalizeGames, skipRegistered } from './model';
import type { Game } from './types';

// O arquivo de backup: o formato que a importação lê de volta.
export function backupJson(games: Game[], now: Date = new Date()): string {
  return JSON.stringify({ app: BRAND.name, version: 1, exportedAt: now.toISOString(), games }, null, 2);
}

export const backupFileName = (today: string) => `collection-era-${today}.json`;

// O que um arquivo trouxe: os jogos válidos, de onde vieram ('GameEye' ou '' para backup) e o que foi ignorado.
export interface ImportFile {
  games: Game[];
  source: '' | 'GameEye';
  ignored: string[]; // frases como "1 item inválido ignorado"
}

const isFromGameEye = (game: Game) => game.id.startsWith('gameeye-');

// Lê o texto do arquivo escolhido. Aceita o backup exportado ({ games: [...] }), uma lista pura de jogos ou o CSV
// do GameEye. Devolve { error } quando não é nenhum deles.
export function readImportFile(text: string): ImportFile | { error: string } {
  if (isGameEyeCsv(text)) {
    const result = gameEyeToGames(text) ?? { games: [], notGames: 0, invalid: 0 };
    const games = normalizeGames(result.games);
    const invalid = result.invalid + result.games.length - games.length;
    const ignored = [
      result.notGames > 0 &&
        plural(result.notGames, 'console ou acessório ignorado', 'consoles e acessórios ignorados'),
      invalid > 0 && plural(invalid, 'linha inválida ignorada', 'linhas inválidas ignoradas'),
    ].filter((note): note is string => Boolean(note));
    return { games, source: 'GameEye', ignored };
  }
  let items: unknown[];
  try {
    const data: unknown = JSON.parse(text);
    const list = Array.isArray(data) ? data : (data as { games?: unknown } | null)?.games;
    if (!Array.isArray(list)) throw new Error('sem lista de jogos');
    items = list;
  } catch {
    return { error: 'Arquivo inválido. Use um backup JSON da Collection Era ou o CSV exportado pelo GameEye.' };
  }
  const games = normalizeGames(items);
  const skipped = items.length - games.length;
  return {
    games,
    source: '',
    ignored: skipped > 0 ? [plural(skipped, 'item inválido ignorado', 'itens inválidos ignorados')] : [],
  };
}

// Texto da pergunta "Como importar?".
export function importQuestion(file: ImportFile, currentCount: number): string {
  const from = file.source ? ` do ${file.source}` : '';
  const ignored = file.ignored.length ? ` (${file.ignored.join('; ')})` : '';
  return (
    `O arquivo${from} tem ${plural(file.games.length, 'jogo', 'jogos')}${ignored}. ` +
    `Sua coleção atual tem ${currentCount}, contando a lista de desejos.` +
    (file.source
      ? ' Ao mesclar, os jogos que você já cadastrou com o mesmo título, plataforma e mídia são pulados.'
      : '')
  );
}

export type ImportMode = 'merge' | 'replace';

// O resultado de importar: a lista nova, o que gravar e a frase do aviso. Sem lista (games null): nada a gravar.
export interface ImportPlan {
  games: Game[] | null;
  changed: string[];
  replace: boolean;
  message: string;
}

// Planeja a importação sem gravar nada. merge: junta sem apagar (do GameEye, pula o que já foi cadastrado à mão);
// replace: a coleção fica igual ao arquivo.
export function planImport(current: Game[], file: ImportFile, mode: ImportMode): ImportPlan {
  const from = file.source ? ` do ${file.source}` : '';
  // Nota só em jogo finalizado (enforceRatingRule): um jogo do arquivo com nota e outro status entra sem ela, ou
  // com a que já tinha na coleção. O arquivo continua com a nota.
  const rated = enforceRatingRule(file.games, current);
  // Quantas notas ficaram de fora entre os jogos que entram de fato (ids).
  const dropped = (ids: string[]) => {
    const count = rated.reverted.filter((id) => ids.includes(id)).length;
    return count
      ? [plural(count, 'nota de jogo não finalizado ficou de fora', 'notas de jogos não finalizados ficaram de fora')]
      : [];
  };
  if (mode === 'replace') {
    const notes = [...file.ignored, ...dropped(rated.games.map((g) => g.id))];
    const extra = notes.length ? ` ${notes.join('; ')}.` : '';
    return {
      games: rated.games,
      changed: [],
      replace: true,
      message: `${plural(file.games.length, 'jogo importado', 'jogos importados')}${from}.${extra}`,
    };
  }
  const { games, skipped } = file.source
    ? skipRegistered(current, rated.games, isFromGameEye)
    : { games: rated.games, skipped: [] };
  const result = mergeImport(current, games);
  const notes = [
    ...(skipped.length ? [plural(skipped.length, 'jogo já cadastrado pulado', 'jogos já cadastrados pulados')] : []),
    ...file.ignored,
    ...dropped([...result.added, ...result.updated]),
  ];
  const extra = notes.length ? ` ${notes.join('; ')}.` : '';
  if (!result.added.length && !result.updated.length) {
    return {
      games: null,
      changed: [],
      replace: false,
      message: `Nada a importar: a coleção já tem todos os jogos do arquivo, nas versões mais recentes.${extra}`,
    };
  }
  return {
    games: result.games,
    changed: [...result.added, ...result.updated],
    replace: false,
    message: `${plural(result.added.length, 'jogo novo', 'jogos novos')} e ${plural(result.updated.length, 'atualizado', 'atualizados')}${from}.${extra}`,
  };
}

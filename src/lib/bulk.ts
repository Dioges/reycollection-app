// Seleção de vários jogos da coleção para trocar a plataforma de todos de uma vez (ex.: arrumar nomes que vieram
// diferentes de uma importação). Só lógica, sem tela.
import { formPlatformGroups } from './platforms';
import type { Game } from './types';

// Opções da nova plataforma: as do formulário e, num grupo próprio no topo, as da coleção que não estão nelas
// (para juntar jogos num nome que já existe).
export function bulkPlatformGroups(games: Game[]): [string, string[]][] {
  const groups = formPlatformGroups();
  const known = new Set(groups.flatMap(([, names]) => names));
  const extra = [...new Set(games.map((g) => g.platform).filter((name) => name && !known.has(name)))].sort((a, b) =>
    a.localeCompare(b, 'pt-BR'),
  );
  return extra.length ? [['Da sua coleção', extra], ...groups] : groups;
}

// "Selecionar todos": marca todos os visíveis ou, se já estão todos marcados, desmarca eles.
// Jogos selecionados que os filtros escondem continuam como estão.
export function toggleAll(selected: ReadonlySet<string>, visibleIds: string[]): Set<string> {
  const next = new Set(selected);
  const all = allSelected(selected, visibleIds);
  for (const id of visibleIds) {
    if (all) next.delete(id);
    else next.add(id);
  }
  return next;
}

export const allSelected = (selected: ReadonlySet<string>, visibleIds: string[]) =>
  visibleIds.length > 0 && visibleIds.every((id) => selected.has(id));

// Grava a plataforma de cada jogo (platforms: id → plataforma). Só muda e marca como alterado quem estava diferente.
export function setPlatforms(
  games: Game[],
  platforms: ReadonlyMap<string, string>,
  now: number,
): { games: Game[]; changed: string[] } {
  const changed = games.filter((g) => platforms.has(g.id) && g.platform !== platforms.get(g.id)).map((g) => g.id);
  const ids = new Set(changed);
  return {
    games: games.map((g) => (ids.has(g.id) ? { ...g, platform: platforms.get(g.id)!, updatedAt: now } : g)),
    changed,
  };
}

// Para o Desfazer: a plataforma anterior de cada jogo que ainda está na nova (um jogo editado depois fica como está).
export function platformsToRestore(
  games: Game[],
  previous: ReadonlyMap<string, string>,
  platform: string,
): Map<string, string> {
  const current = new Map(games.map((g) => [g.id, g.platform]));
  return new Map([...previous].filter(([id]) => current.get(id) === platform));
}

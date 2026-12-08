// Estatísticas da coleção (painel "Seus números" da visão geral). Funções puras.
import type { Game } from './types';

export const NO_DATE = 'Sem data';

// Só os campos que as estatísticas usam: dá para passar um Game ou um objeto parcial (como nos testes).
export type StatsGame = Pick<
  Game,
  'wishlist' | 'digital' | 'price' | 'rating' | 'status' | 'date' | 'finishedAt' | 'platform'
>;
export type Group = { key: string; total: number; count: number };

const yearOf = (date: string) => (date ? date.slice(0, 4) : NO_DATE);

// Agrupa por chave somando valor e contagem.
function groupBy(
  list: StatsGame[],
  keyOf: (g: StatsGame) => string,
  valueOf: (g: StatsGame) => number = () => 0,
): Group[] {
  const groups = new Map<string, Group>();
  list.forEach((g) => {
    const key = keyOf(g);
    const group = groups.get(key) || { key, total: 0, count: 0 };
    group.total += valueOf(g);
    group.count += 1;
    groups.set(key, group);
  });
  return [...groups.values()];
}

// Anos do mais recente para o mais antigo; "Sem data" por último.
// (Number(...) porque o TypeScript não deixa subtrair booleanos, que o JavaScript converte em 0 e 1.)
const byYearDesc = (a: Group, b: Group) =>
  Number(a.key === NO_DATE) - Number(b.key === NO_DATE) || b.key.localeCompare(a.key);
const price = (g: StatsGame) => Number(g.price) || 0;

// Meses até zerar a fila no ritmo dado (jogos finalizados por ano); null sem ritmo.
export function monthsToClear(queue: number, finishedPerYear: number): number | null {
  if (!queue) return 0;
  if (!finishedPerYear) return null;
  return Math.ceil((queue / finishedPerYear) * 12);
}

// "cerca de 1 mês", "cerca de 5 meses", "cerca de 1 ano e 2 meses", "cerca de 3 anos".
export function describeMonths(months: number): string {
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const part = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  const text = [years && part(years, 'ano', 'anos'), rest && part(rest, 'mês', 'meses')].filter(Boolean).join(' e ');
  return `cerca de ${text}`;
}

// today: data de hoje (AAAA-MM-DD), para o ritmo dos últimos 12 meses.
export function collectionStats(games: StatsGame[], today: string) {
  const owned = games.filter((g) => !g.wishlist);
  const paid = owned.filter((g) => price(g) > 0);
  const finished = owned.filter((g) => g.status === 'Finalizado');
  const rated = owned.filter((g) => g.rating !== '' && g.rating != null);
  const yearAgo = `${Number(today.slice(0, 4)) - 1}${today.slice(4)}`;
  const finishedLastYear = finished.filter(
    (g) => g.finishedAt && g.finishedAt > yearAgo && g.finishedAt <= today,
  ).length;
  const queue = owned.filter((g) => g.status === 'Quero jogar').length;

  return {
    spendingByYear: groupBy(paid, (g) => yearOf(g.date), price).sort(byYearDesc),
    spendingByPlatform: groupBy(paid, (g) => g.platform, price).sort(
      (a, b) => b.total - a.total || a.key.localeCompare(b.key, 'pt-BR'),
    ),
    finishedByYear: groupBy(finished, (g) => yearOf(g.finishedAt)).sort(byYearDesc),
    rating: {
      count: rated.length,
      average: rated.length ? rated.reduce((sum, g) => sum + Number(g.rating), 0) / rated.length : null,
    },
    media: {
      physical: owned.filter((g) => !g.digital).length,
      digital: owned.filter((g) => g.digital).length,
    },
    backlog: {
      queue,
      paused: owned.filter((g) => g.status === 'Pausado').length,
      finishedLastYear,
      months: monthsToClear(queue, finishedLastYear),
    },
  };
}

// O tipo do retorno, tirado da própria função (ReturnType): muda sozinho se a função mudar.
export type CollectionStats = ReturnType<typeof collectionStats>;

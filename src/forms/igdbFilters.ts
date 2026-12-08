// Filtros da pesquisa: plataformas por geração (a lista fixa do app) e gêneros em português. A função igdb aceita
// o nome no lugar do id ("platform-name:...", "genre-name:..."), então não é preciso carregar a lista da IGDB antes.
import { PLATFORM_GROUPS } from '@/lib/platforms';

// [rótulo em português, tipo na IGDB (genre ou theme), nome na IGDB]
const GENRES: readonly (readonly [string, 'genre' | 'theme', string])[] = [
  ['Ação', 'theme', 'Action'],
  ['Aventura', 'genre', 'Adventure'],
  ['Luta', 'genre', 'Fighting'],
  ['Tiro', 'genre', 'Shooter'],
  ['Plataforma', 'genre', 'Platform'],
  ['Quebra-cabeça', 'genre', 'Puzzle'],
  ['Corrida', 'genre', 'Racing'],
  ['RPG', 'genre', 'Role-playing (RPG)'],
  ['Simulação', 'genre', 'Simulator'],
  ['Esportes', 'genre', 'Sport'],
  ['Estratégia', 'genre', 'Strategy'],
  ['Estratégia em tempo real', 'genre', 'Real Time Strategy (RTS)'],
  ['Estratégia por turnos', 'genre', 'Turn-based strategy (TBS)'],
  ['Tático', 'genre', 'Tactical'],
  ['Música', 'genre', 'Music'],
  ['Arcade', 'genre', 'Arcade'],
  ['Visual novel', 'genre', 'Visual Novel'],
  ['Cartas e tabuleiro', 'genre', 'Card & Board Game'],
  ['Point-and-click', 'genre', 'Point-and-click'],
  ['Hack and slash / Beat ’em up', 'genre', "Hack and slash/Beat 'em up"],
  ['Indie', 'genre', 'Indie'],
  ['Quiz e trivia', 'genre', 'Quiz/Trivia'],
  ['Pinball', 'genre', 'Pinball'],
  ['Terror', 'theme', 'Horror'],
  ['Sobrevivência', 'theme', 'Survival'],
  ['Mundo aberto', 'theme', 'Open world'],
  ['Sandbox', 'theme', 'Sandbox'],
];

export interface FilterOption {
  value: string; // o que vai para a função igdb
  label: string;
  platform?: string; // o nome da plataforma no app (para já escolher no formulário)
}

// Da geração mais nova para a mais antiga, como no formulário.
export const PLATFORM_FILTERS: [string, FilterOption[]][] = PLATFORM_GROUPS.map(
  ([label, systems]): [string, FilterOption[]] => [
    label,
    systems.map(([name]) => ({ value: `platform-name:${encodeURIComponent(name)}`, label: name, platform: name })),
  ],
).reverse();

export const GENRE_FILTERS: FilterOption[] = GENRES.map(([label, type, name]) => ({
  value: `${type}-name:${encodeURIComponent(name)}`,
  label,
}));

export const platformOfFilter = (value: string) =>
  PLATFORM_FILTERS.flatMap(([, options]) => options).find((o) => o.value === value)?.platform ?? '';

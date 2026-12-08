// Tipos dos dados do app. São o "contrato" do formato gravado no banco (coluna collections.games, jsonb):
// o app novo lê e grava exatamente os mesmos campos que o app atual.

export const STATUSES = ['Quero jogar', 'Jogando', 'Finalizado', 'Pausado'] as const;
// 'Quero jogar' | 'Jogando' | 'Finalizado' | 'Pausado', derivado da lista acima (uma fonte só da verdade).
export type Status = (typeof STATUSES)[number];

// Ids do jogo em outras fontes ({ tgdb: 53, sgdb: 10 }). O da IGDB fica em igdbId.
export type SourceIds = Record<string, string | number>;

// Um jogo da coleção ou da lista de desejos, já normalizado (normalizeGame em model.ts).
export interface Game {
  id: string;
  title: string;
  platform: string;
  genre: string;
  status: Status;
  rating: number | ''; // '' = sem nota
  price: number;
  date: string; // AAAA-MM-DD ou ''
  finishedAt: string; // AAAA-MM-DD ou '' (só com status Finalizado)
  notes: string;
  wishlist: boolean;
  digital: boolean;
  addedAt: number; // milissegundos desde 1970
  updatedAt: number;
  cover: number; // índice da paleta da capa gerada
  igdbId: number | null;
  coverImage: string | null; // id da imagem na IGDB
  coverUrl: string | null; // capa de outra fonte (https)
  coverSource: string | null; // fonte da coverUrl ("tgdb", "sgdb"...)
  sources: SourceIds;
}

// Jogo encontrado na pesquisa (resposta da Edge Function igdb). Só id e name são garantidos.
export interface SearchResult {
  id: number;
  name: string;
  first_release_date?: number | null;
  genres?: string[];
  platforms?: string[];
  coverImage?: string | null;
  coverUrl?: string | null;
  summary?: string;
  source?: string; // "igdb" quando ausente (função antiga)
  author?: string;
}

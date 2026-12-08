// Primeiro passo do cadastro: pesquisar o jogo no catálogo da IGDB e usar um resultado para preencher o formulário.
// Também dá para pular a pesquisa e preencher à mão.
import { type FormEvent, type RefObject, useRef, useState } from 'react';
import { databaseError } from '@/data/collectionStore';
import { searchGames } from '@/data/igdb';
import { useCollectionStore } from '@/data/useCollection';
import { coverSrc } from '@/lib/model';
import type { SearchResult } from '@/lib/types';
import { GENRE_FILTERS, PLATFORM_FILTERS, platformOfFilter } from './igdbFilters';
import { BUTTON, BUTTON_PRIMARY, INPUT } from './styles';

export function IgdbSearch({
  onUse,
  onManual,
  autoFocusRef,
}: {
  onUse: (result: SearchResult, platform: string) => void; // platform: a filtrada na pesquisa
  onManual: () => void;
  autoFocusRef: RefObject<HTMLInputElement | null>;
}) {
  const store = useCollectionStore();
  const [query, setQuery] = useState('');
  const [platform, setPlatform] = useState('');
  const [genre, setGenre] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('A pesquisa usa o catálogo da IGDB.');
  const [results, setResults] = useState<SearchResult[] | null>(null);
  // Só vale a resposta da pesquisa mais recente (uma antiga pode chegar depois).
  const sequence = useRef(0);

  async function search(event: FormEvent) {
    event.preventDefault();
    const q = query.trim();
    if (q.length < 2) {
      setMessage('Digite pelo menos 2 caracteres para pesquisar.');
      return;
    }
    const current = ++sequence.current;
    setBusy(true);
    setResults(null);
    setMessage('Pesquisando no catálogo da IGDB…');
    try {
      const games = await searchGames(store.client, q, platform, genre);
      if (current !== sequence.current) return;
      setResults(games);
      setMessage(
        games.length
          ? `${games.length} ${games.length === 1 ? 'resultado' : 'resultados'}.`
          : 'Nenhum jogo encontrado. Confira o nome ou tente outro termo.',
      );
    } catch (error) {
      if (current !== sequence.current) return;
      const text = databaseError(error);
      setMessage(text.includes('Failed to fetch') ? 'Não foi possível conectar ao serviço da IGDB.' : text);
    } finally {
      if (current === sequence.current) setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={search} role="search" aria-label="Pesquisar jogo na IGDB" className="flex flex-col gap-2.5">
        <div className="flex gap-2">
          <input
            ref={autoFocusRef}
            type="search"
            aria-label="Nome do jogo"
            placeholder="Nome do jogo"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            maxLength={100}
            className={`${INPUT} min-w-0 flex-1`}
          />
          <button type="submit" disabled={busy} className={BUTTON_PRIMARY}>
            Pesquisar
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <select
            aria-label="Filtrar por plataforma"
            value={platform}
            onChange={(e) => setPlatform(e.target.value)}
            className={INPUT}
          >
            <option value="">Todas as plataformas</option>
            {PLATFORM_FILTERS.map(([label, options]) => (
              <optgroup key={label} label={label}>
                {options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          <select
            aria-label="Filtrar por gênero"
            value={genre}
            onChange={(e) => setGenre(e.target.value)}
            className={INPUT}
          >
            <option value="">Todos os gêneros</option>
            {GENRE_FILTERS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      </form>

      <p role="status" className="text-[13px] text-muted">
        {message}
      </p>

      {results && results.length > 0 && (
        <ul aria-label="Resultados da pesquisa" className="flex flex-col gap-2">
          {results.map((game) => {
            const src = coverSrc(game, 't_cover_small');
            const year = game.first_release_date ? new Date(game.first_release_date * 1000).getUTCFullYear() : '';
            const details = [year, (game.platforms ?? []).join(', ')].filter(Boolean).join(' · ');
            return (
              <li
                key={`${game.source ?? 'igdb'}-${game.id}`}
                className="flex items-center gap-3 rounded-xl border border-line p-2"
              >
                {src ? (
                  <img src={src} alt="" loading="lazy" className="h-[60px] w-[45px] shrink-0 rounded-md object-cover" />
                ) : (
                  <span aria-hidden="true" className="h-[60px] w-[45px] shrink-0 rounded-md bg-line" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{game.name}</p>
                  <p className="line-clamp-2 text-xs text-muted">{details || 'Plataforma não informada'}</p>
                  {game.genres?.length ? <p className="truncate text-xs text-muted">{game.genres.join(', ')}</p> : null}
                </div>
                <button
                  type="button"
                  aria-label={`Usar ${game.name}`}
                  onClick={() => onUse(game, platformOfFilter(platform))}
                  className={`${BUTTON} shrink-0`}
                >
                  Usar
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <button
        type="button"
        onClick={onManual}
        className="self-start py-2 text-[13px] text-muted underline hover:text-ink"
      >
        Preencher sem pesquisar
      </button>
    </div>
  );
}

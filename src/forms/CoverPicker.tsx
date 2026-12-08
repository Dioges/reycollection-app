// Capa no formulário: a prévia, "Buscar capa" (ou "Trocar capa") e "Remover capa". A busca é só pelo nome, em
// todas as plataformas (a capa é do jogo; a da plataforma da coleção pode não existir): na IGDB e, se ela não
// tiver nenhuma, no TheGamesDB. "Mais opções" acrescenta as da SteamGridDB, só por esse clique (os termos dela não
// permitem uso automatizado). A capa escolhida só é gravada ao salvar o formulário.
import { type KeyboardEvent, type RefObject, useEffect, useRef, useState } from 'react';
import { databaseError } from '@/data/collectionStore';
import { fetchMoreCoverOptions, IgdbError, searchCoverOptions } from '@/data/igdb';
import { useCollectionStore } from '@/data/useCollection';
import { coverSrc, hasCover, sourceLabel } from '@/lib/model';
import type { SearchResult } from '@/lib/types';
import { coverDetails, type CoverState, withChosenCover } from './gameForm';
import { BUTTON, INPUT } from './styles';

interface Props {
  title: string; // o título no formulário agora
  cover: CoverState;
  onChange: (cover: CoverState) => void;
  titleRef: RefObject<HTMLInputElement | null>; // recebe o foco se a busca começar sem título
  autoSearch?: boolean; // já abre buscando (pedido pela lista de jogos sem capa clara)
}

const withCover = (games: SearchResult[]) => games.filter(hasCover);

export function CoverPicker({ title, cover, onChange, titleRef, autoSearch = false }: Props) {
  const store = useCollectionStore();
  const [results, setResults] = useState<SearchResult[] | null>(null); // null: opções fechadas
  const [term, setTerm] = useState('');
  const [moreLoaded, setMoreLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const termRef = useRef<HTMLInputElement>(null);
  // Só vale a resposta da busca mais recente (uma antiga pode chegar depois, ou depois de escolher a capa).
  const sequence = useRef(0);

  const src = coverSrc(cover, 't_cover_small_2x');
  const from = hasCover({ coverImage: cover.coverImage }) ? 'IGDB' : sourceLabel(cover.coverSource);

  const close = () => {
    sequence.current++;
    setResults(null);
    setMoreLoaded(false);
    setBusy(false);
  };

  async function search(name: string, fromRefine: boolean) {
    const q = name.trim();
    if (q.length < 2) {
      setMessage(fromRefine ? 'Digite pelo menos 2 caracteres para buscar.' : 'Preencha o título para buscar a capa.');
      (fromRefine ? termRef : titleRef).current?.focus();
      return;
    }
    const current = ++sequence.current;
    setTerm(q);
    setMoreLoaded(false);
    setBusy(true);
    setMessage('Buscando capas…');
    try {
      const games = withCover(await searchCoverOptions(store.client, q));
      if (current !== sequence.current) return;
      setResults(games);
      if (games.length) {
        setMessage(
          `Escolha a capa (${games.length} ${games.length === 1 ? 'resultado' : 'resultados'}, de todas as plataformas).`,
        );
      } else {
        setMessage('Nenhuma capa encontrada. Tente outro nome abaixo ou mais opções na SteamGridDB.');
        termRef.current?.focus();
      }
    } catch (error) {
      if (current !== sequence.current) return;
      setResults([]);
      setMessage(databaseError(error));
    } finally {
      if (current === sequence.current) setBusy(false);
    }
  }

  async function more() {
    const current = sequence.current;
    setBusy(true);
    setMessage('Buscando mais opções na SteamGridDB…');
    try {
      const extra = withCover(await fetchMoreCoverOptions(store.client, term));
      if (current !== sequence.current) return;
      setResults((list) => [...(list ?? []), ...extra]);
      setMoreLoaded(true);
      setMessage(
        extra.length
          ? `Escolha a capa (${(results?.length ?? 0) + extra.length} opções; ${extra.length} da SteamGridDB, feitas pela comunidade).`
          : 'A SteamGridDB não tem capas para este nome. Tente outro nome acima.',
      );
    } catch (error) {
      if (current !== sequence.current) return;
      // Função igdb publicada antes desta ação existir: ela responde 400 "Ação inválida.".
      setMessage(
        error instanceof IgdbError && error.status === 400 && /ação inválida/i.test(error.message)
          ? 'A função igdb publicada no Supabase ainda é a versão antiga, sem esta opção. Publique-a de novo (supabase functions deploy igdb).'
          : databaseError(error),
      );
    } finally {
      if (current === sequence.current) setBusy(false);
    }
  }

  // Aberto pela lista de jogos sem capa clara: já começa buscando, pelo título do jogo. O ref garante uma vez só
  // (o efeito roda de novo a cada renderização, porque search é recriada; o título digitado depois não busca).
  const started = useRef(false);
  useEffect(() => {
    if (!autoSearch || started.current) return;
    started.current = true;
    void search(title, false);
  });

  // Enter no campo "outro nome" busca de novo, em vez de enviar o formulário do jogo.
  const onTermKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    void search(term, true);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-4">
        {src ? (
          <img src={src} alt="Capa escolhida" className="h-24 w-[72px] shrink-0 rounded-lg object-cover" />
        ) : (
          <span className="grid h-24 w-[72px] shrink-0 place-items-center rounded-lg bg-line text-center text-[11px] text-muted">
            Sem capa
          </span>
        )}
        <div className="flex min-w-0 flex-col items-start gap-2">
          <p data-testid="capa-status" role="status" className="text-[13px] text-muted">
            {message || (src ? `Capa: ${from}.` : 'Sem capa, o jogo usa uma capa gerada com as cores dele.')}
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={() => void search(title, false)} className={BUTTON}>
              {src ? 'Trocar capa' : 'Buscar capa'}
            </button>
            {src && (
              <button
                type="button"
                onClick={() => {
                  close();
                  setMessage('Capa removida. Salve para gravar.');
                  onChange({ ...cover, coverImage: null, coverUrl: null, coverSource: null });
                }}
                className={BUTTON}
              >
                Remover capa
              </button>
            )}
          </div>
        </div>
      </div>

      {results && (
        <div className="flex flex-col gap-3 rounded-xl border border-line bg-page p-3">
          <div className="flex gap-2">
            <input
              ref={termRef}
              type="search"
              maxLength={100}
              aria-label="Nome para buscar a capa"
              placeholder="Outro nome para buscar"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              onKeyDown={onTermKey}
              className={`${INPUT} min-w-0 flex-1`}
            />
            <button type="button" disabled={busy} onClick={() => void search(term, true)} className={BUTTON}>
              Buscar de novo
            </button>
          </div>
          {results.length > 0 && (
            <ul aria-label="Capas para escolher" className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {results.map((result, index) => (
                <li key={`${result.source ?? 'igdb'}-${result.id}-${index}`}>
                  <button
                    type="button"
                    aria-label={`Usar capa: ${result.name} (${coverDetails(result)})`}
                    title={`${result.name} (${coverDetails(result)})`}
                    onClick={() => {
                      close();
                      setMessage('Capa escolhida. Salve para gravar.');
                      onChange(withChosenCover(cover, result));
                    }}
                    className="flex w-full flex-col gap-1 rounded-lg p-1 text-left hover:bg-surface focus-visible:outline-3 focus-visible:outline-accent-ink"
                  >
                    <img
                      src={coverSrc(result, 't_cover_small_2x') ?? ''}
                      alt=""
                      loading="lazy"
                      className="aspect-[3/4] w-full rounded-md bg-line object-cover"
                    />
                    <strong className="truncate text-xs">{result.name}</strong>
                    <small className="truncate text-[11px] text-muted">{coverDetails(result)}</small>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {!moreLoaded && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void more()}
              className="self-start text-sm font-semibold text-accent-ink underline-offset-2 hover:underline disabled:opacity-50"
            >
              Mais opções na SteamGridDB
            </button>
          )}
        </div>
      )}
    </div>
  );
}

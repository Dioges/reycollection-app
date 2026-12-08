// Janela "Buscar capas que faltam": explica quanto a busca leva, mostra o andamento (com Parar) e a lista dos jogos
// sem resultado claro, onde a pessoa escolhe a capa ali mesmo ou abre o jogo no formulário para buscar por outro
// nome. Fechar a janela (inclusive com Esc) para a busca; o que já foi achado fica gravado.
import { useEffect, useId, useRef, useState } from 'react';
import { databaseError } from '@/data/collectionStore';
import { COVER_OPTIONS_LIMIT, fetchIgdbCovers, searchCovers } from '@/data/igdb';
import { useCollection, useCollectionStore } from '@/data/useCollection';
import { useGameActions } from '@/forms/gameActions';
import { coverDetails } from '@/forms/gameForm';
import { Modal } from '@/forms/Modal';
import { BUTTON, BUTTON_PRIMARY } from '@/forms/styles';
import { plural } from '@/lib/format';
import { coverFields, coverSrc, hasCover } from '@/lib/model';
import type { Game } from '@/lib/types';
import {
  type CoverProgress,
  type CoverSearchDeps,
  type CoverUpdate,
  coverSummary,
  DAILY_LIMIT,
  PACE_MS,
  runCoverSearch,
} from './coverSearch';
import {
  addPending,
  beginSearch,
  clearPending,
  failedCount,
  pendingGames,
  pendingOptions,
  skipIds,
} from './pendingCovers';

// Nos testes de ponta a ponta (build --mode e2e) a busca não espera 3,2 s entre as pesquisas; o espaçamento é
// conferido nos testes de unidade, com um relógio de mentira.
const FAST = import.meta.env.MODE === 'e2e';

export function CoversDialog({ onClose }: { onClose: () => void }) {
  const store = useCollectionStore();
  const actions = useGameActions();
  const { games, status } = useCollection();
  const titleId = useId();
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<CoverProgress | null>(null);
  const [finalText, setFinalText] = useState('');
  const [ranOnce, setRanOnce] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [expandedNote, setExpandedNote] = useState('');
  const [, setVersion] = useState(0); // redesenha quando as opções guardadas no módulo mudam
  const stop = useRef(false);
  const startButton = useRef<HTMLButtonElement>(null);

  // Fechar a janela no meio da busca pede para parar.
  useEffect(
    () => () => {
      stop.current = true;
    },
    [],
  );

  const pending = pendingGames(games);
  const skip = skipIds(games);
  const missing = games.filter((g) => !hasCover(g));
  const count = missing.filter((g) => !skip.has(g.id)).length;
  const minutes = Math.max(1, Math.ceil((count * PACE_MS) / 60000));

  // Grava as capas achadas. Só preenche quem continua sem capa (a pessoa pode ter escolhido outra no meio).
  const save = (updates: Map<string, CoverUpdate>) =>
    store.commit(
      (list) =>
        list.map((g) => {
          const update = updates.get(g.id);
          return update && !hasCover(g) ? { ...g, ...update, updatedAt: Date.now() } : g;
        }),
      { changed: [...updates.keys()] },
    );

  const deps: CoverSearchDeps = {
    search: (title, platform, limit) => searchCovers(store.client, title, platform, { limit }),
    fetchCovers: (ids) => fetchIgdbCovers(store.client, ids),
    save,
    // Espera, mas termina antes se a pessoa pedir para parar.
    sleep: (ms) =>
      new Promise((resolve) => {
        const end = Date.now() + (FAST ? Math.min(ms, 50) : ms);
        const tick = () => (stop.current || Date.now() >= end ? resolve() : setTimeout(tick, 100));
        tick();
      }),
    stopped: () => stop.current,
    now: () => Date.now(),
    pace: FAST ? 50 : PACE_MS,
    retryDelay: FAST ? 50 : undefined,
  };

  async function start() {
    stop.current = false;
    beginSearch();
    setRunning(true);
    setFinalText('');
    setExpanded(null);
    const queue = store
      .getSnapshot()
      .games.filter((g) => !hasCover(g) && !skipIds(store.getSnapshot().games).has(g.id));
    const result = await runCoverSearch(queue, deps, setProgress, pendingGames(store.getSnapshot().games).length);
    const now = store.getSnapshot().games;
    addPending(now, result.pending, result.failed, result.options);
    const summary = coverSummary(result.found, pendingGames(now).length, failedCount());
    const text = result.error
      ? `${result.error} ${summary}`
      : `${result.stopped ? 'Busca interrompida' : 'Busca concluída'}: ${summary}`;
    setFinalText(text);
    setRunning(false);
    setRanOnce(true);
    store.notify(result.error ? `Busca de capas interrompida: ${summary}` : `Capas: ${summary}`);
  }

  // Abre (ou fecha) a escolha de capa de um jogo da lista. Sem opções guardadas, pesquisa pelo nome.
  async function toggle(game: Game) {
    if (expanded === game.id) {
      setExpanded(null);
      return;
    }
    setExpanded(game.id);
    if (pendingOptions.has(game.id)) {
      setExpandedNote('');
      return;
    }
    setExpandedNote('Buscando capas…');
    let note = '';
    try {
      const results = await searchCovers(store.client, game.title, '', { limit: COVER_OPTIONS_LIMIT });
      pendingOptions.set(game.id, results.filter(hasCover));
    } catch (error) {
      note = databaseError(error);
    }
    setExpandedNote(note);
    setVersion((v) => v + 1);
  }

  async function pick(game: Game, index: number) {
    const chosen = pendingOptions.get(game.id)?.[index];
    if (!chosen) return;
    const ok = await save(new Map([[game.id, { ...coverFields(chosen, game) } as CoverUpdate]]));
    if (!ok) return;
    setExpanded(null);
    store.notify(`Capa de “${game.title}” aplicada.`);
  }

  const intro =
    !count && pending.length
      ? 'A busca já passou por todos os jogos sem capa. Os da lista abaixo não tiveram um resultado claro: escolha a capa de cada um.'
      : count
        ? `${plural(count, 'jogo está sem capa', 'jogos estão sem capa')} (na coleção e na lista de desejos). ` +
          `A busca leva até ${minutes} min, porque a IGDB permite cerca de 20 pesquisas por minuto. ` +
          'As capas cujo título bate com o do jogo são aplicadas sozinhas; os outros jogos ficam numa lista para você escolher a capa.' +
          (count > DAILY_LIMIT
            ? ` O limite é de ${DAILY_LIMIT.toLocaleString('pt-BR')} pesquisas por dia; o que faltar pode ser buscado amanhã.`
            : '')
        : 'Todos os jogos já têm capa.';

  const percent = progress?.total ? Math.round((progress.done / progress.total) * 100) : 0;
  const progressText = running
    ? progress?.note ||
      (progress &&
        `${progress.done} de ${progress.total} · ${plural(progress.found, 'capa encontrada', 'capas encontradas')} · ${progress.pending} para escolher`)
    : finalText;

  return (
    <Modal labelledBy={titleId} onClose={onClose} variant="pagina" initialFocus={startButton}>
      <div className="flex flex-col gap-5 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold tracking-[0.12em] text-accent-ink">CAPAS DAS FONTES DE JOGOS</p>
            <h2 id={titleId} className="mt-1 font-display text-xl leading-tight font-extrabold">
              Buscar capas que faltam
              <span aria-hidden="true" className="text-accent">
                .
              </span>
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="-mt-1 -mr-2 grid size-11 shrink-0 place-items-center rounded-lg text-xl text-muted hover:bg-page"
          >
            ×
          </button>
        </div>

        {!running && <p className="text-sm text-muted">{intro}</p>}

        {(running || finalText) && (
          <div className="flex flex-col gap-2">
            <div
              role="progressbar"
              aria-label="Andamento da busca de capas"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
              className="h-2 overflow-hidden rounded-full bg-line"
            >
              <div className="h-full rounded-full bg-progress transition-[width]" style={{ width: `${percent}%` }} />
            </div>
            <p data-testid="capas-andamento" role="status" className="text-sm">
              {progressText}
            </p>
          </div>
        )}

        <div className="flex gap-2">
          {running ? (
            <button
              type="button"
              onClick={() => {
                stop.current = true;
                setProgress((p) => p && { ...p, note: 'Parando…' });
              }}
              className={BUTTON}
            >
              Parar
            </button>
          ) : (
            count > 0 && (
              <button
                ref={startButton}
                type="button"
                disabled={status !== 'online'}
                onClick={() => void start()}
                className={BUTTON_PRIMARY}
              >
                {ranOnce ? 'Continuar a busca' : 'Começar'}
              </button>
            )
          )}
        </div>

        {pending.length > 0 && (
          <section className="flex flex-col gap-3 border-t border-line pt-4">
            <h3 className="text-sm font-semibold">
              Escolha a capa {pending.length === 1 ? 'deste jogo' : `destes ${pending.length} jogos`}, sem resultado
              claro nas fontes de jogos:
            </h3>
            <ul aria-label="Jogos para escolher a capa" className="flex flex-col gap-2">
              {pending.map((game) => {
                const open = expanded === game.id;
                const options = pendingOptions.get(game.id);
                return (
                  <li key={game.id} className="rounded-xl border border-line p-3">
                    <div className="flex items-center gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold">{game.title}</p>
                        <p className="truncate text-xs text-muted">{game.platform}</p>
                      </div>
                      {!running && (
                        <button
                          type="button"
                          aria-expanded={open}
                          aria-label={`${open ? 'Fechar' : 'Escolher capa'}: ${game.title}`}
                          onClick={() => void toggle(game)}
                          className={BUTTON}
                        >
                          {open ? 'Fechar' : 'Escolher capa'}
                        </button>
                      )}
                    </div>
                    {open && (
                      <div className="mt-3 flex flex-col gap-3">
                        {expandedNote ? (
                          <p className="text-sm text-muted">{expandedNote}</p>
                        ) : options?.length ? (
                          <ul aria-label={`Capas para ${game.title}`} className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                            {options.map((result, index) => (
                              <li key={`${result.source ?? 'igdb'}-${result.id}-${index}`}>
                                <button
                                  type="button"
                                  aria-label={`Usar capa: ${result.name} (${coverDetails(result)})`}
                                  onClick={() => void pick(game, index)}
                                  className="flex w-full flex-col gap-1 rounded-lg p-1 text-left hover:bg-page"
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
                        ) : (
                          <p className="text-sm text-muted">Nenhuma capa encontrada com este título.</p>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            actions.edit(game, { searchCover: true });
                          }}
                          className="self-start text-sm font-semibold text-accent-ink underline-offset-2 hover:underline"
                        >
                          Buscar por outro nome no formulário
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            {!running && (
              <button
                type="button"
                onClick={() => {
                  clearPending();
                  setExpanded(null);
                  setFinalText('');
                  setVersion((v) => v + 1);
                }}
                className="self-start text-sm text-muted underline-offset-2 hover:underline"
              >
                Pesquisar estes jogos de novo na próxima busca
              </button>
            )}
          </section>
        )}
      </div>
    </Modal>
  );
}

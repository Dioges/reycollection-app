// Tela "Minha coleção": jogo em destaque, busca, filtros, ordenação e os jogos em grade ou em lista.
// Os filtros moram no App (sobrevivem à troca de tela); aqui só são lidos e alterados.
import { GameMenu } from './GameMenu';
import { StatusIcon } from '@/components/StatusTag';
import { Suspense, useDeferredValue, useEffect, useId, useRef, useState } from 'react';
import { idleLazy } from '@/app/idleLazy';
import { GameCard } from '@/components/GameCard';
import { FilterSelect } from '@/components/FilterSelect';
import { Icon } from '@/components/Icon';
import { AddButton, PageHeader } from '@/components/PageHeader';
import { Skeleton } from '@/components/Skeleton';
import { loadingShape } from '@/data/loadingShape';
import { useCollection } from '@/data/useCollection';
import { useGameActions } from '@/forms/gameActions';
import { allSelected, toggleAll } from '@/lib/bulk';
import {
  type CollectionFilters,
  genreOptions,
  type MediaFilter,
  NO_FILTERS,
  overview,
  platformOptions,
  SORT_LABELS,
  type SortKey,
  visibleGames,
} from '@/lib/collection';
import type { Status } from '@/lib/types';
import { JogandoAgora, PlayingSkeleton } from './JogandoAgora';
import { useShowMore } from './useShowMore';

export type Layout = 'grade' | 'lista';

// A barra da seleção em lote fica fora do arquivo principal e é baixada quando o navegador fica livre.
const SelectionBar = idleLazy(() => import('./SelectionBar').then((m) => m.SelectionBar));

const STATUS_TABS: [Status | '', string][] = [
  ['', 'Todos'],
  ['Jogando', 'Jogando'],
  ['Finalizado', 'Finalizados'],
  ['Pausado', 'Pausados'],
  ['Quero jogar', 'Quero jogar'],
];

const GRID: Record<Layout, string> = {
  grade: 'grid grid-cols-3 gap-x-2.5 gap-y-4 sm:gap-x-3.5 sm:gap-y-5 lg:grid-cols-5 xl:grid-cols-6 md:gap-x-5',
  lista: 'grid grid-cols-1',
};

const CONTROL =
  'h-11 min-w-0 rounded-[10px] border border-field bg-surface px-3 text-base text-ink md:h-[38px] md:text-[13px]';

interface Props {
  filters: CollectionFilters;
  onFiltersChange: (filters: CollectionFilters) => void;
  layout: Layout;
  onLayoutChange: (layout: Layout) => void;
  focusSearch: boolean; // Ctrl+K pediu o foco na busca
  onSearchFocused: () => void;
}

export function Colecao({ filters, onFiltersChange, layout, onLayoutChange, focusSearch, onSearchFocused }: Props) {
  const { games, status } = useCollection();
  const actions = useGameActions();
  const search = useRef<HTMLInputElement>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const panelId = useId();
  // Modo de seleção em lote: null = desligado; senão, os ids marcados. Sair da tela desliga (o estado é daqui).
  const [picked, setSelection] = useState<Set<string> | null>(null);
  // Sem conexão a seleção (edição em lote) não existe: a marcação que sobrou some junto.
  const selection = actions.canEdit ? picked : null;
  const selecting = selection !== null;

  // Esc sai da seleção, mas não quando o Esc é para fechar uma janela aberta.
  useEffect(() => {
    if (!selecting) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !document.querySelector('dialog[open]')) setSelection(null);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [selecting]);

  useEffect(() => {
    if (!focusSearch) return;
    search.current?.focus();
    onSearchFocused();
  }, [focusSearch, onSearchFocused]);

  // Uma plataforma ou gênero filtrado que sumiu da coleção (o último jogo dele foi excluído) deixa de filtrar.
  const platforms = platformOptions(games);
  const genres = genreOptions(games);
  const f: CollectionFilters = {
    ...filters,
    platform: platforms.includes(filters.platform) ? filters.platform : '',
    genre: genres.includes(filters.genre) ? filters.genre : '',
  };
  const set = (change: Partial<CollectionFilters>) => onFiltersChange({ ...f, ...change });
  // A busca filtra com prioridade baixa: a letra aparece no campo na hora, e a lista se atualiza logo depois
  // (se a pessoa digitar outra letra antes, o React descarta a lista antiga e já calcula a nova).
  const query = useDeferredValue(f.query);
  const stale = query !== f.query; // a lista ainda é a da busca anterior
  const visible = visibleGames(games, { ...f, query });
  const {
    count: shownCount,
    more,
    marker,
  } = useShowMore(visible.length, [query, f.status, f.platform, f.genre, f.media, f.sort, layout].join('|'));
  const visibleIds = visible.map((g) => g.id);
  // Só os jogos marcados que ainda estão na coleção (um jogo excluído em outra aba some da seleção).
  const selectedGames = selection ? games.filter((g) => selection.has(g.id) && !g.wishlist) : [];
  const toggle = (id: string) =>
    setSelection((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const summary = overview(games);
  const sortSelect = (className: string) => (
    <FilterSelect
      aria-label="Ordenar"
      value={f.sort}
      onChange={(e) => set({ sort: e.target.value as SortKey })}
      wrapperClassName={className}
    >
      {Object.entries(SORT_LABELS).map(([value, label]) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </FilterSelect>
  );
  const panelFilters = [f.platform, f.genre, f.media].filter(Boolean).length;
  const filtered = panelFilters > 0 || f.status !== '' || f.query.trim() !== '';
  const loading = status === 'connecting';
  // O que havia na última visita decide o que aparece enquanto carrega: blocos cinzas onde havia jogos; onde não
  // havia, a caixa de "coleção vazia" guarda o lugar sem aparecer (invisible). Assim a página não pula.
  const expected = loadingShape();
  const count = loading
    ? 'Carregando…'
    : filtered
      ? `${visible.length} de ${summary.total} ${summary.total === 1 ? 'jogo' : 'jogos'}`
      : `${summary.total} ${summary.total === 1 ? 'jogo' : 'jogos'}`;

  return (
    <>
      <PageHeader title="Minha coleção" subtitle={<span data-testid="contagem">{count}</span>}>
        <label className="flex h-11 w-full items-center gap-2.5 rounded-[11px] border border-field bg-surface px-3 text-muted md:h-[42px] md:w-[380px]">
          <Icon name="busca" className="size-4 shrink-0" />
          <input
            ref={search}
            type="search"
            aria-label="Buscar na coleção"
            placeholder="Buscar por título, gênero ou plataforma"
            value={f.query}
            onChange={(e) => set({ query: e.target.value })}
            className="min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-muted md:text-sm"
          />
          <kbd className="hidden rounded-[5px] border border-line-strong bg-page px-1.5 py-0.5 font-sans text-[11px] md:inline">
            Ctrl K
          </kbd>
        </label>
        <AddButton onClick={() => actions.add()}>Adicionar jogo</AddButton>
      </PageHeader>

      {/* Enquanto carrega, um bloco no lugar do "Jogando agora", para os filtros não descerem quando ele chegar. */}
      {loading ? (
        expected.playing > 0 && <PlayingSkeleton count={expected.playing} />
      ) : (
        <JogandoAgora summary={summary} />
      )}

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <div
          role="group"
          aria-label="Status"
          className="no-scrollbar -mx-4 flex w-[calc(100%+2rem)] gap-2 overflow-x-auto px-4 md:mx-0 md:w-auto md:gap-0 md:rounded-[10px] md:bg-line md:p-[3px]"
        >
          {STATUS_TABS.map(([value, label]) => (
            <button
              key={label}
              type="button"
              aria-pressed={f.status === value}
              onClick={() => set({ status: value })}
              className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full border border-field bg-surface px-3.5 text-[13px] whitespace-nowrap text-ink aria-pressed:border-action aria-pressed:bg-action aria-pressed:font-semibold aria-pressed:text-on-action md:h-8 md:rounded-lg md:border-0 md:bg-transparent md:px-3 md:text-muted md:aria-pressed:bg-surface md:aria-pressed:text-ink md:aria-pressed:shadow-sm"
            >
              {value && <StatusIcon status={value} className="size-3.5" />}
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          aria-expanded={panelOpen}
          aria-controls={panelId}
          onClick={() => setPanelOpen(!panelOpen)}
          className={`${CONTROL} flex items-center gap-1.5 md:hidden`}
        >
          <Icon name="filtros" className="size-4" />
          Filtros{panelFilters > 0 && ` (${panelFilters})`}
        </button>

        <div className="ml-auto flex items-center gap-2">
          {actions.canEdit && (
            <button
              type="button"
              aria-label="Selecionar jogos"
              title="Selecionar jogos para trocar a plataforma"
              aria-pressed={selecting}
              disabled={!summary.total}
              onClick={() => setSelection(selecting ? null : new Set())}
              className="grid size-11 place-items-center rounded-[10px] border border-field bg-surface text-ink disabled:opacity-50 aria-pressed:border-action aria-pressed:bg-action aria-pressed:text-accent dark:aria-pressed:text-on-action md:size-[38px]"
            >
              <Icon name="selecionar" className="size-[18px]" />
            </button>
          )}
          {sortSelect('hidden md:block')}
          {(['grade', 'lista'] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-label={value === 'grade' ? 'Ver em grade' : 'Ver em lista'}
              aria-pressed={layout === value}
              onClick={() => onLayoutChange(value)}
              className="grid size-11 place-items-center rounded-[10px] border border-field bg-surface text-ink aria-pressed:border-action aria-pressed:bg-action aria-pressed:text-on-action md:size-[38px]"
            >
              <Icon name={value} className="size-4" />
            </button>
          ))}
        </div>

        <div id={panelId} className={`${panelOpen ? 'grid' : 'hidden'} w-full grid-cols-1 gap-2 md:flex md:w-full`}>
          <FilterSelect
            aria-label="Plataforma"
            value={f.platform}
            active={f.platform !== ''}
            onChange={(e) => set({ platform: e.target.value })}
            wrapperClassName="md:w-48"
          >
            <option value="">Todas as plataformas</option>
            {platforms.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </FilterSelect>
          <FilterSelect
            aria-label="Gênero"
            value={f.genre}
            active={f.genre !== ''}
            onChange={(e) => set({ genre: e.target.value })}
            wrapperClassName="md:w-48"
          >
            <option value="">Todos os gêneros</option>
            {genres.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </FilterSelect>
          <FilterSelect
            aria-label="Mídia"
            value={f.media}
            active={f.media !== ''}
            onChange={(e) => set({ media: e.target.value as MediaFilter })}
            wrapperClassName="md:w-48"
          >
            <option value="">Físico e digital</option>
            <option value="fisico">Só físicos</option>
            <option value="digital">Só digitais</option>
          </FilterSelect>
          {/* No celular a ordem fica aqui dentro, para a linha de baixo caber Filtros e os três botões. */}
          {sortSelect('md:hidden')}
        </div>
      </div>

      {loading && expected.owned ? (
        <div className={GRID[layout]}>
          {Array.from({ length: 12 }, (_, i) =>
            layout === 'grade' ? (
              <div key={i}>
                <Skeleton className="aspect-[3/4]" />
                <Skeleton className="mt-2.5 h-5 w-3/4 rounded-md" />
                <Skeleton className="mt-0.5 h-4 w-1/2 rounded-md" />
              </div>
            ) : (
              <Skeleton key={i} className="h-[52px] rounded-lg" />
            ),
          )}
        </div>
      ) : visible.length ? (
        <ul data-testid="jogos" data-layout={layout} data-stale={stale || undefined} className={GRID[layout]}>
          {visible.slice(0, shownCount).map((game) => (
            <li key={game.id} className="min-w-0">
              <GameCard
                game={game}
                layout={layout}
                menu={<GameMenu game={game} />}
                selected={selection ? selection.has(game.id) : undefined}
                onOpen={() => (selection ? toggle(game.id) : actions.edit(game))}
              />
            </li>
          ))}
          {/* Marcador depois do último cartão: quando chega perto da tela, entram mais jogos (useShowMore). */}
          {more && <li ref={marker} aria-hidden="true" data-testid="mais-jogos" className="col-span-full h-px" />}
        </ul>
      ) : (
        <div
          className={`rounded-2xl border border-dashed border-line-strong bg-surface px-6 py-10 text-center ${loading ? 'invisible' : ''}`}
        >
          <p className="font-display text-base font-bold">
            {summary.total ? 'Nenhum jogo encontrado' : 'Sua coleção começa aqui'}
          </p>
          <p className="mt-1 text-sm text-muted">
            {summary.total ? 'Tente ajustar os filtros ou a busca.' : 'Os jogos que você cadastrar aparecem aqui.'}
          </p>
          {filtered && (
            <button
              type="button"
              onClick={() => onFiltersChange({ ...NO_FILTERS, sort: f.sort })}
              className={`${CONTROL} mt-4 font-semibold`}
            >
              Limpar filtros
            </button>
          )}
        </div>
      )}
      {selection && (
        <>
          {/* Espaço no fim da página para a barra não cobrir os últimos jogos. */}
          <div aria-hidden="true" className="h-32 md:h-16" />
          <Suspense>
            <SelectionBar
              selected={selectedGames}
              allVisible={allSelected(selection, visibleIds)}
              games={games}
              onToggleAll={() => setSelection(toggleAll(selection, visibleIds))}
              onDone={() => setSelection(null)}
              onCancel={() => setSelection(null)}
            />
          </Suspense>
        </>
      )}
    </>
  );
}

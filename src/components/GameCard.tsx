// Cartão de um jogo, em grade (capa grande) ou em lista (miniatura e mais detalhes na linha).
import { useGameActions } from '@/forms/gameActions';
import { hasRating, ratingText } from '@/lib/collection';
import type { Game } from '@/lib/types';
import { GameCover } from './GameCover';
import { Icon } from './Icon';
import { PlatformTag } from './PlatformTag';
import { platformStyle } from './platformStyle';
import { StatusTag } from './StatusTag';

function Rating({ game, className = '' }: { game: Game; className?: string }) {
  if (!hasRating(game)) return null;
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 text-ink ${className}`}>
      <span aria-hidden="true" className="text-[#c98a00] dark:text-accent">
        ★
      </span>
      <span className="sr-only">Nota </span>
      {ratingText(game)}
    </span>
  );
}

// Botão transparente sobre o cartão inteiro: clicar (ou Tab + Enter) em qualquer parte abre a edição.
// No modo de seleção (selected definido), o mesmo botão marca e desmarca o jogo (aria-pressed).
function OpenButton({
  game,
  onOpen,
  selected,
  className = '',
}: {
  game: Game;
  onOpen: () => void;
  selected?: boolean;
  className?: string;
}) {
  const actions = useGameActions();
  const label = selected === undefined ? actions.label(game) : `Selecionar: ${game.title}`;
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={label}
      aria-pressed={selected}
      className={`absolute inset-0 z-[1] cursor-pointer focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent-ink ${className}`}
    />
  );
}

// Marca de seleção no canto do cartão: círculo vazio ou âmbar com o visto.
// onCover: sobre a capa (borda branca e fundo escurecido, para aparecer em qualquer capa).
function SelectMark({
  selected,
  onCover,
  className = '',
}: {
  selected: boolean;
  onCover?: boolean;
  className?: string;
}) {
  const empty = onCover ? 'border-white bg-black/25' : 'border-field bg-surface';
  return (
    <span
      aria-hidden="true"
      className={`grid size-7 place-items-center rounded-full border-2 ${
        selected ? 'border-accent bg-accent text-rail' : `${empty} text-transparent`
      } ${className}`}
    >
      <Icon name="check" className="size-4" />
    </span>
  );
}

export function GameCard({
  game,
  layout = 'grade',
  onOpen,
  selected,
}: {
  game: Game;
  layout?: 'grade' | 'lista';
  onOpen: () => void;
  selected?: boolean; // definido só no modo de seleção
}) {
  const selecting = selected !== undefined;
  if (layout === 'lista') {
    return (
      <article
        data-testid="cartao-jogo"
        data-selected={selected || undefined}
        className="relative flex items-center gap-3 rounded-2xl border border-line bg-surface p-2.5 pr-4 hover:border-line-strong data-selected:border-accent-ink data-selected:ring-2 data-selected:ring-accent/40"
      >
        <OpenButton game={game} onOpen={onOpen} selected={selected} className="rounded-2xl" />
        {selecting && <SelectMark selected={selected} className="shrink-0" />}
        <div className="relative w-16 shrink-0 overflow-hidden rounded-lg">
          <GameCover game={game} className="w-full" />
          <span
            aria-hidden="true"
            className="plat-bar absolute inset-x-0 bottom-0 h-[3px]"
            style={platformStyle(game.platform)}
          />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[15px] font-bold" title={game.title}>
            {game.title}
          </h3>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
            <PlatformTag platform={game.platform} className="shrink-0" />
            <span className="truncate">
              {game.digital && 'Digital'}
              {game.digital && game.genre && ' · '}
              {game.genre}
            </span>
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5 sm:flex-row sm:items-center sm:gap-3">
          <StatusTag status={game.status} iconOnly className="sm:hidden" />
          <StatusTag status={game.status} className="max-sm:hidden" />
          <Rating game={game} className="text-xs sm:w-10 sm:justify-end" />
        </div>
      </article>
    );
  }
  return (
    <article
      data-testid="cartao-jogo"
      data-selected={selected || undefined}
      className="group relative flex min-w-0 flex-col gap-2.5"
    >
      <OpenButton game={game} onOpen={onOpen} selected={selected} className="rounded-2xl" />
      <div className="relative">
        <GameCover
          game={game}
          className="rounded-2xl shadow-sm transition group-hover:-translate-y-0.5 group-hover:shadow-md group-data-selected:ring-3 group-data-selected:ring-accent group-data-selected:ring-offset-2 group-data-selected:ring-offset-page"
        />
        <span
          aria-hidden="true"
          className="plat-bar absolute inset-x-0 bottom-0 h-1 rounded-b-2xl"
          style={platformStyle(game.platform)}
        />
        <StatusTag status={game.status} variant="vidro" className="absolute top-2 left-2" />
        {selecting && <SelectMark selected={selected} onCover className="absolute top-2 right-2" />}
      </div>
      <div className="min-w-0">
        <h3 className="truncate text-sm font-bold" title={game.title}>
          {game.title}
        </h3>
        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
          <span className="truncate">
            {game.platform}
            {game.digital && ' · Digital'}
          </span>
          <Rating game={game} className="ml-auto" />
        </p>
      </div>
    </article>
  );
}

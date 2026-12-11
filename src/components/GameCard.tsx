// Cartão de um jogo, em grade (capa grande) ou em lista (miniatura e mais detalhes na linha).
import type { ReactNode } from 'react';
import { useGameActions } from '@/forms/gameActions';
import { hasRating, ratingText } from '@/lib/collection';
import type { Game } from '@/lib/types';
import { GameCover } from './GameCover';
import { Icon } from './Icon';
import { PlatformDot } from './PlatformDot';
import { StatusTag } from './StatusTag';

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

// No computador o ⋯ aparece ao passar o mouse ou focar o cartão (ou com o menu aberto); no celular fica sempre à vista.
const HOVER_ONLY =
  'md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100 md:has-aria-expanded:opacity-100';

// Plataforma (e "Digital" como texto, sem etiqueta).
const platformLine = (game: Game) => `${game.platform}${game.digital ? ' · Digital' : ''}`;

// Nota: tom quente, só quando existe.
function Rating({ game, className = '' }: { game: Game; className?: string }) {
  if (!hasRating(game)) return null;
  return (
    <span className={`shrink-0 text-xs font-semibold text-[#8c6a2b] dark:text-accent ${className}`}>
      <span className="sr-only">Nota </span>
      {ratingText(game)} / 10
    </span>
  );
}

export function GameCard({
  game,
  layout = 'grade',
  onOpen,
  selected,
  menu,
}: {
  game: Game;
  layout?: 'grade' | 'lista';
  onOpen: () => void;
  selected?: boolean; // definido só no modo de seleção
  menu?: ReactNode; // botão ⋯ (GameMenu); fica fora do cartão no modo de seleção
}) {
  const selecting = selected !== undefined;
  const showMenu = !selecting && menu;
  if (layout === 'lista') {
    return (
      <article
        data-testid="cartao-jogo"
        data-selected={selected || undefined}
        className="group relative flex min-h-[52px] has-aria-expanded:z-10 items-center gap-3 border-b border-line px-1.5 py-1.5 hover:bg-surface data-selected:bg-surface data-selected:ring-2 data-selected:ring-accent/60 data-selected:ring-inset"
      >
        <OpenButton game={game} onOpen={onOpen} selected={selected} className="rounded-lg" />
        {selecting && <SelectMark selected={selected} className="shrink-0" />}
        <GameCover game={game} className="w-7 shrink-0 rounded-[5px]" />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[13px] font-bold" title={game.title}>
            {game.title}
          </h3>
          <p className="flex items-center gap-1.5 text-xs text-muted sm:hidden">
            <PlatformDot platform={game.platform} />
            <span className="truncate">{platformLine(game)}</span>
          </p>
        </div>
        <p className="hidden w-44 items-center gap-1.5 text-xs text-muted sm:flex">
          <PlatformDot platform={game.platform} />
          <span className="truncate">{platformLine(game)}</span>
        </p>
        <Rating game={game} className="w-16 text-right max-sm:hidden" />
        <StatusTag status={game.status} className="w-28 max-sm:hidden" />
        <div className="flex shrink-0 flex-col items-end gap-1 sm:hidden">
          <StatusTag status={game.status} iconOnly />
          <Rating game={game} />
        </div>
        <span className={`relative z-[2] size-8 shrink-0 ${HOVER_ONLY}`}>{showMenu && menu}</span>
      </article>
    );
  }
  return (
    <article
      data-testid="cartao-jogo"
      data-selected={selected || undefined}
      className="group relative flex min-w-0 flex-col gap-2 rounded-[14px] has-aria-expanded:z-10 border border-line bg-surface p-1.5 hover:border-line-strong data-selected:border-accent-ink data-selected:ring-2 data-selected:ring-accent/40"
    >
      <OpenButton game={game} onOpen={onOpen} selected={selected} className="rounded-[14px]" />
      <div className="relative">
        <GameCover game={game} className="rounded-[9px]" />
        {selecting && <SelectMark selected={selected} onCover className="absolute top-2 right-2" />}
        {showMenu && <div className={`absolute top-1.5 right-1.5 z-[2] ${HOVER_ONLY}`}>{menu}</div>}
      </div>
      <div className="min-w-0 px-1">
        <h3 className="truncate text-[13.5px] font-bold" title={game.title}>
          {game.title}
        </h3>
        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
          <PlatformDot platform={game.platform} />
          <span className="truncate">{platformLine(game)}</span>
          <Rating game={game} className="ml-auto" />
        </p>
      </div>
      <div className="border-t border-line px-1 pt-2 pb-1">
        <StatusTag status={game.status} />
      </div>
    </article>
  );
}

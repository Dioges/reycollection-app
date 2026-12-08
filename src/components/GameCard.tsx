// Cartão de um jogo, em grade (capa grande) ou em lista (miniatura e mais detalhes na linha).
import { ratingText } from '@/lib/collection';
import type { Game } from '@/lib/types';
import { GameCover } from './GameCover';
import { PlatformDot } from './PlatformDot';

const media = (g: Game) => (g.digital ? ' · Digital' : '');

function StatusPill({ status, className = '' }: { status: string; className?: string }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${className}`}>
      {status}
    </span>
  );
}

// Botão transparente sobre o cartão inteiro: clicar (ou Tab + Enter) em qualquer parte abre a edição.
function OpenButton({ game, onOpen, className = '' }: { game: Game; onOpen: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${game.wishlist ? 'Editar desejo' : 'Editar jogo'}: ${game.title}`}
      className={`absolute inset-0 z-[1] cursor-pointer focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent-ink ${className}`}
    />
  );
}

export function GameCard({
  game,
  layout = 'grade',
  onOpen,
}: {
  game: Game;
  layout?: 'grade' | 'lista';
  onOpen: () => void;
}) {
  if (layout === 'lista') {
    return (
      <article
        data-testid="cartao-jogo"
        className="relative flex items-center gap-3 rounded-2xl border border-line bg-surface p-2.5 pr-4 hover:border-line-strong"
      >
        <OpenButton game={game} onOpen={onOpen} className="rounded-2xl" />
        <GameCover game={game} small sizes="56px" className="w-14 shrink-0 rounded-lg" />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-bold" title={game.title}>
            {game.title}
          </h3>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
            <PlatformDot platform={game.platform} />
            <span className="truncate">
              {game.platform}
              {media(game)}
              {game.genre && ` · ${game.genre}`}
            </span>
          </p>
        </div>
        <StatusPill status={game.status} className="hidden bg-page sm:inline" />
        <span className="w-16 shrink-0 text-right text-xs">{ratingText(game)}</span>
      </article>
    );
  }
  return (
    <article data-testid="cartao-jogo" className="group relative flex min-w-0 flex-col gap-2.5">
      <OpenButton game={game} onOpen={onOpen} className="rounded-xl" />
      <div className="relative">
        <GameCover
          game={game}
          className="rounded-xl shadow-sm transition group-hover:-translate-y-0.5 group-hover:shadow-md"
        />
        <StatusPill status={game.status} className="absolute top-2 left-2 bg-white/90 text-[#1d222a]" />
      </div>
      <div className="min-w-0">
        <h3 className="truncate text-sm font-bold" title={game.title}>
          {game.title}
        </h3>
        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
          <PlatformDot platform={game.platform} />
          <span className="truncate">
            {game.platform}
            {media(game)}
          </span>
          <span className="ml-auto shrink-0 text-ink">{ratingText(game)}</span>
        </p>
      </div>
    </article>
  );
}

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

export function GameCard({ game, layout = 'grade' }: { game: Game; layout?: 'grade' | 'lista' }) {
  if (layout === 'lista') {
    return (
      <article
        data-testid="cartao-jogo"
        className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-2.5 pr-4"
      >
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
    <article data-testid="cartao-jogo" className="flex min-w-0 flex-col gap-2.5">
      <div className="relative">
        <GameCover game={game} className="rounded-xl shadow-sm" />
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

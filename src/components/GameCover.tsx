// Capa do jogo: a da IGDB (em dois tamanhos, o navegador escolhe pela tela), a de outra fonte (coverUrl) ou, sem
// nenhuma, uma capa gerada com as cores do jogo e as iniciais do título. É decorativa (alt=""): o título está escrito ao lado.
import { initials } from '@/lib/format';
import { coverUrl, isCoverUrl, isImageId, palettes } from '@/lib/model';
import type { Game } from '@/lib/types';

type CoverGame = Pick<Game, 'title' | 'cover' | 'coverImage' | 'coverUrl'>;

export function GameCover({
  game,
  sizes = '(max-width: 767px) 46vw, 190px',
  className = '',
}: {
  game: CoverGame;
  sizes?: string;
  className?: string;
}) {
  const [from, mid, to] = palettes[(Number(game.cover) || 0) % palettes.length];
  const image = isImageId(game.coverImage) ? (
    <img
      src={coverUrl(game.coverImage, 't_cover_big')}
      srcSet={`${coverUrl(game.coverImage, 't_cover_big')} 264w, ${coverUrl(game.coverImage)} 528w`}
      sizes={sizes}
      alt=""
      loading="lazy"
      className="absolute inset-0 size-full object-cover"
    />
  ) : isCoverUrl(game.coverUrl) ? (
    <img src={game.coverUrl} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
  ) : null;
  return (
    <div
      aria-hidden="true"
      className={`@container relative grid aspect-[3/4] place-items-center overflow-hidden ${className}`}
      style={{ background: `linear-gradient(160deg, ${from} 0%, ${to} 100%)` }}
    >
      {image ?? (
        <span className="font-display text-[34cqw] leading-none font-extrabold tracking-tight" style={{ color: mid }}>
          {initials(game.title)}
        </span>
      )}
    </div>
  );
}

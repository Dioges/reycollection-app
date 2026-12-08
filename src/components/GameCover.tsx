// Capa do jogo: a da IGDB (em dois tamanhos, o navegador escolhe pela tela), a de outra fonte (coverUrl) ou, sem
// nenhuma, uma capa gerada com as cores do jogo e o título. É decorativa (alt=""): o título está escrito ao lado.
import { shortTitle } from '@/lib/format';
import { coverUrl, isCoverUrl, isImageId, palettes } from '@/lib/model';
import type { Game } from '@/lib/types';

type CoverGame = Pick<Game, 'title' | 'cover' | 'coverImage' | 'coverUrl'>;

export function GameCover({
  game,
  sizes = '(max-width: 767px) 46vw, 190px',
  className = '',
  small = false, // miniatura: sem o título na capa gerada
}: {
  game: CoverGame;
  sizes?: string;
  className?: string;
  small?: boolean;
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
      className={`relative flex aspect-[3/4] items-end overflow-hidden ${className}`}
      style={{ background: `linear-gradient(145deg, ${from} 0%, ${mid} 46%, ${to} 100%)` }}
    >
      {image ??
        (!small && (
          <span className="p-3 font-display text-[15px] leading-[1.05] font-extrabold text-white uppercase [text-shadow:0_2px_8px_#0006]">
            {shortTitle(game.title)}
          </span>
        ))}
    </div>
  );
}

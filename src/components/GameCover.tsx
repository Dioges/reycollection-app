// Capa do jogo: a da IGDB (um tamanho só, o mesmo guardado para uso offline), a de outra fonte (coverUrl) ou, sem
// nenhuma, uma capa gerada com as cores do jogo e as iniciais do título. É decorativa (alt=""): o título está escrito ao lado.
import { useState } from 'react';
import { useCollection } from '@/data/useCollection';
import { initials } from '@/lib/format';
import { coverSrc, palettes } from '@/lib/model';
import type { Game } from '@/lib/types';

type CoverGame = Pick<Game, 'title' | 'cover' | 'coverImage' | 'coverUrl'>;

export function GameCover({ game, className = '' }: { game: CoverGame; className?: string }) {
  const [from, mid, to] = palettes[(Number(game.cover) || 0) % palettes.length];
  const { status } = useCollection();
  const src = coverSrc(game);
  // Capa que não carregou (sem internet e fora do cache, ou fora do ar): mostra as iniciais, sem imagem quebrada e
  // sem pedir de novo. Se a falha foi sem conexão, tenta outra vez quando ela volta (status online).
  const [failed, setFailed] = useState<{ src: string; status: string } | null>(null);
  const retry = failed?.src === src && failed.status !== 'online' && status === 'online';
  const image =
    src && (failed?.src !== src || retry) ? (
      <img
        src={src}
        alt=""
        loading="lazy"
        onError={() => setFailed({ src, status })}
        className="absolute inset-0 size-full object-cover"
      />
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

// Detalhes de um jogo, só para consulta: é o que abre ao tocar num jogo quando não há conexão (o formulário de
// edição não abre offline). Mesma janela e mesma capa do formulário, sem campos nem botões de alteração.
import { useId, useRef } from 'react';
import { GameCover } from '@/components/GameCover';
import { PlatformDot } from '@/components/PlatformDot';
import { brDate, money } from '@/lib/format';
import type { Game } from '@/lib/types';
import { Modal } from './Modal';
import { BUTTON } from './styles';

export function GameDetails({ game, onClose }: { game: Game; onClose: () => void }) {
  const titleId = useId();
  const closeButton = useRef<HTMLButtonElement>(null);
  const rows: [string, string][] = [
    ['Status', game.status],
    ['Nota', game.rating === '' ? '' : `${game.rating}/10`],
    ['Gênero', game.genre],
    ['Mídia', game.wishlist ? '' : game.digital ? 'Digital' : 'Física'],
    ['Comprado em', game.date ? brDate(game.date) : ''],
    ['Finalizado em', game.finishedAt ? brDate(game.finishedAt) : ''],
    ['Preço', game.price > 0 ? money(game.price) : ''],
    ['Anotações', game.notes],
  ];
  return (
    <Modal labelledBy={titleId} onClose={onClose} initialFocus={closeButton} variant="folha">
      <div className="flex flex-col gap-4 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:p-6">
        <div className="flex gap-4">
          <GameCover game={game} className="w-24 shrink-0 rounded-[10px]" />
          <div className="min-w-0">
            <p className="text-[11px] font-bold tracking-[0.12em] text-accent-ink">
              {game.wishlist ? 'DESEJO' : 'JOGO'} · SOMENTE CONSULTA
            </p>
            <h2 id={titleId} className="mt-1 font-display text-lg leading-tight font-extrabold">
              {game.title}
            </h2>
            <p className="mt-1 flex items-center gap-1.5 text-[13px] text-muted">
              <PlatformDot platform={game.platform} />
              {game.platform}
            </p>
          </div>
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          {rows
            .filter(([, value]) => value)
            .map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="text-muted">{label}</dt>
                <dd className="min-w-0 break-words whitespace-pre-line">{value}</dd>
              </div>
            ))}
        </dl>
        <button ref={closeButton} type="button" onClick={onClose} className={`${BUTTON} md:self-end`}>
          Fechar
        </button>
      </div>
    </Modal>
  );
}

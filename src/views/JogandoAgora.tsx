// Destaque do topo da coleção: o jogo em andamento e a fila. Com um jogo só, ele ocupa o bloco inteiro; com dois
// ou mais, eles viram um carrossel (um por vez, setas e arrastar para o lado), do mais recente para o mais antigo.
import type { ReactNode } from 'react';
import { GameCover } from '@/components/GameCover';
import { Skeleton } from '@/components/Skeleton';
import { Icon } from '@/components/Icon';
import { PlatformDot } from '@/components/PlatformDot';
import { money } from '@/lib/format';
import type { Overview } from '@/lib/collection';
import type { Game } from '@/lib/types';
import { useGameActions } from '@/forms/gameActions';
import { useCarousel } from './useCarousel';
import { useFinishGame } from './useFinishGame';

const date = (iso: string) => iso.split('-').reverse().join('/');

const HEADING = 'text-[13px] font-bold text-accent-ink md:text-sm';
const SECTION = 'mb-6 rounded-2xl border border-line bg-surface p-3.5 md:p-5';

export function JogandoAgora({ summary }: { summary: Overview }) {
  const [game] = summary.playing;
  if (!game) return null;
  if (summary.playing.length > 1) return <Carousel summary={summary} />;
  return (
    <section aria-labelledby="jogando-agora" className={`${SECTION} lg:flex lg:gap-7`}>
      <PlayingGame
        game={game}
        heading={
          <h2 id="jogando-agora" className={HEADING}>
            Jogando agora
          </h2>
        }
      />
      <Queue summary={summary} />
    </section>
  );
}

function Carousel({ summary }: { summary: Overview }) {
  const games = summary.playing;
  const { track, index, prev, next } = useCarousel(games.length);
  const arrow =
    'grid size-10 place-items-center rounded-[10px] border border-field bg-surface text-ink hover:bg-page disabled:opacity-35 disabled:hover:bg-surface';
  return (
    <section aria-labelledby="jogando-agora" aria-roledescription="carrossel" className={SECTION}>
      <div className="mb-3 flex items-center gap-3">
        <h2 id="jogando-agora" className={HEADING}>
          Jogando agora
        </h2>
        {/* aria-live: leitores de tela anunciam o número quando a pessoa troca de jogo. */}
        <p aria-live="polite" className="text-[13px] text-muted" data-testid="jogando-posicao">
          {index + 1} de {games.length}
        </p>
        {/* No celular a troca é só arrastando: as setas aparecem a partir do tablet. */}
        <div className="ml-auto hidden gap-2 md:flex">
          <button type="button" aria-label="Jogo anterior" disabled={index === 0} onClick={prev} className={arrow}>
            <Icon name="anterior" />
          </button>
          <button
            type="button"
            aria-label="Próximo jogo"
            disabled={index === games.length - 1}
            onClick={next}
            className={arrow}
          >
            <Icon name="proximo" />
          </button>
        </div>
      </div>
      <div className="lg:flex lg:gap-7">
        {/* No celular cada cartão ocupa 88% da largura: a ponta do próximo aparece e mostra que dá para arrastar. */}
        <ul
          ref={track}
          className="relative flex min-w-0 flex-1 snap-x snap-mandatory gap-3 overflow-x-auto no-scrollbar scroll-smooth motion-reduce:scroll-auto md:gap-5"
        >
          {games.map((g, i) => (
            <li
              key={g.id}
              aria-roledescription="slide"
              aria-label={`${i + 1} de ${games.length}: ${g.title}`}
              className="w-[88%] flex-none snap-start md:w-full"
            >
              <PlayingGame game={g} />
            </li>
          ))}
        </ul>
        <Queue summary={summary} />
      </div>
    </section>
  );
}

// O bloco cinza que guarda o lugar do destaque enquanto a coleção carrega, da mesma altura que ele vai ter.
// O carrossel é mais alto que o destaque de um jogo só por causa da barra de cima (título, contador e setas).
export function PlayingSkeleton({ count }: { count: number }) {
  const height = count > 1 ? 'h-[242px] md:h-[270px]' : 'h-[210px] md:h-[218px]';
  return <Skeleton className={`mb-6 rounded-2xl ${height}`} />;
}

// Um jogo em andamento: capa, nome, detalhes e as ações. heading: o título da seção, quando fica junto do jogo.
function PlayingGame({ game, heading }: { game: Game; heading?: ReactNode }) {
  const finish = useFinishGame();
  const actions = useGameActions();
  const details = [game.genre, game.date && `Comprado em ${date(game.date)}`, game.price > 0 && money(game.price)];
  return (
    <div className="grid min-w-0 flex-1 grid-cols-[6rem_1fr] gap-x-4 gap-y-3 md:grid-cols-[132px_1fr] md:gap-x-7">
      <GameCover
        game={game}

        className="w-24 self-start rounded-[10px] md:row-span-2 md:w-[132px] md:rounded-xl"
      />
      <div className="flex min-w-0 flex-col gap-1.5 md:gap-2.5">
        {heading}
        <p className="font-display text-[17px] leading-tight font-extrabold md:text-[28px]">{game.title}</p>
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted md:text-sm">
          <span className="flex items-center gap-1.5">
            <PlatformDot platform={game.platform} />
            {game.platform}
          </span>
          {details.filter(Boolean).map((text) => (
            <span key={String(text)} className="hidden md:inline">
              {text}
            </span>
          ))}
        </p>
      </div>
      <div className="col-span-2 flex gap-2 md:col-span-1 md:self-end">
        {actions.canEdit && (
          <button
            type="button"
            onClick={() => void finish(game)}
            className="h-10 flex-1 rounded-[10px] bg-action px-3 text-xs font-semibold text-on-action hover:bg-action-hover md:px-4 md:text-sm"
          >
            Marcar como finalizado
          </button>
        )}
        <button
          type="button"
          onClick={() => actions.edit(game)}
          className="h-10 flex-none rounded-[10px] border border-field bg-surface px-3 text-xs text-ink hover:bg-page md:px-4 md:text-sm"
        >
          {actions.canEdit ? 'Editar' : 'Ver detalhes'}
        </button>
      </div>
    </div>
  );
}

// Quero jogar e finalizados, na coluna da direita das telas largas.
function Queue({ summary }: { summary: Overview }) {
  return (
    <div className="hidden w-56 flex-none flex-col gap-2.5 border-l border-line pl-6 lg:flex">
      <h3 className="mt-2 text-xs text-muted">Sua coleção</h3>
      <p className="flex flex-col gap-0.5" data-testid="resumo-lateral">
        <span className="font-display text-[26px] leading-none font-extrabold">
          {summary.queue} <span className="font-sans text-[13px] font-normal text-muted">quero jogar</span>
        </span>
        <span className="font-display text-[26px] leading-none font-extrabold">
          {summary.finished}{' '}
          <span className="font-sans text-[13px] font-normal text-muted">
            {summary.finished === 1 ? 'finalizado' : 'finalizados'}
          </span>
        </span>
      </p>
    </div>
  );
}

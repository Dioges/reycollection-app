// Destaque do topo da coleção: o jogo em andamento mais recente, os outros que estão sendo jogados e a fila.
import { GameCover } from '@/components/GameCover';
import { PlatformDot } from '@/components/PlatformDot';
import { money } from '@/lib/format';
import type { Overview } from '@/lib/collection';
import { useGameActions } from '@/forms/gameActions';
import { useFinishGame } from './useFinishGame';

const date = (iso: string) => iso.split('-').reverse().join('/');

export function JogandoAgora({ summary }: { summary: Overview }) {
  const finish = useFinishGame();
  const actions = useGameActions();
  const [game, ...others] = summary.playing;
  if (!game) return null;
  const details = [game.genre, game.date && `Comprado em ${date(game.date)}`, game.price > 0 && money(game.price)];
  return (
    <section
      aria-labelledby="jogando-agora"
      className="mb-6 grid grid-cols-[6rem_1fr] gap-x-4 gap-y-3 rounded-2xl border border-line bg-surface p-3.5 md:grid-cols-[132px_1fr] md:gap-x-7 md:p-5 lg:grid-cols-[132px_1fr_auto]"
    >
      <GameCover
        game={game}
        sizes="(max-width: 767px) 96px, 132px"
        className="w-24 self-start rounded-[10px] md:row-span-2 md:w-[132px] md:rounded-xl"
      />
      <div className="flex min-w-0 flex-col gap-1.5 md:gap-2.5">
        <h2 id="jogando-agora" className="text-[13px] font-bold text-accent-ink md:text-sm">
          Jogando agora
        </h2>
        <p className="font-display text-[17px] leading-tight font-extrabold md:text-[28px]">{game.title}</p>
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted md:text-sm">
          <span className="flex items-center gap-1.5">
            <PlatformDot platform={game.platform} />
            {game.platform}
          </span>
          {others.length > 0 && <span className="md:hidden">+{others.length} jogando</span>}
          {details.filter(Boolean).map((text) => (
            <span key={String(text)} className="hidden md:inline">
              {text}
            </span>
          ))}
        </p>
      </div>
      <div className="col-span-2 flex gap-2 md:col-span-1 md:self-end">
        <button
          type="button"
          onClick={() => void finish(game)}
          className="h-10 flex-1 rounded-[10px] bg-action px-3 text-xs font-semibold text-on-action hover:bg-action-hover md:px-4 md:text-sm"
        >
          Marcar como finalizado
        </button>
        <button
          type="button"
          onClick={() => actions.edit(game)}
          className="h-10 flex-none rounded-[10px] border border-field bg-surface px-3 text-xs text-ink hover:bg-page md:px-4 md:text-sm"
        >
          Editar
        </button>
      </div>
      <div className="hidden w-56 flex-col gap-2.5 border-l border-line pl-6 lg:row-span-2 lg:flex">
        {others.length > 0 && (
          <>
            <h3 className="text-xs text-muted">Também jogando</h3>
            <ul className="flex flex-col gap-2.5">
              {others.slice(0, 3).map((g) => (
                <li key={g.id} className="flex items-center gap-2.5 text-[13px]">
                  <GameCover game={g} sizes="36px" className="w-9 shrink-0 rounded-md" />
                  <div className="min-w-0">
                    <p className="truncate font-bold">{g.title}</p>
                    <p className="truncate text-muted">{g.platform}</p>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
        <h3 className="mt-2 text-xs text-muted">Na fila</h3>
        <p className="flex flex-col gap-0.5" data-testid="na-fila">
          <span className="font-display text-[26px] leading-none font-extrabold">
            {summary.queue} <span className="font-sans text-[13px] font-normal text-muted">quero jogar</span>
          </span>
          <span className="font-display text-[26px] leading-none font-extrabold">
            {summary.paused}{' '}
            <span className="font-sans text-[13px] font-normal text-muted">
              {summary.paused === 1 ? 'pausado' : 'pausados'}
            </span>
          </span>
        </p>
      </div>
    </section>
  );
}

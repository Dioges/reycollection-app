// Tela "Lista de desejos": os jogos que a pessoa quer ter. Clicar no cartão edita; "Comprei!" registra a compra
// e leva o jogo para a coleção.
import { GameCover } from '@/components/GameCover';
import { Icon } from '@/components/Icon';
import { AddButton, PageHeader } from '@/components/PageHeader';
import { PlatformDot } from '@/components/PlatformDot';
import { loadingShape } from '@/data/loadingShape';
import { useCollection } from '@/data/useCollection';
import { useGameActions } from '@/forms/gameActions';
import { wishes } from '@/lib/collection';
import { Skeletons } from '@/components/Skeleton';
import { BuyButton } from './BuyButton';

export function Desejos() {
  const { games, status } = useCollection();
  const actions = useGameActions();
  const list = wishes(games).sort((a, b) => b.addedAt - a.addedAt);
  const subtitle =
    status === 'connecting'
      ? 'Carregando…'
      : `${list.length} ${list.length === 1 ? 'jogo' : 'jogos'} no radar. Eles não contam na coleção até você comprar.`;
  return (
    <>
      <PageHeader title="Lista de desejos" subtitle={<span data-testid="contagem">{subtitle}</span>}>
        <AddButton onClick={() => actions.add(true)}>Adicionar desejo</AddButton>
      </PageHeader>
      {status === 'connecting' && loadingShape().wishes ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-5 xl:grid-cols-3">
          <Skeletons count={3} className="h-[137px] rounded-2xl md:h-[162px]" />
        </div>
      ) : list.length ? (
        <ul data-testid="jogos" className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-5 xl:grid-cols-3">
          {list.map((g) => (
            <li key={g.id}>
              <article
                data-testid="cartao-jogo"
                className="relative flex h-full gap-4 rounded-2xl border border-line bg-surface p-3.5 hover:border-line-strong md:p-4"
              >
                <button
                  type="button"
                  onClick={() => actions.edit(g)}
                  aria-label={`Editar desejo: ${g.title}`}
                  className="absolute inset-0 z-[1] rounded-2xl focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent-ink"
                />
                <GameCover game={g} small sizes="96px" className="w-20 shrink-0 rounded-[10px] md:w-24" />
                <div className="flex min-w-0 flex-col gap-1">
                  <h3 className="font-bold md:text-base">{g.title}</h3>
                  <p className="flex items-center gap-1.5 text-[13px] text-muted">
                    <PlatformDot platform={g.platform} />
                    {g.platform}
                    {g.digital && ' · Digital'}
                  </p>
                  {g.genre && <p className="text-[13px] text-muted">{g.genre}</p>}
                  <div className="mt-auto pt-2">
                    <BuyButton game={g} onBuy={actions.buy} />
                  </div>
                </div>
              </article>
            </li>
          ))}
          <li>
            <button
              type="button"
              onClick={() => actions.add(true)}
              className="flex min-h-32 w-full flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-line-strong text-sm text-muted hover:border-muted hover:text-ink md:h-full"
            >
              <Icon name="mais" className="size-6 text-ink" />
              Adicionar um jogo que você quer
            </button>
          </li>
        </ul>
      ) : (
        <div
          className={`rounded-2xl border border-dashed border-line-strong bg-surface px-6 py-10 text-center ${status === 'connecting' ? 'invisible' : ''}`}
        >
          <p className="font-display text-base font-bold">Sua lista está esperando por você</p>
          <p className="mt-1 text-sm text-muted">Guarde aqui os jogos que quer conhecer em breve.</p>
        </div>
      )}
    </>
  );
}

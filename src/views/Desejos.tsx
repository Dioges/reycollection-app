// Tela "Lista de desejos": os jogos que a pessoa quer ter. O "Comprei!" (levar para a coleção) chega na etapa 3,
// junto com o formulário.
import { GameCover } from '@/components/GameCover';
import { PageHeader } from '@/components/PageHeader';
import { PlatformDot } from '@/components/PlatformDot';
import { useCollection } from '@/data/useCollection';
import { wishes } from '@/lib/collection';

export function Desejos() {
  const { games, status } = useCollection();
  const list = wishes(games).sort((a, b) => b.addedAt - a.addedAt);
  const subtitle =
    status === 'connecting'
      ? 'Carregando…'
      : `${list.length} ${list.length === 1 ? 'jogo' : 'jogos'} no radar. Eles não contam na coleção até você comprar.`;
  return (
    <>
      <PageHeader title="Lista de desejos" subtitle={<span data-testid="contagem">{subtitle}</span>} />
      {list.length ? (
        <ul data-testid="jogos" className="grid gap-3 md:grid-cols-2 md:gap-5 xl:grid-cols-3">
          {list.map((g) => (
            <li key={g.id}>
              <article
                data-testid="cartao-jogo"
                className="flex gap-4 rounded-2xl border border-line bg-surface p-3.5 md:p-4"
              >
                <GameCover game={g} small sizes="96px" className="w-20 shrink-0 rounded-[10px] md:w-24" />
                <div className="flex min-w-0 flex-col gap-1">
                  <h3 className="font-bold md:text-base">{g.title}</h3>
                  <p className="flex items-center gap-1.5 text-[13px] text-muted">
                    <PlatformDot platform={g.platform} />
                    {g.platform}
                    {g.digital && ' · Digital'}
                  </p>
                  {g.genre && <p className="text-[13px] text-muted">{g.genre}</p>}
                </div>
              </article>
            </li>
          ))}
        </ul>
      ) : (
        status !== 'connecting' && (
          <div className="rounded-2xl border border-dashed border-line-strong bg-surface px-6 py-10 text-center">
            <p className="font-display text-base font-bold">Sua lista está esperando por você</p>
            <p className="mt-1 text-sm text-muted">Guarde aqui os jogos que quer conhecer em breve.</p>
          </div>
        )
      )}
    </>
  );
}

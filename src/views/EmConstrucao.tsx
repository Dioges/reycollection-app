// Tela provisória da etapa 1: mostra o título e quantos jogos a tela vai listar, provando que a casca, o tema e
// os dados estão ligados. As telas de verdade chegam nas próximas etapas da fase 4.
import { PageHeader } from '@/components/PageHeader';
import { VIEW_INFO, type View } from '@/app/routes';
import { useCollection } from '@/data/useCollection';

const plural = (n: number) => `${n} ${n === 1 ? 'jogo' : 'jogos'}`;

export function EmConstrucao({ view }: { view: View }) {
  const { status, games } = useCollection();
  const owned = games.filter((g) => !g.wishlist).length;
  const subtitle =
    status === 'connecting'
      ? 'Carregando a coleção…'
      : view === 'wishlist'
        ? `${plural(games.length - owned)} na lista de desejos`
        : `${plural(owned)} na coleção`;
  return (
    <>
      <PageHeader title={VIEW_INFO[view].title} subtitle={subtitle} />
      <div className="rounded-2xl border border-dashed border-line-strong bg-surface p-8 text-center">
        <p className="font-display text-base font-bold">Em construção</p>
        <p className="mt-1 text-sm text-muted">Esta tela chega nas próximas etapas da nova versão.</p>
      </div>
    </>
  );
}

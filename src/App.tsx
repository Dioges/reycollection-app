// Tela provisória: prova que a camada de dados (fase 3) conecta ao Supabase e lê a coleção.
// As telas de verdade chegam na fase 4, reproduzindo o visual do app atual.
import { useCollection } from '@/data/useCollection';

export default function App() {
  const { status, games, account, saveStatus } = useCollection();
  const wishlist = games.filter((g) => g.wishlist).length;
  return (
    <main className="grid min-h-screen place-items-center bg-stone-50 p-6 text-stone-800">
      <div className="max-w-md text-center">
        <p className="text-xs font-bold tracking-[0.2em] text-stone-400">EM CONSTRUÇÃO</p>
        <h1 className="mt-2 font-sans text-3xl font-bold tracking-tight">
          Rey Collection<span className="text-amber-400">.</span>
        </h1>
        <p className="mt-3 text-sm text-stone-500">
          A nova versão do app, em React. Enquanto isso, a coleção continua no app atual.
        </p>
        <dl className="mt-6 grid grid-cols-2 gap-x-4 gap-y-1 text-left text-sm" data-testid="diagnostico">
          <dt className="text-stone-400">Conexão</dt>
          <dd>{status}</dd>
          <dt className="text-stone-400">Conta</dt>
          <dd>{account ? (account.anonymous ? 'anônima' : account.name) : '—'}</dd>
          <dt className="text-stone-400">Jogos</dt>
          <dd>
            {games.length - wishlist} na coleção · {wishlist} desejados
          </dd>
        </dl>
        <p className="mt-4 text-xs text-stone-400">{saveStatus}</p>
      </div>
    </main>
  );
}

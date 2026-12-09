// Dono das janelas de jogo: abre o formulário (cadastro ou edição) e o "Comprei!" quando uma tela pede, e cuida
// da exclusão com "Desfazer". Fica em volta de todo o app, para qualquer tela (e o botão + do celular) usar.
import { type ReactNode, Suspense, useMemo, useState } from 'react';
import { idleLazy } from '@/app/idleLazy';
import { useCollectionStore } from '@/data/useCollection';
import type { Game } from '@/lib/types';
import { type GameActions, GameActionsContext } from './gameActions';

// As janelas ficam fora do arquivo principal (a tela inicial carrega mais rápido) e são baixadas logo depois de a
// página abrir, quando o navegador fica livre (idleLazy): na hora de abrir, já estão prontas.
const GameDialog = idleLazy(() => import('./GameDialog').then((m) => m.GameDialog));
const PurchaseDialog = idleLazy(() => import('./PurchaseDialog').then((m) => m.PurchaseDialog));

type Request =
  | { mode: 'add'; wishlist: boolean; id: number }
  | { mode: 'edit'; game: Game; searchCover: boolean; id: number }
  | { mode: 'buy'; game: Game; id: number };

let requestCount = 0;

export function GameActionsProvider({ children }: { children: ReactNode }) {
  const store = useCollectionStore();
  const [request, setRequest] = useState<Request | null>(null);

  // useMemo: as funções não mudam entre renderizações, então quem só usa as ações não redesenha à toa.
  const actions = useMemo<GameActions>(
    () => ({
      add: (wishlist = false) => setRequest({ mode: 'add', wishlist, id: ++requestCount }),
      edit: (game, options) =>
        setRequest({ mode: 'edit', game, searchCover: Boolean(options?.searchCover), id: ++requestCount }),
      buy: (game) => setRequest({ mode: 'buy', game, id: ++requestCount }),
    }),
    [],
  );
  const close = () => setRequest(null);

  // Devolve um jogo excluído à mesma posição da lista (botão Desfazer do aviso).
  async function restore(game: Game, index: number) {
    if (store.getSnapshot().games.some((g) => g.id === game.id)) return;
    const restored = { ...game, updatedAt: Date.now() };
    const ok = await store.commit(
      (list) => {
        const next = [...list];
        next.splice(Math.min(index, next.length), 0, restored);
        return next;
      },
      { changed: [game.id] },
    );
    store.notify(ok ? 'Jogo restaurado.' : 'Não foi possível restaurar o jogo.');
  }

  // Exclui na hora, sem perguntar; o aviso oferece Desfazer por alguns segundos.
  async function remove(game: Game) {
    close();
    const index = store.getSnapshot().games.findIndex((g) => g.id === game.id);
    const ok = await store.commit((list) => list.filter((g) => g.id !== game.id), { deleted: [game.id] });
    if (!ok) {
      if (store.getSnapshot().status !== 'offline') store.notify('Não foi possível excluir; o jogo foi restaurado.');
      return;
    }
    store.notify(`“${game.title}” excluído.`, { label: 'Desfazer', run: () => void restore(game, index) });
  }

  return (
    <GameActionsContext value={actions}>
      {children}
      <Suspense>
        {request?.mode === 'buy' && <PurchaseDialog key={request.id} game={request.game} onClose={close} />}
        {request && request.mode !== 'buy' && (
          <GameDialog
            key={request.id}
            mode={request.mode}
            game={request.mode === 'edit' ? request.game : null}
            wishlist={request.mode === 'add' && request.wishlist}
            searchCover={request.mode === 'edit' && request.searchCover}
            onClose={close}
            onDelete={(game) => void remove(game)}
          />
        )}
      </Suspense>
    </GameActionsContext>
  );
}

// Dono das janelas de jogo: abre o formulário (cadastro ou edição) e o "Comprei!" quando uma tela pede, e cuida
// da exclusão com "Desfazer". Fica em volta de todo o app, para qualquer tela (e o botão + do celular) usar.
import { type ReactNode, Suspense, useMemo, useState } from 'react';
import { idleLazy } from '@/app/idleLazy';
import { useCanEdit, useCollectionStore } from '@/data/useCollection';
import type { Game } from '@/lib/types';
import { type GameActions, GameActionsContext } from './gameActions';

// As janelas ficam fora do arquivo principal (a tela inicial carrega mais rápido) e são baixadas logo depois de a
// página abrir, quando o navegador fica livre (idleLazy): na hora de abrir, já estão prontas.
const GameDialog = idleLazy(() => import('./GameDialog').then((m) => m.GameDialog));
const PurchaseDialog = idleLazy(() => import('./PurchaseDialog').then((m) => m.PurchaseDialog));
const GameDetails = idleLazy(() => import('./GameDetails').then((m) => m.GameDetails));

type Request =
  | { mode: 'add'; wishlist: boolean; id: number }
  | { mode: 'edit'; game: Game; searchCover: boolean; id: number }
  | { mode: 'buy'; game: Game; id: number }
  | { mode: 'details'; game: Game; id: number };

let requestCount = 0;

type Store = ReturnType<typeof useCollectionStore>;

// Devolve um jogo excluído à mesma posição da lista (botão Desfazer do aviso).
async function restoreGame(store: Store, game: Game, index: number) {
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
async function removeGame(store: Store, game: Game) {
  const index = store.getSnapshot().games.findIndex((g) => g.id === game.id);
  const ok = await store.commit((list) => list.filter((g) => g.id !== game.id), { deleted: [game.id] });
  if (!ok) {
    if (store.getSnapshot().status !== 'offline') store.notify('Não foi possível excluir; o jogo foi restaurado.');
    return;
  }
  store.notify(`“${game.title}” excluído.`, { label: 'Desfazer', run: () => void restoreGame(store, game, index) });
}

export function GameActionsProvider({ children }: { children: ReactNode }) {
  const store = useCollectionStore();
  const [request, setRequest] = useState<Request | null>(null);

  const canEdit = useCanEdit();
  // useMemo: as funções só mudam quando a conexão muda, então quem só usa as ações não redesenha à toa.
  // Sem conexão (canEdit falso) cadastro, edição e compra não abrem: é uma das camadas da proteção da coleção.
  const actions = useMemo<GameActions>(
    () => ({
      canEdit,
      label: (game) =>
        canEdit ? `${game.wishlist ? 'Editar desejo' : 'Editar jogo'}: ${game.title}` : `Ver detalhes: ${game.title}`,
      add: (wishlist = false) => {
        if (canEdit) setRequest({ mode: 'add', wishlist, id: ++requestCount });
      },
      edit: (game, options) =>
        setRequest(
          canEdit
            ? { mode: 'edit', game, searchCover: Boolean(options?.searchCover), id: ++requestCount }
            : { mode: 'details', game, id: ++requestCount },
        ),
      buy: (game) => {
        if (canEdit) setRequest({ mode: 'buy', game, id: ++requestCount });
      },
      remove: (game) => {
        if (canEdit) void removeGame(store, game);
      },
    }),
    [canEdit, store],
  );
  const close = () => setRequest(null);

  return (
    <GameActionsContext value={actions}>
      {children}
      <Suspense>
        {request?.mode === 'buy' && <PurchaseDialog key={request.id} game={request.game} onClose={close} />}
        {request?.mode === 'details' && <GameDetails key={request.id} game={request.game} onClose={close} />}
        {(request?.mode === 'add' || request?.mode === 'edit') && (
          <GameDialog
            key={request.id}
            mode={request.mode}
            game={request.mode === 'edit' ? request.game : null}
            wishlist={request.mode === 'add' && request.wishlist}
            searchCover={request.mode === 'edit' && request.searchCover}
            onClose={close}
            onDelete={(game) => {
              close();
              actions.remove(game);
            }}
          />
        )}
      </Suspense>
    </GameActionsContext>
  );
}

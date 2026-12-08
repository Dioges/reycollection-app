// Ação "Marcar como finalizado": muda o status e põe a data de término de hoje (se ainda não houver uma),
// grava na coleção e avisa. Sem conexão, a store recusa e mostra o aviso dela.
import { useCollectionStore } from '@/data/useCollection';
import { todayLocal } from '@/lib/format';
import type { Game } from '@/lib/types';

export function useFinishGame() {
  const store = useCollectionStore();
  return async (game: Game) => {
    const ok = await store.commit(
      (games) =>
        games.map((g) =>
          g.id === game.id
            ? { ...g, status: 'Finalizado', finishedAt: g.finishedAt || todayLocal(), updatedAt: Date.now() }
            : g,
        ),
      { changed: [game.id] },
    );
    if (ok) store.notify(`${game.title} foi para os finalizados.`);
  };
}

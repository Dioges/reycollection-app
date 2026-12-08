// Ação "Trocar plataforma" da seleção em lote: grava a plataforma nova nos jogos escolhidos e oferece Desfazer.
// Devolve se gravou (a tela sai do modo de seleção só nesse caso).
import { useCollectionStore } from '@/data/useCollection';
import { plural } from '@/lib/format';
import { platformsToRestore, setPlatforms } from '@/lib/bulk';
import type { Game } from '@/lib/types';

export function useBulkPlatform() {
  const store = useCollectionStore();

  const write = (platforms: Map<string, string>) =>
    store.commit((games) => setPlatforms(games, platforms, Date.now()).games, { changed: [...platforms.keys()] });

  const failed = (text: string) => {
    if (store.getSnapshot().status !== 'offline') store.notify(text); // sem conexão, a store já avisou
  };

  return async (selected: Game[], platform: string): Promise<boolean> => {
    // A plataforma de antes de cada jogo que vai mudar: é o que o Desfazer devolve.
    const previous = new Map(selected.filter((g) => g.platform !== platform).map((g) => [g.id, g.platform]));
    if (!previous.size) {
      store.notify(`Os jogos selecionados já estão em “${platform}”.`);
      return false;
    }
    if (!(await write(new Map([...previous.keys()].map((id) => [id, platform]))))) {
      failed('Não foi possível trocar a plataforma; os jogos voltaram ao que eram.');
      return false;
    }
    store.notify(`${plural(previous.size, 'jogo passou', 'jogos passaram')} para “${platform}”.`, {
      label: 'Desfazer',
      run: async () => {
        const restore = platformsToRestore(store.getSnapshot().games, previous, platform);
        if (!restore.size || (await write(restore))) store.notify('Plataformas restauradas.');
        else failed('Não foi possível restaurar as plataformas.');
      },
    });
    return true;
  };
}

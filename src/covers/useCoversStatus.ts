// Liga o cache de capas (coverCache.ts) ao app: useCoverSync (uma vez, no AppShell) mantém as capas da coleção
// guardadas no aparelho, e useCoversStatus mostra o andamento no rodapé. O andamento fica numa variável do
// módulo, como o tema e os painéis: quem escuta, e useSyncExternalStore para o React acompanhar.
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { useCollection } from '@/data/useCollection';
import type { CoversStatus } from '@/data/statusLine';
import { COVER_CACHE, syncCovers, wantedCovers } from './coverCache';

let current: CoversStatus | null = null;
const listeners = new Set<() => void>();
const attempts = new Map<string, number>();
let generation = 0; // cada pedido novo invalida o anterior (a coleção ou a conexão mudou)
let running: Promise<void> = Promise.resolve();
let persistAsked = false;

function publish(next: CoversStatus): void {
  if (current && current.done === next.done && current.total === next.total && current.downloading === next.downloading)
    return;
  current = next;
  listeners.forEach((listener) => listener());
}

async function usedShare(): Promise<number | null> {
  try {
    const { usage, quota } = await navigator.storage.estimate();
    return usage && quota ? usage / quota : null;
  } catch {
    return null;
  }
}

function run(games: Parameters<typeof wantedCovers>[0], download: boolean): void {
  if (typeof caches === 'undefined') return; // sem Cache Storage (ou página sem https): o app segue sem as capas
  const mine = ++generation;
  running = running.then(async () => {
    if (mine !== generation) return; // já veio um pedido mais novo
    try {
      if (download && !persistAsked) {
        persistAsked = true;
        void navigator.storage?.persist?.().catch(() => {}); // pede ao navegador para não apagar sozinho
      }
      await syncCovers(games, await caches.open(COVER_CACHE), {
        fetch: (input, init) => fetch(input, init),
        download: download && !(navigator as { connection?: { saveData?: boolean } }).connection?.saveData,
        shouldStop: () => mine !== generation || !navigator.onLine,
        onProgress: publish,
        attempts,
        usedShare,
      });
    } catch (error) {
      console.warn('Capas offline', error); // armazenamento bloqueado ou cheio: o app segue, só sem a cópia
    }
  });
}

export function useCoverSync(): void {
  const { games, status, sync } = useCollection();
  // Só muda quando as capas usadas mudam (não a cada nota ou status alterado).
  const key = useMemo(() => wantedCovers(games).join(' '), [games]);
  const online = status === 'online' && sync === 'ok';
  useEffect(() => {
    if (status === 'connecting') return;
    if (status !== 'online') attempts.clear(); // quando a conexão voltar, as capas que falharam tentam de novo
    // Espera a página terminar de carregar: baixar capas não pode competir com o que a pessoa está vendo.
    const start = () => run(games, online);
    const handle = window.setTimeout(start, 1500);
    return () => window.clearTimeout(handle);
    // games só entra pela chave das capas: o resto do jogo não muda o que há para baixar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, online, status]);
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useCoversStatus = (): CoversStatus | null =>
  useSyncExternalStore(
    subscribe,
    () => current,
    () => null,
  );

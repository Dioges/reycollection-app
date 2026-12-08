// Cria a store da coleção, inicia a conexão e a disponibiliza para o app inteiro (useCollection).
// Também relê o banco quando a pessoa volta para a aba e recarrega quando a internet volta no modo offline,
// como o js/main.js do app atual.
import { type ReactNode, useEffect, useState } from 'react';
import { createBrowserStore } from './browserStore';
import type { CollectionStore } from './collectionStore';
import { CollectionContext } from './useCollection';

// store: para testes passarem uma store pronta; no app ela é criada aqui.
export function CollectionProvider({ store: given, children }: { store?: CollectionStore; children: ReactNode }) {
  // useState com função: cria a store só na primeira renderização, não a cada uma.
  const [store] = useState(() => given ?? createBrowserStore());

  useEffect(() => {
    void store.start();
  }, [store]);

  // Ao voltar para a aba, busca alterações feitas em outro dispositivo. Sem internet, recarrega quando ela voltar.
  // O return do efeito remove os ouvintes quando o componente sai da tela.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') void store.refreshFromRemote();
    };
    const onOnline = () => {
      if (store.getSnapshot().status === 'offline') location.reload();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onOnline);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onOnline);
    };
  }, [store]);

  return <CollectionContext value={store}>{children}</CollectionContext>;
}

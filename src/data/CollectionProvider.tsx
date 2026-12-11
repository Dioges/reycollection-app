// Cria a store da coleção, inicia a conexão e a disponibiliza para o app inteiro (useCollection).
// Também relê o banco quando a pessoa volta para a aba e confere a conexão quando o navegador avisa que ela
// caiu ou voltou (a store volta ao modo online sozinha, sem recarregar a página).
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

  // Ao voltar para a aba, busca alterações feitas em outro dispositivo (ou testa a conexão, se estava sem). Os
  // eventos online/offline do navegador só pedem um teste: quem decide o estado é a store, que confere o banco.
  // O return do efeito remove os ouvintes quando o componente sai da tela.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') void store.resume();
    };
    const onNetwork = () => void store.checkConnection();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onNetwork);
    window.addEventListener('offline', onNetwork);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onNetwork);
      window.removeEventListener('offline', onNetwork);
    };
  }, [store]);

  return <CollectionContext value={store}>{children}</CollectionContext>;
}

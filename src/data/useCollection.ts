// Hooks para os componentes usarem a coleção. A store fica num contexto do React (CollectionProvider), e
// qualquer componente abaixo dele a alcança sem receber nada por props.
import { createContext, useContext, useSyncExternalStore } from 'react';
import type { CollectionSnapshot, CollectionStore } from './collectionStore';

export const CollectionContext = createContext<CollectionStore | null>(null);

// A store, para chamar ações: commit, refreshFromRemote, authenticate, signOut.
export function useCollectionStore(): CollectionStore {
  const store = useContext(CollectionContext);
  if (!store) throw new Error('useCollectionStore precisa estar dentro de <CollectionProvider>.');
  return store;
}

// Só com o banco conectado dá para alterar a coleção; sem conexão ela é só para consulta. Toda tela que mostra
// uma ação de alteração decide por este hook (um lugar só), e a store recusa a gravação mesmo assim (commit).
export function useCanEdit(): boolean {
  return useCollection().status === 'online';
}

// O estado atual (jogos, conta, conexão, avisos). O componente redesenha quando ele muda.
// useSyncExternalStore é o jeito oficial do React de ler um estado que vive fora dele: inscreve o componente
// na store e pede o snapshot a cada aviso; se o objeto for o mesmo (===), nada redesenha.
export function useCollection(): CollectionSnapshot {
  const store = useCollectionStore();
  // O terceiro argumento é o snapshot usado ao gerar HTML fora do navegador (o teste do App usa renderToString).
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
}

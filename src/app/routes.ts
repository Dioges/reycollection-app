// Telas do app e navegação pelo hash da URL (#colecao), como no app atual: links antigos e favoritos continuam
// valendo, e o botão Voltar do navegador funciona sem configurar o servidor. #wishlist mantém o nome antigo.
import { useSyncExternalStore } from 'react';

export const VIEWS = ['inicio', 'colecao', 'wishlist', 'numeros'] as const;
export type View = (typeof VIEWS)[number];

// label: nome curto (abas do celular); title: título da página.
export const VIEW_INFO: Record<View, { label: string; title: string }> = {
  inicio: { label: 'Início', title: 'Visão geral' },
  colecao: { label: 'Coleção', title: 'Minha coleção' },
  wishlist: { label: 'Desejos', title: 'Lista de desejos' },
  numeros: { label: 'Números', title: 'Seus números' },
};

export function viewFromHash(hash: string): View {
  const name = decodeURIComponent(hash.replace(/^#/, ''));
  return (VIEWS as readonly string[]).includes(name) ? (name as View) : 'inicio';
}

function subscribe(notify: () => void) {
  addEventListener('hashchange', notify);
  return () => removeEventListener('hashchange', notify);
}

export function useView(): View {
  return useSyncExternalStore(
    subscribe,
    () => viewFromHash(location.hash),
    () => 'inicio',
  );
}

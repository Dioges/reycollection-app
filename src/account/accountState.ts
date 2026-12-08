// Abre e fecha a janela "Sua conta" de qualquer lugar (a barra de ícones no computador, a tela inicial no celular).
// Mesmo padrão do tema: uma variável do módulo, quem escuta, e useSyncExternalStore para o React acompanhar.
import { useSyncExternalStore } from 'react';

let open = false;
const listeners = new Set<() => void>();

export function setAccountOpen(value: boolean): void {
  if (open === value) return;
  open = value;
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

// O terceiro argumento é o valor sem navegador (renderização no servidor, usada nos testes): janela fechada.
export const useAccountOpen = () =>
  useSyncExternalStore(
    subscribe,
    () => open,
    () => false,
  );

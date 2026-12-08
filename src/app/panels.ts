// Qual janela "de ferramentas" está aberta: a da conta ou a da busca de capas (uma de cada vez). Qualquer parte do
// app abre uma (a barra de ícones, a tela inicial, a própria janela da conta), e o AppShell a mostra.
// Mesmo padrão do tema: uma variável do módulo, quem escuta, e useSyncExternalStore para o React acompanhar.
import { useSyncExternalStore } from 'react';

export type Panel = 'conta' | 'capas';

let current: Panel | null = null;
const listeners = new Set<() => void>();

export function openPanel(panel: Panel | null): void {
  if (current === panel) return;
  current = panel;
  listeners.forEach((listener) => listener());
}

export const closePanel = () => openPanel(null);

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

// O terceiro argumento é o valor sem navegador (renderização no servidor, usada nos testes): nenhuma aberta.
export const usePanel = () =>
  useSyncExternalStore(
    subscribe,
    () => current,
    () => null,
  );

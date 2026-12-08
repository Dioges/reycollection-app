// Tema claro/escuro. A fonte da verdade é a classe "dark" no <html> (o script do index.html a põe antes do React
// carregar); a escolha fica salva em rey-theme, a mesma chave do app atual. Um pequeno store fora do React
// avisa todos os botões de tema quando ele muda (há um na barra lateral e outro no topo do celular).
import { useSyncExternalStore } from 'react';
import type { KeyValueStorage } from '@/data/storage';

export type Theme = 'light' | 'dark';
export const THEME_KEY = 'rey-theme';

const listeners = new Set<() => void>();

export function currentTheme(root: Element = document.documentElement): Theme {
  return root.classList.contains('dark') ? 'dark' : 'light';
}

export function setTheme(
  theme: Theme,
  root: Element = document.documentElement,
  storage: KeyValueStorage = localStorage,
) {
  root.classList.toggle('dark', theme === 'dark');
  try {
    storage.setItem(THEME_KEY, theme);
  } catch {
    // Modo privado ou armazenamento cheio: o tema vale só até recarregar.
  }
  listeners.forEach((notify) => notify());
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => listeners.delete(notify);
}

export function useTheme() {
  const theme = useSyncExternalStore(
    subscribe,
    () => currentTheme(),
    () => 'light' as Theme,
  );
  const toggle = () => setTheme(theme === 'dark' ? 'light' : 'dark');
  return { theme, toggle };
}

// O Vitest roda sem navegador: um <html> e um localStorage de mentira bastam para testar a troca de tema.
import { describe, expect, it } from 'vitest';
import { memoryStorage, type KeyValueStorage } from '@/data/storage';
import { currentTheme, setTheme, THEME_KEY } from './theme';

function fakeRoot() {
  const classes = new Set<string>();
  const classList = {
    contains: (name: string) => classes.has(name),
    toggle: (name: string, on: boolean) => (on ? classes.add(name) : classes.delete(name), on),
  };
  return { classList } as unknown as Element;
}

describe('tema', () => {
  it('liga e desliga o escuro e guarda a escolha em rey-theme', () => {
    const root = fakeRoot();
    const storage = memoryStorage();
    expect(currentTheme(root)).toBe('light');

    setTheme('dark', root, storage);
    expect(currentTheme(root)).toBe('dark');
    expect(storage.getItem(THEME_KEY)).toBe('dark');

    setTheme('light', root, storage);
    expect(currentTheme(root)).toBe('light');
    expect(storage.getItem(THEME_KEY)).toBe('light');
  });

  it('troca o tema mesmo se o armazenamento recusar gravar', () => {
    const root = fakeRoot();
    const full = {
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    } as unknown as KeyValueStorage;
    setTheme('dark', root, full);
    expect(currentTheme(root)).toBe('dark');
  });
});

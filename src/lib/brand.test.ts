import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BRAND, isLegacyHost, newAddress } from './brand';

describe('marca', () => {
  it('o index.html usa o nome da marca (ele não importa o brand.ts)', () => {
    const html = readFileSync('index.html', 'utf8');
    expect(html).toContain(`<title>${BRAND.name}</title>`);
    expect(html).toContain(`name="apple-mobile-web-app-title" content="${BRAND.name}"`);
    expect(html).toContain(`content="${BRAND.themeColor}"`);
    expect(html).not.toContain(BRAND.legacyName);
  });

  it('só o endereço antigo é o legado', () => {
    expect(isLegacyHost('rey-collection.vercel.app')).toBe(true);
    expect(isLegacyHost('collectionera.vercel.app')).toBe(false);
    expect(isLegacyHost('localhost')).toBe(false);
  });

  it('o endereço novo mantém a tela', () => {
    expect(newAddress('#colecao')).toBe('https://collectionera.vercel.app/#colecao');
    expect(newAddress('')).toBe('https://collectionera.vercel.app/');
  });
});

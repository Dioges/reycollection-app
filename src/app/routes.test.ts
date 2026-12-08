import { describe, expect, it } from 'vitest';
import { viewFromHash } from './routes';

describe('viewFromHash', () => {
  it('reconhece as telas, inclusive o nome antigo #wishlist', () => {
    expect(viewFromHash('#colecao')).toBe('colecao');
    expect(viewFromHash('#wishlist')).toBe('wishlist');
    expect(viewFromHash('#numeros')).toBe('numeros');
  });

  it('cai na tela inicial sem hash ou com um hash desconhecido', () => {
    expect(viewFromHash('')).toBe('inicio');
    expect(viewFromHash('#')).toBe('inicio');
    expect(viewFromHash('#configuracoes')).toBe('inicio');
  });
});

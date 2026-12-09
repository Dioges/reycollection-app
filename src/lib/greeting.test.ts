import { describe, expect, it } from 'vitest';
import { greeting } from './greeting';

const at = (hour: number, minute = 0) => new Date(2026, 11, 9, hour, minute);

describe('greeting', () => {
  it('muda a saudação nos limites das 5h, 12h e 18h', () => {
    expect(greeting(at(4, 59), 'Fernando')).toBe('Boa noite, Fernando');
    expect(greeting(at(5), 'Fernando')).toBe('Bom dia, Fernando');
    expect(greeting(at(11, 59), 'Fernando')).toBe('Bom dia, Fernando');
    expect(greeting(at(12), 'Fernando')).toBe('Boa tarde, Fernando');
    expect(greeting(at(17, 59), 'Fernando')).toBe('Boa tarde, Fernando');
    expect(greeting(at(18), 'Fernando')).toBe('Boa noite, Fernando');
    expect(greeting(at(0), 'Fernando')).toBe('Boa noite, Fernando');
  });
  it('sem nome (sem conta ou conta anônima) chama de colecionador', () => {
    expect(greeting(at(9), '')).toBe('Bom dia, colecionador');
  });
  it('sem hora válida usa "Olá"', () => {
    expect(greeting(new Date(NaN), 'Fernando')).toBe('Olá, Fernando');
    expect(greeting(new Date(NaN), '')).toBe('Olá, colecionador');
  });
});

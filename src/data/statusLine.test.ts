import { describe, expect, it } from 'vitest';
import { statusLine } from './statusLine';

const base = { status: 'online', sync: 'ok', syncError: '', offlineSavedAt: null } as const;

describe('statusLine', () => {
  it('"online e atualizada" só com a sincronização concluída', () => {
    expect(statusLine(base)).toMatchObject({ tone: 'ok', text: 'Coleção online e atualizada' });
    for (const sync of ['syncing', 'pending', 'failed'] as const)
      expect(statusLine({ ...base, sync }).text).not.toBe('Coleção online e atualizada');
  });

  it('estados intermediários e de falha', () => {
    expect(statusLine({ ...base, sync: 'syncing' }).text).toBe('Sincronizando coleção…');
    expect(statusLine({ ...base, sync: 'pending' })).toMatchObject({
      tone: 'warn',
      text: 'Coleção online · Sincronização pendente',
    });
    expect(statusLine({ ...base, sync: 'failed', syncError: 'x' })).toMatchObject({
      tone: 'error',
      text: 'Não foi possível atualizar a coleção',
      detail: 'x',
    });
  });

  it('offline: somente consulta, com a data da cópia e o aviso de capas faltando', () => {
    const line = statusLine(
      { status: 'offline', sync: 'pending', syncError: '', offlineSavedAt: Date.UTC(2026, 11, 11, 15, 30) },
      { done: 3, total: 5, downloading: false },
    );
    expect(line).toMatchObject({ tone: 'warn', text: 'Coleção offline · Somente consulta' });
    expect(line.detail).toMatch(/^Dados de .*Algumas capas não estão salvas neste aparelho$/);
    expect(
      statusLine({ ...base, status: 'offline' }, { done: 5, total: 5, downloading: false }).detail,
    ).toBeUndefined();
  });

  it('sem conexão e sem cópia, e o andamento do download das capas', () => {
    expect(statusLine({ ...base, status: 'unavailable' }).text).toBe('Sem conexão e sem cópia local da coleção');
    expect(statusLine(base, { done: 120, total: 400, downloading: true }).detail).toBe(
      'Salvando capas para uso offline · 120 de 400',
    );
  });
});

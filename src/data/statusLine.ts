// A linha de estado do rodapé: o texto e o tom (a cor do círculo) que o estado da coleção pede.
// Função pura, para testar sem tela. O texto sempre diz o estado: a cor do círculo só reforça.
import type { CollectionSnapshot } from './collectionStore';

export type StatusTone = 'ok' | 'busy' | 'warn' | 'error';

export interface StatusLine {
  tone: StatusTone;
  text: string;
  detail?: string; // segunda linha, menor
}

// Capas guardadas neste aparelho: quantas já estão e quantas há no total (null enquanto não se sabe).
export interface CoversStatus {
  done: number;
  total: number;
  downloading: boolean;
}

const when = (savedAt: number | null) =>
  savedAt
    ? new Date(savedAt).toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';

export function statusLine(
  {
    status,
    sync,
    syncError,
    offlineSavedAt,
  }: Pick<CollectionSnapshot, 'status' | 'sync' | 'syncError' | 'offlineSavedAt'>,
  covers: CoversStatus | null = null,
): StatusLine {
  if (status === 'connecting' || status === 'closing') return { tone: 'busy', text: 'Conectando à coleção…' };
  if (status === 'unavailable') {
    return { tone: 'warn', text: 'Sem conexão e sem cópia local da coleção', detail: syncError || undefined };
  }
  if (status === 'offline') {
    const saved = when(offlineSavedAt);
    const incomplete = covers && covers.total > covers.done ? 'Algumas capas não estão salvas neste aparelho' : '';
    return {
      tone: 'warn',
      text: 'Coleção offline · Somente consulta',
      detail: [saved && `Dados de ${saved}`, incomplete].filter(Boolean).join(' · ') || undefined,
    };
  }
  // online
  const downloading =
    covers?.downloading && covers.total > covers.done
      ? `Salvando capas para uso offline · ${covers.done} de ${covers.total}`
      : undefined;
  if (sync === 'syncing') return { tone: 'busy', text: 'Sincronizando coleção…' };
  if (sync === 'pending')
    return { tone: 'warn', text: 'Coleção online · Sincronização pendente', detail: syncError || undefined };
  if (sync === 'failed')
    return { tone: 'error', text: 'Não foi possível atualizar a coleção', detail: syncError || undefined };
  return { tone: 'ok', text: 'Coleção online e atualizada', detail: downloading };
}

// O estado da coleção no rodapé: um círculo colorido e o texto (a cor nunca é o único sinal). O círculo só
// pulsa para quem não pediu menos movimento. O CoversStatus vem da fase das capas offline (src/covers).
import { useCollection } from '@/data/useCollection';
import { statusLine, type StatusTone } from '@/data/statusLine';
import { useCoversStatus } from '@/covers/useCoversStatus';

const DOT: Record<StatusTone, string> = {
  ok: 'bg-progress',
  busy: 'bg-muted motion-safe:animate-pulse',
  warn: 'bg-accent-ink',
  error: 'bg-[#c0392b] dark:bg-[#e8695c]',
};

export function ConnectionStatus() {
  const snapshot = useCollection();
  const line = statusLine(snapshot, useCoversStatus());
  return (
    <div data-testid="estado-salvamento" role="status" aria-live="polite" className="mt-12 text-xs text-muted">
      <p className="flex items-center gap-2">
        <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${DOT[line.tone]}`} />
        <span>{line.text}</span>
      </p>
      {line.detail && <p className="mt-1 pl-4">{line.detail}</p>}
    </div>
  );
}

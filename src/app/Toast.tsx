// Aviso rápido no pé da tela ("Jogo salvo", "Sem conexão"...), vindo de snapshot.notice. Some sozinho em 4 s.
// A região role="status" fica sempre na página: leitores de tela anunciam quando o texto dela muda.
import { useEffect, useState } from 'react';
import { useCollection } from '@/data/useCollection';

export const TOAST_MS = 4000;

export function Toast() {
  const { notice } = useCollection();
  const [hiddenId, setHiddenId] = useState<number | null>(null);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setHiddenId(notice.id), TOAST_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  const text = notice && notice.id !== hiddenId ? notice.text : '';
  return (
    <div
      role="status"
      data-testid="aviso"
      className="pointer-events-none fixed inset-x-0 bottom-20 z-30 flex justify-center px-4 md:bottom-6"
    >
      {text && <p className="rounded-lg bg-rail px-4 py-3 text-sm text-white shadow-lg">{text}</p>}
    </div>
  );
}

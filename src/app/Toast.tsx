// Aviso rápido no pé da tela ("Jogo salvo", "Sem conexão"...), vindo de snapshot.notice. Some sozinho: em 4 s, ou
// em 7 s quando tem um botão (como o "Desfazer"), para dar tempo de usar; textos longos ficam mais tempo.
// A região role="status" fica sempre na página: leitores de tela anunciam quando o texto dela muda.
import { useEffect, useState } from 'react';
import { useCollection } from '@/data/useCollection';

const toastDuration = (text: string, hasAction: boolean) => Math.max(hasAction ? 7000 : 4000, text.length * 60);

export function Toast() {
  const { notice } = useCollection();
  const [hiddenId, setHiddenId] = useState<number | null>(null);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setHiddenId(notice.id), toastDuration(notice.text, Boolean(notice.action)));
    return () => clearTimeout(timer);
  }, [notice]);

  const visible = notice && notice.id !== hiddenId ? notice : null;
  return (
    <div
      role="status"
      data-testid="aviso"
      className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex justify-center px-4 md:bottom-6"
    >
      {visible && (
        <p className="pointer-events-auto flex items-center gap-4 rounded-lg bg-rail py-2 pr-2 pl-4 text-sm text-white shadow-lg dark:ring-1 dark:ring-field">
          <span className="py-1">{visible.text}</span>
          {visible.action && (
            <button
              type="button"
              onClick={() => {
                setHiddenId(visible.id);
                visible.action!.run();
              }}
              className="h-9 rounded-md px-3 font-semibold text-accent hover:bg-white/10"
            >
              {visible.action.label}
            </button>
          )}
        </p>
      )}
    </div>
  );
}

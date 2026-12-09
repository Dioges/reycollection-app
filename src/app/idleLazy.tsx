// Como o lazy do React, mas o arquivo é baixado sozinho quando o navegador fica livre, logo depois de a página
// abrir. Com lazy puro, a primeira vez que alguém tocava em "Adicionar jogo" a janela levava uns 0,3 s para
// aparecer: o tempo de baixar o arquivo mais uma espera que o React faz antes de trocar o "carregando" pela janela.
// Aqui, quando o arquivo já chegou, o componente é desenhado direto, sem passar pelo Suspense.
import { type ComponentType, lazy } from 'react';

// Roda quando o navegador está ocioso (ou em 1,5 s, onde não existe requestIdleCallback, como no Safari antigo).
function whenIdle(task: () => void) {
  if (typeof window === 'undefined') return; // renderização no servidor (testes): não baixa nada
  if ('requestIdleCallback' in window) requestIdleCallback(task, { timeout: 4000 });
  else setTimeout(task, 1500);
}

export function idleLazy<P extends object>(load: () => Promise<ComponentType<P>>): ComponentType<P> {
  let Loaded: ComponentType<P> | null = null;
  let loading: Promise<ComponentType<P>> | null = null;
  const start = () =>
    (loading ??= load()
      .then((component) => (Loaded = component))
      .catch((error: unknown) => {
        loading = null; // falhou (sem internet?): a próxima tentativa baixa de novo
        throw error;
      }));
  const Lazy = lazy(() => start().then((component) => ({ default: component })));

  whenIdle(() => void start().catch(() => {}));

  return function IdleLazy(props: P) {
    return Loaded ? <Loaded {...props} /> : <Lazy {...props} />;
  };
}

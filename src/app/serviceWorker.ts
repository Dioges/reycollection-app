// Registra o service worker (/sw.js, gerado pelo vite-plugin-pwa no build: veja vite.config.ts), que guarda os
// arquivos do app para ele abrir sem internet e poder ser instalado.
// Quando sai uma versão nova, ela fica esperando: o app avisa com o botão "Atualizar", em vez de recarregar
// sozinho no meio de um cadastro.
import { useEffect } from 'react';
import { registerSW } from 'virtual:pwa-register';
import { useCollectionStore } from '@/data/useCollection';

// Cache dos arquivos do app antigo (o sw.js dele): o service worker novo ocupa o mesmo endereço e o substitui,
// mas não conhece esse cache. As capas que o antigo guardou (rey-covers-v1) continuam e são reaproveitadas.
const OLD_APP_CACHE = 'rey-app-v1';

let started = false; // o StrictMode roda os efeitos duas vezes em desenvolvimento: registra uma vez só

export function useServiceWorker() {
  const store = useCollectionStore();
  useEffect(() => {
    // No "npm run dev" não há service worker: ele guardaria arquivos que mudam a cada edição.
    if (started || import.meta.env.DEV || !('serviceWorker' in navigator)) return;
    started = true;
    void caches.delete(OLD_APP_CACHE).catch(() => {});
    const update = registerSW({
      onNeedRefresh: () =>
        store.notify('Há uma versão nova do app.', { label: 'Atualizar', run: () => void update(true) }),
      onRegisterError: (error: unknown) => console.warn('Service worker não registrado', error),
    });
  }, [store]);
}

// A store como o app usa no navegador: Supabase de verdade, localStorage, sessionStorage e location.
// Fica separada do CollectionProvider porque um arquivo .tsx de componente só deve exportar componentes
// (assim o "fast refresh" do Vite consegue atualizar a tela sem recarregar quando o arquivo muda).
import { CollectionStore } from './collectionStore';
import { createSupabaseClient } from './supabase';

export function createBrowserStore(): CollectionStore {
  return new CollectionStore({
    client: createSupabaseClient(),
    local: localStorage,
    session: sessionStorage,
    reload: () => location.reload(),
    redirectTo: () => `${location.origin}${location.pathname}`,
  });
}

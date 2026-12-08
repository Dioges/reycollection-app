// Cria o cliente do Supabase do app. Antes ele vinha de um <script> do CDN (window.supabase); agora é um pacote
// do npm (@supabase/supabase-js) importado normalmente, e o Vite o inclui no build.
import { createClient } from '@supabase/supabase-js';
import { STORAGE_KEYS, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from './config';
import type { Database, Db } from './database';

declare global {
  interface Window {
    supabase?: { createClient: typeof createClient }; // só nos testes de ponta a ponta (e2e/fixtures)
  }
}

// No build de testes (vite build --mode e2e), os testes injetam um Supabase simulado em window.supabase.
// No build normal, MODE é "production": a condição vira false já na compilação e o Vite descarta este
// caminho, então o app publicado não tem como usar um cliente de fora.
function clientFactory(): typeof createClient {
  if (import.meta.env.MODE === 'e2e' && window.supabase) return window.supabase.createClient;
  return createClient;
}

export function createSupabaseClient(): Db {
  return clientFactory()<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: {
      persistSession: true, // guarda a sessão no localStorage
      autoRefreshToken: true, // renova o token antes de expirar
      detectSessionInUrl: true, // conclui o login quando o Google/Apple devolve para a página
      storageKey: STORAGE_KEYS.auth, // a mesma chave do app atual: a sessão continua depois da troca
    },
  });
}

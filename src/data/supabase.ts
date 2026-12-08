// Cria o cliente do Supabase do app. Antes ele vinha de um <script> do CDN (window.supabase); agora é um pacote
// do npm (@supabase/supabase-js) importado normalmente, e o Vite o inclui no build.
import { createClient } from '@supabase/supabase-js';
import { STORAGE_KEYS, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from './config';
import type { Database, Db } from './database';

export function createSupabaseClient(): Db {
  return createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: {
      persistSession: true, // guarda a sessão no localStorage
      autoRefreshToken: true, // renova o token antes de expirar
      detectSessionInUrl: true, // conclui o login quando o Google/Apple devolve para a página
      storageKey: STORAGE_KEYS.auth, // a mesma chave do app atual: a sessão continua depois da troca
    },
  });
}

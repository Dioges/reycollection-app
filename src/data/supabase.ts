// Cria o cliente do Supabase do app, só com as três partes que ele usa:
//   - auth (@supabase/auth-js): login anônimo, Google/Apple e a sessão guardada no navegador;
//   - from (@supabase/postgrest-js): ler e gravar a tabela collections;
//   - functions (@supabase/functions-js): chamar a função igdb.
// O pacote completo (@supabase/supabase-js) também traz Realtime e Storage, que o app não usa e que deixavam
// o arquivo principal maior. Aqui montamos o mesmo cliente com as peças separadas.
import { AuthClient } from '@supabase/auth-js';
import { FunctionsClient } from '@supabase/functions-js';
import { PostgrestClient } from '@supabase/postgrest-js';
import { STORAGE_KEYS, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from './config';
import type { Database, Db } from './database';

type AuthOptions = NonNullable<ConstructorParameters<typeof AuthClient>[0]>;
type CreateClient = (url: string, key: string, options: { auth: AuthOptions }) => Db;

declare global {
  interface Window {
    supabase?: { createClient: CreateClient }; // só nos testes de ponta a ponta (e2e/fixtures)
  }
}

// Monta o cliente. Toda chamada ao banco e à função leva a chave pública (apikey) e, se a pessoa tem sessão,
// o token dela (Authorization): é assim que o banco sabe de quem é a coleção. Sem sessão, vai a própria chave.
const createClient: CreateClient = (url, key, options) => {
  const auth = new AuthClient({
    ...options.auth,
    url: `${url}/auth/v1`,
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  });

  const authFetch: typeof fetch = async (input, init) => {
    const { data } = await auth.getSession();
    const headers = new Headers(init?.headers);
    if (!headers.has('apikey')) headers.set('apikey', key);
    if (!headers.has('Authorization')) headers.set('Authorization', `Bearer ${data.session?.access_token ?? key}`);
    return fetch(input, { ...init, headers });
  };

  const rest = new PostgrestClient<Database>(`${url}/rest/v1`, { fetch: authFetch });
  return {
    auth,
    from: rest.from.bind(rest),
    functions: new FunctionsClient(`${url}/functions/v1`, { customFetch: authFetch }),
  };
};

// No build de testes (vite build --mode e2e), os testes injetam um Supabase simulado em window.supabase.
// No build normal, MODE é "production": a condição vira false já na compilação e o Vite descarta este
// caminho, então o app publicado não tem como usar um cliente de fora.
function clientFactory(): CreateClient {
  if (import.meta.env.MODE === 'e2e' && window.supabase) return window.supabase.createClient;
  return createClient;
}

export function createSupabaseClient(): Db {
  return clientFactory()(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: {
      persistSession: true, // guarda a sessão no localStorage
      autoRefreshToken: true, // renova o token antes de expirar
      detectSessionInUrl: true, // conclui o login quando o Google/Apple devolve para a página
      flowType: 'implicit', // o mesmo jeito de login que o pacote completo usava
      storageKey: STORAGE_KEYS.auth, // a mesma chave do app atual: a sessão continua depois da troca
    },
  });
}

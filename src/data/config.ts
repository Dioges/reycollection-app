// Endereço do projeto no Supabase e a chave publicável (anon). Os mesmos do app atual (supabase-config.js).
// A chave é pública por desenho: quem protege os dados são as políticas RLS de supabase/schema.sql,
// que só deixam cada usuário ler e gravar a própria coleção. Segredos de verdade (IGDB, TheGamesDB...)
// ficam só nos secrets da Edge Function, nunca aqui.
export const SUPABASE_URL = 'https://ckdionqrxycnxobbshmj.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_zlrk0VOV9DHP4ufp7uxGYA_IuBbxCwG';

// Chaves do navegador, iguais às do app atual: na troca (fase 6), quem já usa o app continua com a mesma
// sessão, a mesma cópia offline e a mesma lista de capas pendentes.
export const STORAGE_KEYS = {
  auth: 'rey-collection-auth', // sessão do Supabase (localStorage)
  offline: 'rey-collection-offline', // última coleção lida ou gravada (localStorage)
  legacy: 'rey-collection-v1', // coleção da época sem banco; migrada e apagada no primeiro acesso (localStorage)
  pendingAuth: 'rey-auth-pending-games', // jogos guardados antes de entrar numa conta (sessionStorage)
  pendingCovers: 'rey-covers-pending', // jogos para escolher a capa (localStorage)
} as const;

// Tipos do banco para o cliente do Supabase: com eles, client.from('collections') sabe quais colunas existem
// e o TypeScript reclama de um nome de coluna errado. Espelham a tabela de supabase/schema.sql.
// (O Supabase também gera esse arquivo sozinho com "supabase gen types"; aqui são só duas tabelas, então
// escrever à mão fica mais simples de ler.)
import type { GoTrueClient } from '@supabase/auth-js';
import type { FunctionsClient } from '@supabase/functions-js';
import type { PostgrestClient } from '@supabase/postgrest-js';
import type { Game } from '@/lib/types';

export interface Database {
  public: {
    Tables: {
      collections: {
        // O que o banco devolve. games é unknown de propósito: o conteúdo pode ter vindo de uma versão antiga
        // do app ou ter sido editado à mão, então sempre passa por normalizeGames antes de ser usado.
        Row: { user_id: string; games: unknown; updated_at: string; transferred_at: string | null };
        // O que o app grava: só jogos já normalizados.
        Insert: { user_id: string; games: Game[]; updated_at: string };
        Update: { games?: Game[]; updated_at?: string; transferred_at?: string | null };
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: { [_ in never]: never };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
}

export type CollectionRow = Database['public']['Tables']['collections']['Row'];
// O cliente que o app usa (montado em supabase.ts): login, a tabela e a função igdb.
export interface Db {
  auth: GoTrueClient; // o AuthClient do pacote (GoTrueClient é o nome do tipo dele)
  from: PostgrestClient<Database>['from'];
  functions: FunctionsClient;
}

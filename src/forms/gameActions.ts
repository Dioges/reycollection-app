// As ações sobre jogos que qualquer tela pode pedir: abrir o formulário (cadastro ou edição) e o "Comprei!".
// O GameActionsProvider guarda qual janela está aberta; as telas só chamam estas funções.
import { createContext, useContext } from 'react';
import type { Game } from '@/lib/types';

export interface GameActions {
  add: (wishlist?: boolean) => void;
  edit: (game: Game, options?: { searchCover?: boolean }) => void; // searchCover: já abre buscando a capa
  buy: (game: Game) => void;
}

export const GameActionsContext = createContext<GameActions | null>(null);

export function useGameActions(): GameActions {
  const actions = useContext(GameActionsContext);
  if (!actions) throw new Error('useGameActions precisa estar dentro do GameActionsProvider.');
  return actions;
}

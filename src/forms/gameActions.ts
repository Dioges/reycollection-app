// As ações sobre jogos que qualquer tela pode pedir: abrir o formulário (cadastro ou edição) e o "Comprei!".
// O GameActionsProvider guarda qual janela está aberta; as telas só chamam estas funções.
import { createContext, useContext } from 'react';
import type { Game } from '@/lib/types';

export interface GameActions {
  canEdit: boolean; // sem conexão a coleção é só para consulta: abrir um jogo mostra os detalhes, sem formulário
  label: (game: Game) => string; // nome do botão que abre o jogo ("Editar jogo: X" ou "Ver detalhes: X")
  add: (wishlist?: boolean) => void;
  edit: (game: Game, options?: { searchCover?: boolean }) => void; // searchCover: já abre buscando a capa
  buy: (game: Game) => void;
  remove: (game: Game) => void; // exclui na hora e avisa com "Desfazer" (sem conexão não faz nada)
}

export const GameActionsContext = createContext<GameActions | null>(null);

export function useGameActions(): GameActions {
  const actions = useContext(GameActionsContext);
  if (!actions) throw new Error('useGameActions precisa estar dentro do GameActionsProvider.');
  return actions;
}

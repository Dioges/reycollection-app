// Como era a coleção na última visita, pela cópia offline guardada no navegador. Serve só para escolher o que
// mostrar enquanto a coleção carrega: blocos cinzas (esqueletos) no lugar dos jogos, se havia jogos; ou o espaço
// da mensagem de "coleção vazia", se não havia. Assim a página não pula quando a coleção chega.
// (Sem cópia, como na primeira visita, o mais provável é a coleção vazia de quem acabou de chegar.)
import type { Game } from '@/lib/types';
import { readOfflineCopy } from './storage';

export interface LoadingShape {
  owned: boolean; // tinha jogos na coleção
  playing: boolean; // tinha jogo com status "Jogando"
  wishes: boolean; // tinha jogos na lista de desejos
}

let shape: LoadingShape | null = null;

export function loadingShape(): LoadingShape {
  if (shape) return shape;
  const copy = typeof localStorage === 'undefined' ? null : readOfflineCopy(localStorage);
  const games = (copy?.games ?? []) as Partial<Game>[];
  shape = {
    owned: games.some((g) => !g.wishlist),
    playing: games.some((g) => !g.wishlist && g.status === 'Jogando'),
    wishes: games.some((g) => g.wishlist),
  };
  return shape;
}

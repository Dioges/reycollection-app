// "Comprei!": abre o registro da compra de um desejo. O nome acessível diz qual jogo, porque a lista tem vários.
import { useCanEdit } from '@/data/useCollection';
import type { Game } from '@/lib/types';

export function BuyButton({ game, onBuy }: { game: Game; onBuy: (game: Game) => void }) {
  if (!useCanEdit()) return null; // sem conexão a lista é só para consulta
  return (
    <button
      type="button"
      onClick={() => onBuy(game)}
      aria-label={`Comprei! ${game.title}`}
      className="relative z-[2] h-11 shrink-0 rounded-[10px] bg-accent px-3.5 text-[13px] font-bold text-[#11151c] hover:brightness-95 md:h-9"
    >
      Comprei!
    </button>
  );
}

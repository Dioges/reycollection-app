// Ponto com a cor da família da plataforma (vermelho Nintendo, azul PlayStation...), sempre ao lado do nome
// escrito: a cor ajuda a bater o olho, mas não é a única pista.
import { platformFamily, type PlatformFamily } from '@/lib/platforms';

const FAMILY_COLORS: Record<PlatformFamily, string> = {
  nintendo: '#d63a3a',
  playstation: '#2f63c4',
  xbox: '#2e8b47',
  sega: '#4a4f9e',
  pc: '#5e6672',
  outro: '#8a9099',
};

export function PlatformDot({ platform }: { platform: string }) {
  return (
    <span
      aria-hidden="true"
      className="size-[7px] shrink-0 rounded-full"
      style={{ background: FAMILY_COLORS[platformFamily(platform)] }}
    />
  );
}

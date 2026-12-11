// Ponto com a cor da plataforma (src/lib/platformColors.ts), sempre ao lado do nome escrito: a cor ajuda a bater o
// olho, mas não é a única pista.
import { platformStyle } from './platformStyle';

export function PlatformDot({ platform }: { platform: string }) {
  return (
    <span aria-hidden="true" className="plat-bar size-[7px] shrink-0 rounded-full" style={platformStyle(platform)} />
  );
}

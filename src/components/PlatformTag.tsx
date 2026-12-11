// Etiqueta com o nome da plataforma, nas cores dela (fundo e texto próprios de cada tema).
import { platformStyle } from './platformStyle';

export function PlatformTag({ platform, className = '' }: { platform: string; className?: string }) {
  return (
    <span
      className={`plat-tag inline-flex max-w-full items-center rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${className}`}
      style={platformStyle(platform)}
    >
      <span className="truncate">{platform}</span>
    </span>
  );
}

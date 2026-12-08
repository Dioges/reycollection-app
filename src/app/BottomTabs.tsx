// Navegação do celular: abas fixas embaixo, ao alcance do polegar. Cada aba tem pelo menos 56 px de altura
// (o mínimo recomendado para toque é 44). O padding com env(safe-area-inset-bottom) afasta as abas da barra de
// gestos do iPhone.
import { Icon } from '@/components/Icon';
import { VIEW_INFO, VIEWS, type View } from './routes';

export function BottomTabs({ view }: { view: View }) {
  return (
    <nav
      aria-label="Principal"
      className="fixed inset-x-0 bottom-0 z-20 bg-rail pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="grid grid-cols-4">
        {VIEWS.map((v) => (
          <li key={v}>
            <a
              href={`#${v}`}
              aria-current={v === view ? 'page' : undefined}
              className="flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] font-semibold text-rail-muted aria-[current=page]:text-accent"
            >
              <Icon name={v} />
              {VIEW_INFO[v].label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

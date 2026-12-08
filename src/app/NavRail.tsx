// Navegação do computador (a partir de 768 px): barra fina de ícones à esquerda, sempre escura.
// No celular ela some (hidden) e as abas de baixo assumem; display:none também a tira da leitura de tela.
import { Icon } from '@/components/Icon';
import { useCollection } from '@/data/useCollection';
import { VIEW_INFO, VIEWS, type View } from './routes';
import { ThemeToggle } from './ThemeToggle';

const ITEM =
  'grid size-12 place-items-center rounded-xl text-rail-muted transition-colors hover:bg-white/5 hover:text-white ' +
  'aria-[current=page]:bg-rail-active aria-[current=page]:text-accent';

export function NavRail({ view }: { view: View }) {
  const { account } = useCollection();
  return (
    <nav
      aria-label="Principal"
      className="fixed inset-y-0 left-0 z-20 hidden w-[76px] flex-col items-center bg-rail py-5 md:flex"
    >
      <span
        aria-hidden="true"
        className="mb-8 grid size-10 place-items-center rounded-xl bg-accent font-display text-xl font-extrabold text-rail"
      >
        R
      </span>
      <ul className="flex flex-col gap-2">
        {VIEWS.map((v) => (
          <li key={v}>
            <a
              href={`#${v}`}
              aria-current={v === view ? 'page' : undefined}
              title={VIEW_INFO[v].title}
              className={ITEM}
            >
              <Icon name={v} />
              <span className="sr-only">{VIEW_INFO[v].label}</span>
            </a>
          </li>
        ))}
      </ul>
      <div className="mt-auto flex flex-col items-center gap-3">
        <ThemeToggle className={ITEM} />
        {account && (
          <span
            title={account.anonymous ? 'Conta anônima' : account.name}
            className="grid size-9 place-items-center rounded-full bg-[#d8c5a5] font-display text-sm font-extrabold text-[#423a31]"
          >
            {account.initial}
          </span>
        )}
      </div>
    </nav>
  );
}

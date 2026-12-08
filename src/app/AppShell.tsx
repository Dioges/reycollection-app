// Casca do app: navegação (barra de ícones no computador, abas no celular), topo do celular, conteúdo da tela,
// linha de estado do salvamento e o aviso rápido.
import { useEffect, type ReactNode } from 'react';
import { useCollection } from '@/data/useCollection';
import { BottomTabs } from './BottomTabs';
import { NavRail } from './NavRail';
import { VIEW_INFO, type View } from './routes';
import { ThemeToggle } from './ThemeToggle';
import { Toast } from './Toast';

export function AppShell({ view, children }: { view: View; children: ReactNode }) {
  const { saveStatus } = useCollection();

  useEffect(() => {
    document.title = `${VIEW_INFO[view].title} · Rey Collection`;
    scrollTo(0, 0); // trocar de tela começa do topo, como trocar de página
  }, [view]);

  return (
    <div className="min-h-dvh md:pl-[76px]">
      <a
        href="#conteudo"
        onClick={(event) => {
          // O hash é a rota; o foco vai ao conteúdo sem trocar de tela.
          event.preventDefault();
          document.getElementById('conteudo')?.focus();
        }}
        className="sr-only z-40 rounded-lg bg-rail px-4 py-3 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Pular para o conteúdo
      </a>
      <NavRail view={view} />
      <header className="flex items-center gap-3 px-4 pt-4 md:hidden">
        <span
          aria-hidden="true"
          className="grid size-9 place-items-center rounded-xl bg-rail font-display text-lg font-extrabold text-accent"
        >
          R
        </span>
        <span className="font-display text-lg font-extrabold tracking-tight">
          Rey Collection<span className="text-accent">.</span>
        </span>
        <ThemeToggle className="ml-auto grid size-11 place-items-center rounded-xl text-muted hover:bg-line" />
      </header>
      <main
        id="conteudo"
        tabIndex={-1}
        className="mx-auto w-full max-w-[1240px] px-4 pt-5 pb-28 outline-none md:px-10 md:pt-9 md:pb-10"
      >
        {children}
        <p data-testid="estado-salvamento" className="mt-12 text-xs text-muted">
          {saveStatus}
        </p>
      </main>
      <BottomTabs view={view} />
      <Toast />
    </div>
  );
}

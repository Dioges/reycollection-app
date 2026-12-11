// Casca do app: navegação (barra de ícones no computador, abas no celular), conteúdo da tela,
// linha de estado do salvamento e o aviso rápido.
import { type ReactNode, Suspense, useEffect } from 'react';
import { Icon } from '@/components/Icon';
import { BRAND } from '@/lib/brand';
import { useGameActions } from '@/forms/gameActions';
import { BottomTabs } from './BottomTabs';
import { ConnectionStatus } from './ConnectionStatus';
import { idleLazy } from './idleLazy';
import { MovedBanner } from './MovedBanner';
import { NavRail } from './NavRail';
import { closePanel, usePanel } from './panels';
import { VIEW_INFO, type View } from './routes';
import { useCoverSync } from '@/covers/useCoversStatus';
import { useServiceWorker } from './serviceWorker';
import { Toast } from './Toast';

// Fora do arquivo principal, baixadas logo depois de a página abrir (idleLazy).
const AccountDialog = idleLazy(() => import('@/account/AccountDialog').then((m) => m.AccountDialog));
const CoversDialog = idleLazy(() => import('@/covers/CoversDialog').then((m) => m.CoversDialog));

export function AppShell({ view, children }: { view: View; children: ReactNode }) {
  const actions = useGameActions();
  const panel = usePanel();
  useCoverSync(); // completa o cache de capas para a coleção abrir sem internet
  useServiceWorker(); // guarda o app para abrir sem internet e avisa quando há versão nova
  const addLabel = view === 'wishlist' ? 'Adicionar desejo' : 'Adicionar jogo';

  useEffect(() => {
    document.title = `${VIEW_INFO[view].title} · ${BRAND.name}`;
    scrollTo(0, 0); // trocar de tela começa do topo, como trocar de página
  }, [view]);

  return (
    <div className="group/app min-h-dvh md:pl-[76px]">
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
      <MovedBanner />
      <NavRail view={view} />
      <main
        id="conteudo"
        tabIndex={-1}
        className="mx-auto w-full max-w-[1240px] px-4 pt-5 pb-28 outline-none md:px-10 md:pt-9 md:pb-10"
      >
        {children}
        <ConnectionStatus />
      </main>
      {/* Botão + do celular: fica acima das abas, ao alcance do polegar. No computador, cada tela tem o seu. */}
      {actions.canEdit && (
        <button
          type="button"
          aria-label={addLabel}
          onClick={() => actions.add(view === 'wishlist')}
          className="fixed right-4 bottom-[calc(72px+env(safe-area-inset-bottom))] z-30 grid size-14 place-items-center rounded-[18px] bg-action text-accent dark:text-on-action shadow-[0_10px_24px_rgba(17,21,28,.35)] group-has-[[data-selecao]]/app:hidden md:hidden"
        >
          <Icon name="mais" className="size-7" />
        </button>
      )}
      <BottomTabs view={view} />
      <Toast />
      <Suspense>
        {panel === 'conta' && <AccountDialog onClose={closePanel} />}
        {panel === 'capas' && actions.canEdit && <CoversDialog onClose={closePanel} />}
      </Suspense>
    </div>
  );
}

// Raiz das telas: a casca (navegação, tema, estado) em volta da tela escolhida pelo hash da URL.
// Os filtros da coleção e o modo grade/lista ficam aqui, e não na tela, para sobreviverem à troca de tela.
import { useCallback, useEffect, useState } from 'react';
import { AppShell } from '@/app/AppShell';
import { GameActionsProvider } from '@/forms/GameActionsProvider';
import { useView } from '@/app/routes';
import { NO_FILTERS } from '@/lib/collection';
import { Colecao, type Layout } from '@/views/Colecao';
import { Desejos } from '@/views/Desejos';
import { Inicio } from '@/views/Inicio';
import { Numeros } from '@/views/Numeros';

export default function App() {
  const view = useView();
  const [filters, setFilters] = useState(NO_FILTERS);
  const [layout, setLayout] = useState<Layout>('grade');
  const [focusSearch, setFocusSearch] = useState(false);
  const searchFocused = useCallback(() => setFocusSearch(false), []);

  // Ctrl+K (ou ⌘K no Mac), de qualquer tela: abre a coleção com a busca em foco.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        location.hash = 'colecao';
        setFocusSearch(true);
      }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);

  return (
    <GameActionsProvider>
      <AppShell view={view}>
        {view === 'inicio' && (
          <Inicio
            onPickPlatform={(platform) => {
              setFilters({ ...NO_FILTERS, platform }); // abre a coleção só com esta plataforma
              location.hash = 'colecao';
            }}
          />
        )}
        {view === 'colecao' && (
          <Colecao
            filters={filters}
            onFiltersChange={setFilters}
            layout={layout}
            onLayoutChange={setLayout}
            focusSearch={focusSearch}
            onSearchFocused={searchFocused}
          />
        )}
        {view === 'wishlist' && <Desejos />}
        {view === 'numeros' && <Numeros />}
      </AppShell>
    </GameActionsProvider>
  );
}

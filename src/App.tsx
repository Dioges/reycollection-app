// Raiz das telas: a casca (navegação, tema, estado) em volta da tela escolhida pelo hash da URL.
import { AppShell } from '@/app/AppShell';
import { useView } from '@/app/routes';
import { EmConstrucao } from '@/views/EmConstrucao';

export default function App() {
  const view = useView();
  return (
    <AppShell view={view}>
      <EmConstrucao view={view} />
    </AppShell>
  );
}

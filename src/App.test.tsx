// Teste de fumaça: o componente principal renderiza com a coleção. renderToString gera o HTML sem precisar de
// um navegador (nem de um DOM simulado), o que basta para conferir que a montagem do app não quebra.
// A store recebe um Supabase falso, já conectado, com dois jogos.
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import App from './App';
import { CollectionStore } from './data/collectionStore';
import { CollectionContext } from './data/useCollection';
import { createFakeSupabase, fakeUser } from './data/fakeSupabase.test-util';
import { memoryStorage } from './data/storage';

describe('App', () => {
  it('monta a casca com a tela inicial, a contagem e o estado do salvamento', async () => {
    const fake = createFakeSupabase({ session: { user: fakeUser('u') } });
    fake.state.rows.set('u', {
      user_id: 'u',
      games: [
        { id: '1', title: 'Ico' },
        { id: '2', title: 'Okami', wishlist: true },
      ],
      updated_at: '2026-01-01T00:00:00.000Z',
      transferred_at: null,
    });
    const store = new CollectionStore({
      client: fake.client,
      local: memoryStorage(),
      session: memoryStorage(),
      reload: () => {},
      redirectTo: () => '/',
    });
    await store.start();
    const html = renderToString(
      <CollectionContext value={store}>
        <App />
      </CollectionContext>,
    );
    expect(html).toContain('Rey Collection');
    expect(html).toContain('Visão geral'); // sem hash (no servidor não há URL), a tela é a inicial
    expect(html).toContain('1 jogo na coleção');
    expect(html).toContain('Coleção sincronizada com o banco');
    expect(html.match(/aria-label="Principal"/g)).toHaveLength(2); // barra de ícones e abas do celular
  });
});

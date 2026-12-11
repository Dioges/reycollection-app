# Collection Era (antes Rey Collection)

Nova versão do [Rey Collection](https://github.com/dioges/reycollection), reescrita em React. O plano da migração está
no documento "Plano de migração – Rey Collection para Node.js + React". Fases 1 a 3 prontas: a base do projeto, as regras de
dados em `src/lib/` e a camada de dados em `src/data/`. A tela ainda é provisória. O app atual continua sendo o publicado até a troca (fase 6).

## Tecnologias

| Ferramenta                                                 | Para quê                                                               |
| ---------------------------------------------------------- | ---------------------------------------------------------------------- |
| [Vite](https://vite.dev)                                   | Servidor de desenvolvimento e build (gera um site estático em `dist/`) |
| [React](https://react.dev) + TypeScript                    | Interface e tipos                                                      |
| [Tailwind CSS 4](https://tailwindcss.com)                  | Estilos (plugin do Vite, sem arquivo de configuração)                  |
| [Vitest](https://vitest.dev)                               | Testes (usa a mesma configuração do Vite)                              |
| [oxlint](https://oxc.rs) e [Prettier](https://prettier.io) | Lint e formatação                                                      |
| [Supabase](https://supabase.com)                           | Banco, login e a Edge Function de pesquisa de jogos (`supabase/`)      |

## Desenvolvimento

É preciso o **Node.js 22.12 ou mais novo** (o Vitest exige; o `.nvmrc` pede o 24). Com o nvm para Windows:
`nvm install 24` e `nvm use 24`.

```sh
npm install
npm run dev        # abre em http://localhost:5173
```

| Comando             | O que faz                                                     |
| ------------------- | ------------------------------------------------------------- |
| `npm run build`     | Confere os tipos e gera o site em `dist/`                     |
| `npm test`          | Roda os testes uma vez (`npm run test:watch` fica observando) |
| `npm run lint`      | oxlint                                                        |
| `npm run typecheck` | Só a checagem de tipos                                        |
| `npm run format`    | Formata com o Prettier (`format:check` só confere)            |

O atalho `@/` aponta para `src/` (ex.: `import { x } from '@/lib/model'`), configurado em `vite.config.ts` e em
`tsconfig.app.json`.

## Camada de dados (`src/data/`)

| Arquivo                    | O que faz                                                                                |
| -------------------------- | ---------------------------------------------------------------------------------------- |
| `collectionStore.ts`       | Coleção, sessão, gravação com controle de versão, mesclagem em conflitos, entrar e sair  |
| `useCollection.ts`         | Hooks `useCollection()` (estado) e `useCollectionStore()` (ações)                        |
| `CollectionProvider.tsx`   | Cria a store, conecta e relê o banco ao voltar para a aba e confere a conexão            |
| `storage.ts`               | Cópia offline, jogos guardados antes do login e capas pendentes no navegador             |
| `igdb.ts`                  | Chamadas à Edge Function `igdb` (pesquisa, capas, filtros)                               |
| `config.ts`, `supabase.ts` | Endereço e chave publicável do Supabase e as chaves do navegador, iguais às do app atual |

A store não depende do React: os testes (`collectionStore.test.ts`) usam um Supabase falso em memória
(`fakeSupabase.test-util.ts`) para simular conflitos, quedas de rede e troca de conta em outra aba.

## Modos online e offline

- **Online** (`status: 'online'`): tudo funciona. **Offline** (`'offline'` com cópia, `'unavailable'` sem): só consulta.
  Não há fila de alterações para gravar depois; o que não pôde ser gravado é desfeito.
- **Quem decide** é a `CollectionStore` (`collectionStore.ts`), uma fonte só: `checkConnection()` testa o banco de
  verdade (lê a coleção), não só `navigator.onLine`. Cai para offline após **2 falhas de rede** seguidas e no mínimo
  3 s depois da última troca; enquanto está sem conexão testa de novo com intervalos de 1 s até 30 s; volta no primeiro
  sucesso, valida a sessão e relê a coleção, **sem recarregar a página**. Só erros de rede contam (`isNetworkError`):
  uma recusa do banco (nota, limite) não derruba a conexão. O estado de sincronização é `sync`:
  `ok | syncing | pending` (banco não respondeu) `| failed` (banco recusou).
- **Proteção das escritas**, em camadas: a interface esconde (`useCanEdit`); `GameActionsProvider` não abre
  cadastro, edição nem compra; `store.commit()` recusa fora do `online`; no banco valem as regras de sempre (RLS e
  trigger). Offline, tocar num jogo abre `GameDetails` (detalhes só para leitura). Se a conexão cai com um formulário
  aberto, ele continua preenchido, com aviso e Salvar desligado; o cadastro mantém o mesmo id entre tentativas (um
  reenvio não duplica o jogo).
- **Rodapé** (`ConnectionStatus`, texto em `statusLine.ts`): "Coleção online e atualizada" só com `sync: ok`; os
  outros estados têm texto próprio, e a cor do círculo apenas reforça.

### Capas offline

- Todas as telas pedem a mesma URL da IGDB (`coverUrl`, `t_cover_big_2x`): uma cópia por capa em `rey-covers-v1`, o
  mesmo cache do service worker (`CacheFirst`, sem limite de quantidade) e do app antigo. A causa das capas ausentes
  era a edição pedir um tamanho (`t_cover_small_2x`) que nenhuma lista pedia, o cache só guardar o que foi visto
  (`loading="lazy"`), o `srcset` pedir dois tamanhos e o teto de 1000 entradas.
- `src/covers/coverCache.ts` completa o cache em segundo plano (3 downloads por vez, 2 tentativas por capa e por
  sessão, zeradas quando a conexão volta; para a 80% da cota do navegador ou com "economia de dados") e apaga as
  capas da IGDB que nenhum jogo usa mais (capa trocada, jogo excluído), nunca com a coleção vazia. Pede
  `navigator.storage.persist()`.
- `GameCover` mostra as iniciais quando a imagem não carrega e tenta de novo quando a conexão volta. Capas de outras
  fontes (TheGamesDB, SteamGridDB) não têm CORS e não são guardadas: offline aparecem as iniciais.

### Limites

- O navegador pode apagar dados do site (o Safari, após uns dias sem uso; qualquer um com pouco espaço). Instalar como
  PWA e `persist()` ajudam, mas não garantem; a cópia offline e as capas são um reforço, não um arquivo permanente.
- As capas só baixam com o app aberto (Background Fetch não é amplamente suportado).
- Reversão: tudo é aditivo. O cache (`rey-covers-v1`) e as chaves do `localStorage` não mudaram de nome nem de
  formato, então voltar ao código anterior (`git revert` ou o deploy anterior na Vercel) funciona sem apagar dados;
  o app anterior só baixa de novo as capas de que precisar.

## Cores das plataformas

- Fonte única: `src/lib/platformColors.ts`. Cada plataforma tem uma cor-âncora (`ANCHORS`, pelo nome canônico de
  `PLATFORM_GROUPS`); sem âncora vale a neutra (`OTHER`). As variantes dos temas claro e escuro (barra e ponto 3:1,
  tag 4,5:1 contra o cartão) saem dela por conta, e `platformColors.test.ts` confere o contraste, a cobertura da
  lista e a distância para o verde de "Finalizado" e o âmbar do app. Plataforma nova: uma linha em `ANCHORS`.
- Na tela: `platformStyle()` põe as variáveis `--pl-*` no elemento e as classes `plat-bar`/`plat-tag`
  (`index.css`) escolhem a do tema. Ponto (`PlatformDot`), etiqueta (`PlatformTag`: detalhes, lista e formulário) e
  barras (`BarList`) usam a mesma função.
- Gráfico "Por plataforma" (Início): mostra todas as plataformas dos jogos possuídos (desejos ficam fora, como no
  "Total de jogos"), em ordem decrescente, com a barra proporcional à maior e o percentual sobre o total. Clicar abre
  a Coleção filtrada. O corte antigo em 6 plataformas era a causa de a soma não bater com a coleção.

## Edge Function e banco (`supabase/`)

A pasta veio do repositório antigo **com o histórico** (`git subtree`), então `git log` mostra os commits dela. A partir
da fase 1, mudanças na função `igdb` e no `schema.sql` são feitas **aqui**; o repositório antigo guarda uma cópia até a
troca. Publicar a função continua igual, rodando nesta pasta:

```sh
npx supabase functions deploy igdb --use-api
```

Testes da função (Deno): `deno test --no-lock --node-modules-dir=none supabase/functions/igdb/`. Os secrets
(`TWITCH_CLIENT_ID`, `TWITCH_CLIENT_SECRET`, `TGDB_API_KEY`, `STEAMGRIDDB_API_KEY`) ficam só no Supabase, nunca no
repositório.

## CI

O workflow `.github/workflows/ci.yml` roda formato, lint, tipos, testes e build do app, e os tipos e testes da função,
a cada push e pull request.

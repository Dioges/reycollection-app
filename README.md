# Rey Collection (app novo)

Nova versão do [Rey Collection](https://github.com/dioges/reycollection), reescrita em React. O plano da migração está
no documento "Plano de migração – Rey Collection para Node.js + React". Esta é a **fase 1**: a base do projeto, com uma
tela provisória. O app atual continua sendo o publicado até a troca (fase 6).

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

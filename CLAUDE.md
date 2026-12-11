# Collection Era (reycollection-app, antes Rey Collection)

SPA Vite 8 + React 19 + TypeScript 7 + Tailwind 4, com Supabase (auth, postgrest e a Edge Function `igdb` em `supabase/functions/igdb`, que é Deno). Veio da migração do app antigo (repositório `Dioges/ReyCollection`, arquivado no GitHub), concluída em 09/12/2026; produção em `rey-collection.vercel.app` (projeto `rey-collection` da Vercel, publica a cada push na `main`).

## Comandos (Node 22.12+; `.nvmrc` = 24)

- `npm run format:check` / `lint` (oxlint) / `typecheck` (`tsc -b`) / `test` (Vitest) / `build` / `e2e` (Playwright)
- O `node_modules` é instalado pelo WSL (binários linux-x64) e roda com o `node` do WSL (nvm, versão do `.nvmrc`). Não rode `npm install`/`npm run dev` pelo Windows: os binários nativos não combinam e o Vite quebra. Se o `node_modules` ficar com binários do outro sistema: `rm -rf node_modules && npm ci`. Detalhes em `~/.claude/projects/-mnt-c-Projetos-ReyCollection/memory/execucao-testes.md`.
- E2E: `npm run e2e` (Chromium do Playwright; precisa das bibliotecas do sistema, `playwright install-deps`).
- Nunca mate o `npm run dev` do usuário nem deixe servidor rodando.

## Convenções

- Marca (nome, slogan, endereços, cores) em `src/lib/brand.ts`; o `index.html` repete o nome (o `brand.test.ts` confere). Chaves do navegador (`rey-collection-*`), repositório, projeto Vercel e Supabase mantêm o nome antigo de propósito. Quem abre `rey-collection.vercel.app` vê o `MovedBanner` com o link para `collectionera.vercel.app`.
- Prettier: ponto e vírgula, aspas simples, largura 120. `supabase/` fica fora do Prettier.
- Testes e2e usam seletores por role ou `data-testid`.
- Arquivos que só diferem na caixa (`AccountDialog.tsx` vs `accountDialog.ts`) colidem no Windows: evite.
- `src/lib` é núcleo puro (sem React); `src/data` é a camada de dados; `src/forms`, `src/views`, `src/app` são UI.
- Nota só em jogo finalizado: a regra fica em `src/lib/model.ts` (`canRate`, `enforceRatingRule`, aplicada pela store antes de cada gravação) e no banco (trigger `collections_check_ratings` em `supabase/schema.sql`, testada com PGlite em `src/data/schema.test.ts`). Mudou o `schema.sql`? Ele não se aplica sozinho: rode o trecho no SQL Editor do Supabase.
- Explique cada passo em português, para estudo.
- Conversa no modo caveman por padrão (skill `caveman`: frases curtas e diretas, palavras simples). Código, mensagens de commit e documentação do repositório continuam em português normal.

## Claude Code

- Hooks em `.claude/hooks`: formatam com Prettier após editar e bloqueiam edição de arquivos gerados (`package-lock.json`, `dist*`, `test-results`).
- Toda checagem roda no subagente `verificador` (ou `/verificar`), que devolve só o resultado.

# Rey Collection (reycollection-app)

SPA Vite 8 + React 19 + TypeScript 7 + Tailwind 4, com Supabase (auth, postgrest e a Edge Function `igdb` em `supabase/functions/igdb`, que é Deno). Migração do app antigo (`../ReyCollection`); plano e fases nas notas de memória do projeto.

## Comandos (Node 22.12+; `.nvmrc` = 24)
- `npm run format:check` / `lint` (oxlint) / `typecheck` (`tsc -b`) / `test` (Vitest) / `build` / `e2e` (Playwright)
- O `node_modules` é instalado pelo Windows (binários nativos de win32). No WSL, rode as ferramentas do projeto com o Node 24 do Windows: `"/mnt/c/Program Files/nodejs/node.exe" node_modules/<ferramenta>`. O `node` do WSL (nvm, v24) serve para o resto, mas tsc, vite, oxlint e Playwright falham com ele. Detalhes em `~/.claude/projects/-mnt-c-Projetos-ReyCollection/memory/execucao-testes.md`.
- E2E no WSL: `WSLENV=PW_CHANNEL PW_CHANNEL=msedge` (usa o Edge; não rode `playwright install`).
- Nunca mate o `npm run dev` do usuário nem deixe servidor rodando.

## Convenções
- Prettier: ponto e vírgula, aspas simples, largura 120. `supabase/` fica fora do Prettier.
- Testes e2e usam seletores por role ou `data-testid`.
- Arquivos que só diferem na caixa (`AccountDialog.tsx` vs `accountDialog.ts`) colidem no Windows: evite.
- `src/lib` é núcleo puro (sem React); `src/data` é a camada de dados; `src/forms`, `src/views`, `src/app` são UI.
- Explique cada passo em português, para estudo.

## Claude Code
- Hooks em `.claude/hooks`: formatam com Prettier após editar e bloqueiam edição de arquivos gerados (`package-lock.json`, `dist*`, `test-results`).
- Toda checagem roda no subagente `verificador` (ou `/verificar`), que devolve só o resultado.

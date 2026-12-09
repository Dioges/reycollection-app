#!/bin/bash
# PostToolUse (Edit|Write): formata com o Prettier o arquivo que acabou de ser editado.
# O CI roda `prettier --check`; formatar na hora evita falha por formato.
f=$(python3 -c 'import json,sys; print(json.load(sys.stdin).get("tool_input",{}).get("file_path",""))')
case "$f" in
  *.ts|*.tsx|*.js|*.mjs|*.json|*.css|*.html|*.md|*.yml) ;;
  *) exit 0 ;;
esac
case "$f" in */supabase/*|*/dist/*|*/dist-e2e/*|*/node_modules/*|*/package-lock.json) exit 0 ;; esac
root="$(cd "$(dirname "$0")/../.." && pwd)"
source "$root/.claude/hooks/node-win.sh"
rel="${f#"$root"/}"  # caminho relativo: o node.exe do Windows não entende caminhos do WSL
cd "$root" && rey_node node_modules/prettier/bin/prettier.cjs --write --log-level warn "$rel" >&2 || true
exit 0

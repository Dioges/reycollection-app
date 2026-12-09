#!/bin/bash
# O node_modules do projeto é instalado pelo Windows (binários nativos de win32 do tsc, vite, oxlint, playwright),
# então as ferramentas do projeto rodam com o Node 24 do Windows. O `node` do WSL serve para o resto.
# Uso: source .claude/hooks/node-win.sh  →  define a função `rey_node`.
rey_node() {
  if [ -x "/mnt/c/Program Files/nodejs/node.exe" ]; then
    "/mnt/c/Program Files/nodejs/node.exe" "$@"
  else
    node "$@"
  fi
}

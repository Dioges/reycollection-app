#!/bin/bash
# O node_modules do projeto é instalado pelo WSL (binários nativos de linux-x64), então tudo roda com o `node` do WSL (nvm, versão do .nvmrc).
# Uso: source .claude/hooks/node.sh  →  define a função `rey_node`.
rey_node() { node "$@"; }

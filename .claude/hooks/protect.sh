#!/bin/bash
# PreToolUse (Edit|Write): bloqueia arquivos gerados. O lock só muda via `npm install`.
f=$(python3 -c 'import json,sys; print(json.load(sys.stdin).get("tool_input",{}).get("file_path",""))')
case "$f" in
  */package-lock.json|*/dist/*|*/dist-e2e/*|*/test-results/*|*/playwright-report/*)
    echo "Bloqueado: $f é gerado. Mude a origem (ou rode npm install) em vez de editar à mão." >&2
    exit 2 ;;
esac
exit 0

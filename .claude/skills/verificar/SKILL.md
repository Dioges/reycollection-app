---
name: verificar
description: Roda a sequência do CI (formato, lint, tipos, testes, build; e2e com "e2e") e resume o que passou ou falhou
disable-model-invocation: true
context: fork
agent: verificador
---

Rode as checagens do CI no `reycollection-app`: format, lint, tipos, testes unitários e build.
Se os argumentos incluírem "e2e", rode também o Playwright. Argumentos: $ARGUMENTS

Devolva só o resumo, no formato do seu agente.

---
status: testing
phase: 02-identidade-visual-no-law
source: [02-VERIFICATION.md]
started: 2026-11-28T13:08:58Z
updated: 2026-11-28T13:08:58Z
---

## Current Test

number: 1
name: Preview do link de produção no Discord e no WhatsApp
expected: |
  Colar https://blog-no-law.vercel.app numa conversa do Discord e numa do WhatsApp mostra a imagem do clã (banner/emblema e slogan) e o título "Blog No Law". Preview antigo é cache do app: anotar e conferir de novo mais tarde.
awaiting: user response

## Tests

### 1. Preview do link de produção no Discord e no WhatsApp
expected: O preview mostra a imagem do clã e o título "Blog No Law" (og:image absoluto 1200x630 já conferido em produção).
result: [pending]

### 2. Celular real nos dois temas
expected: Capa, Sobre, Regras e Privacidade com leitura confortável no claro e no escuro; menu ☰ (rótulo "Menu") abre e fecha; nada rola de lado; texto legível sobre a textura do pergaminho e perto das pétalas.
result: [pending]

### 3. Aprovação do autor: textos e emblema
expected: O autor aprova (ou pede ajuste) dos textos de Sobre, Regras e Privacidade e do recorte do emblema na capa (D-01: duas pontas pequenas de nuvem vermelha na borda de baixo e corte leve do aro preto nas laterais), do favicon na aba e da imagem de preview.
result: [pending]

### 4. Favicon .ico em navegador sem SVG
expected: Forçando /favicon.ico (ou num navegador sem favicon SVG), a aba mostra os dragões.
result: [pending]

## Summary

total: 4
passed: 0
issues: 0
pending: 4
skipped: 0
blocked: 0

## Gaps

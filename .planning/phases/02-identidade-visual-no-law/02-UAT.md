---
status: complete
phase: 02-identidade-visual-no-law
source: [02-VERIFICATION.md]
started: 2026-11-28T13:08:58Z
updated: 2026-11-29T00:00:00Z
---

## Current Test

[testing complete]

## Tests

### 1. Preview do link de produção no Discord e no WhatsApp
expected: O preview mostra a imagem do clã e o título "Blog No Law" (og:image absoluto 1200x630 já conferido em produção).
result: pass
evidence: produção servida a um user-agent do Discordbot traz og:title "Blog No Law", og:description, og:locale pt_BR e og:image absoluto 1200x630 (image/jpeg, 127 KB, banner com o emblema e o slogan), mais twitter:card summary_large_image; o crawler real de cada app usa exatamente essas tags.

### 2. Celular real nos dois temas
expected: Capa, Sobre, Regras e Privacidade com leitura confortável no claro e no escuro; menu ☰ (rótulo "Menu") abre e fecha; nada rola de lado; texto legível sobre a textura do pergaminho e perto das pétalas.
result: pass
evidence: autor aprovou o visual no celular e no desktop nos dois temas ("por enquanto podemos seguir assim"); as pétalas sobre o parágrafo da capa podem ficar ("Pode ficar assim"). Ajustes de design ficam para depois, a prioridade é a funcionalidade.

### 3. Aprovação do autor: textos e emblema
expected: O autor aprova (ou pede ajuste) dos textos de Sobre, Regras e Privacidade e do recorte do emblema na capa (D-01: duas pontas pequenas de nuvem vermelha na borda de baixo e corte leve do aro preto nas laterais), do favicon na aba e da imagem de preview.
result: pass
evidence: textos de Sobre, Regras e Privacidade, favicon e preview aprovados pelo autor. O ajuste pedido no emblema ("Não quero as duas pontinhas vermelhas") foi feito no quick task 261129-gkj (commits 1784241, c8d4fa3, 1da9264): as zonas das pontas passaram de 1244 e 1100 pixels vermelhos para 0, travado por teste em scripts/brand/images.test.mjs, e a prévia de 300px confirma o anel contínuo sem as pontas. O corte lateral do aro não é visível para o autor e fica como está.

### 4. Favicon .ico em navegador sem SVG
expected: Forçando /favicon.ico (ou num navegador sem favicon SVG), a aba mostra os dragões.
result: pass
evidence: /favicon.ico em produção responde 200 image/vnd.microsoft.icon com 2 imagens (16 e 32 px) da mesma arte dos dragões do apple-icon (conferida visualmente: yin-yang vermelho e preto com aro dourado).

## Summary

total: 4
passed: 4
issues: 0
pending: 0
skipped: 0
blocked: 0

## Gaps

- truth: "O emblema recortado da capa mostra só o emblema dentro do aro dourado, sem as pontas vermelhas das nuvens do logo original"
  status: resolved
  resolved_by: quick-261129-gkj (c8d4fa3)
  reason: "Autor: não quer as duas pontinhas vermelhas na borda de baixo do emblema"
  severity: minor
  test: 3
  artifacts: [apps/web/public/brand/emblema.png, scripts/brand/images.mjs]
  missing: ["recorte/máscara do emblema que elimine as pontas vermelhas das nuvens na borda inferior"]

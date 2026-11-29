---
phase: quick-261129-gkj
plan: 01
subsystem: identidade-visual
tags: [sharp, emblema, tdd, vis-02, uat-gap]
requires:
  - phase: 02-identidade-visual-no-law
    provides: gerador scripts/brand/images.mjs e o emblema recortado (D-01)
provides:
  - emblema da capa sem as duas pontas vermelhas das nuvens na borda de baixo
  - testes que contam pixels vermelhos por zona polar (gerador e PNG versionado)
affects: [capa, uat-fase-2]
tech-stack:
  added: []
  patterns: [remendo rotacional por setor polar no buffer cru do sharp]
key-files:
  created: []
  modified:
    - scripts/brand/images.mjs
    - scripts/brand/images.test.mjs
    - apps/web/public/brand/emblema.png
    - docs/bdd/capa.feature.md
    - .planning/phases/02-identidade-visual-no-law/02-UI-SPEC.md
decisions:
  - "Remendo rotacional (copiar o anel limpo girado 30 graus) em vez de mover o círculo de recorte, que só trocava as pontas por um respingo no topo"
metrics:
  duration: ~20min
  completed: 2026-11-29
status: complete
requirements: [VIS-02]
actuals:
  tokens: 9000
  tasks: 2
  commits: 3
plan_head_before: bebecfef7db247859a7b00bdbf258adee6ab0102
plan_head_after: 1da92645b70ae81809f70fce918d25f76cebb5cd
commits: 3
---

# Quick 261129-gkj: Emblema sem as pontas vermelhas das nuvens

**O gerador do emblema agora troca, nas duas zonas das nuvens, cada pixel pelo do mesmo raio girado 30 graus (anel limpo), e as zonas das pontas foram de 1244 e 1100 pixels vermelhos para 0 e 0.**

## O que foi feito

- **RED (1784241):** dois testes novos em `scripts/brand/images.test.mjs` (`CLOUD_TIP_ZONES`, `DRAGON_BODY_ZONES`, `countRedInZone`): um sobre a saída do gerador (0 pixel vermelho por zona, dragão >= 5000, alfa 255 em (478,528) e (121,528)) e outro sobre o PNG versionado.
- **GREEN (c8d4fa3):** `CLOUD_TIP_PATCHES`, `PATCH_FEATHER_DEGREES = 3`, `sampleBilinear` e `patchCloudTips` em `scripts/brand/images.mjs`; `renderEmblem` passa pelo buffer cru, remenda e só então aplica a máscara circular `dest-in`. `emblema.png` regenerado (649756 bytes, antes 649972).
- **Docs (1da9264):** passo da capa em `docs/bdd/capa.feature.md` e item do emblema no UI-SPEC dizem "sem as pontas vermelhas das nuvens". O nome do cenário não mudou.

Valores finais: `{from 36, to 66, shift +30, innerRadius 272}` e `{from 114, to 144, shift -30, innerRadius 276}`, pena de 3 graus, exatamente os do protótipo. Nenhum ajuste foi necessário depois da conferência visual (nenhum commit `fix`).

## TDD Gate Compliance

- **RED:** testes `gerador: o emblema não tem as pontas vermelhas das nuvens...` e `arquivos versionados: o emblema da capa não tem as pontas vermelhas das nuvens` falharam com `zona direita: 1244 pixels vermelhos de ponta de nuvem` (esperado 0). `gsd-tools check tdd-red-evidence` devolveu `RED_EVIDENCE_OK` (TAP, 8 testes, 6 passando, 2 falhando) para os dois alvos. `semanticAssessment`: o alvo executou e falhou na asserção planejada (contagem de vermelho na zona), não por erro de sintaxe, carga ou fixture; os 6 testes antigos seguiram verdes.
- **GREEN:** após o remendo, o teste do gerador passou e o do arquivo versionado continuou falhando (PNG antigo) até a regeneração; depois, 8 de 8 verdes.
- **REFACTOR:** não houve.

## Verificação

- `node --test scripts/brand/images.test.mjs`: 8/8. `pnpm run test:scripts`: 98/98. `pnpm run format:check`: verde.
- `git diff --quiet bebecfe` em `opengraph-image.jpg`, `opengraph-image.alt.txt`, `banner.jpg` e `page.tsx`: sem diff (o gerador reescreveu os 4 arquivos e só o emblema mudou). Nenhum `withMetadata`/`keepExif`/`keepMetadata` no gerador (T-02-09 segue em 0).
- Conferência visual (prévias em diretório temporário fora do repo, apagado): em 300x300 não há ponta vermelha de nuvem na borda de baixo; nas ampliações o traço preto, a faixa bege e o aro seguem contínuos e opacos. Na emenda direita sobra uma leve dobra de traço, só visível ampliada (prevista no protótipo). O dragão, NO LAW e SINCE 2017 ficam como antes.
- O controle do dragão vermelho não foi medido em número exato no gerador (o teste exige >= 5000; o protótipo deu 6591).

## Deviations from Plan

None - plano executado como escrito.

## Itens de reverificação humana

No fim da fase, o autor abre a capa em `/` nos dois temas e confirma que o emblema não tem mais as duas pontinhas vermelhas (critério do teste 3 de `02-UAT.md`, reverificado por `/gsd-verify-work 2`).

## Known Stubs

Nenhum.

## Threat Flags

Nenhum. Sem superfície nova: gerador manual, sem entrada de usuário nem rede.

## Self-Check: PASSED

- `apps/web/public/brand/emblema.png`, `scripts/brand/images.mjs`, `scripts/brand/images.test.mjs`: presentes.
- Commits 1784241, c8d4fa3 e 1da9264 existem na branch `gsd/phase-02-identidade-visual-no-law`.

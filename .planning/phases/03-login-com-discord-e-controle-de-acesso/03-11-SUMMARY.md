---
phase: 03-login-com-discord-e-controle-de-acesso
plan: 11
subsystem: auth
tags: [avisos, painel-mobile, sessao, cookie-uso-unico, nextjs, playwright]

requires:
  - phase: 03-login-com-discord-e-controle-de-acesso
    provides: "03-19 (AVISO_COOKIE, TIPOS_AVISO, callback grava nl_aviso), 03-10 (useSessao, ContaItens, /api/sessao, /api/sair)"
provides:
  - "lib/sessao.ts: AvisoWeb, tipoDeAviso, conviteDoDiscord; sessaoWebSchema com aviso opcional"
  - "GET /api/sessao devolve e apaga o aviso de uso único; POST /api/sair grava nl_aviso=saiu"
  - "components/conta/aviso-sessao.tsx: AvisoSessao e textoDoAviso (todas as frases da UI-SPEC)"
  - "MobileMenu com a seção 'Sua conta' (ContaNoPainel)"
  - "docs/bdd/avisos.feature.md e e2e/avisos.spec.ts"
affects: [03-12, 03-22]

actuals:
  tokens: 22000
  tasks: 3
  commits: 6

key-files:
  created:
    - apps/web/components/conta/aviso-sessao.tsx
    - apps/web/components/conta/aviso-sessao.test.tsx
    - apps/web/e2e/avisos.spec.ts
    - docs/bdd/avisos.feature.md
  modified:
    - apps/web/lib/sessao.ts
    - apps/web/lib/sessao.test.ts
    - apps/web/app/api/sessao/route.ts
    - apps/web/app/api/sair/route.ts
    - apps/web/app/layout.tsx
    - apps/web/components/mobile-menu.tsx
    - apps/web/components/mobile-menu.test.tsx

key-decisions:
  - "A seção 'Sua conta' do ☰ só entra no DOM com o painel aberto: o header do desktop já tem um menu-conta-painel e um item-sair, e o conta.spec (03-10) os acha por data-testid sem escopo; uma segunda cópia escondida quebraria o strict mode"
  - "SessaoWeb = SessaoBase & { aviso?: AvisoWeb }: o aviso independe do estado (saiu chega deslogado); o schema descarta aviso com tipo desconhecido sem derrubar a sessão e revalida o convite no cliente"
  - "conviteDoDiscord mora em lib/sessao.ts (arquivo do plano) e exige https://discord.gg/ ou https://discord.com/invite/, sem espaço, aspas, < > ou barra invertida"

requirements-completed: [AUTH-01, AUTH-02, AUTH-03]

duration: ~35min
completed: 2026-12-11
status: complete
commits: 6
plan_head_before: 565138d75011577c565ef196746710241d4000f4
plan_head_after: 6ccbf2542f95a2c345125c33bb0baaf166926280
---

# Phase 03 Plan 11: Avisos de sessão e conta no ☰ Summary

**Aviso de uso único (`nl_aviso`) lido e apagado por `GET /api/sessao` e mostrado sob o header com todas as variantes da UI-SPEC (membro, admin, moderador, não-membro com ou sem convite, Discord fora, saiu, rebaixou), mais a seção "Sua conta" no painel ☰ e o backstop de largura em 320, 375 e 412px.**

## Accomplishments

- Tracer: o membro que entra pela primeira vez vê as boas-vindas uma vez (recarregar não repete); o ☰ mostra "Entrar com Discord" de largura total (52px) para visitante e identidade, "Meu perfil" e "Sair" para quem entrou.
- Task 2: `textoDoAviso` completo; `/api/sair` grava `nl_aviso=saiu`; o não-membro vê o aviso com o link do convite em todo login (provado com saída e nova entrada); o rodapé continua sem link do Discord; Discord fora no primeiro login vira `role="alert"`; quem já foi conferido e entra com o Discord fora não vê aviso; o ✕ esconde e não volta ao recarregar.
- Task 3: 6 E2E (3 larguras x 2 temas) provam `scrollWidth <= innerWidth` deslogado, logado, ☰ fechado e aberto, nome de 100 caracteres e axe com o painel aberto. Passaram sem nenhuma mudança de CSS, então ficam como guarda.

## Task Commits

1. Task 1 RED (E2E tracer + BDD): `0994a63` (test); RED de unidade: `90d5b6f` (test)
2. Task 1 GREEN: `37cea4f` (feat)
3. Task 2 RED: `162f722` (test)
4. Task 2 GREEN: `fc74592` (feat)
5. Task 3 (guarda, passou sem GREEN): `6ccbf25` (test)

## Verificação

- `pnpm --filter @blog/web`: lint, `tsc --noEmit` e Prettier (arquivos tocados) limpos; Vitest 35 arquivos / 492 testes.
- E2E `bash scripts/e2e-local.sh e2e/avisos.spec.ts e2e/navegacao.spec.ts e2e/conta.spec.ts e2e/login.spec.ts`: 54 passaram, 22 pulados (mobile/desktop por desenho), `E2E_LOCAL_OK`.
- RED real do tracer observado: 4 falhas antes do GREEN (`avisos.spec.ts`).
- `grep -c discord.gg apps/web/components/site-footer.tsx` = 0.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Seção "Sua conta" montada só com o painel aberto**
- **Found during:** Task 1 (E2E)
- **Issue:** o plano manda o `data-testid="menu-conta-painel"` na seção do ☰, mas o `MenuConta` do desktop (sempre no DOM, escondido por CSS) já usa o mesmo testid e `item-sair`; `conta.spec.ts` (03-10, arquivo que o 03-22 vai mexer) os localiza sem escopo, e o primeiro teste do avisos também.
- **Fix:** `ContaNoPainel` só é renderizada com o painel aberto (o fechado não tem a seção no HTML; teste de unidade cobre). No `avisos.spec.ts` a seção é achada por `[data-testid="menu-conta-painel"][aria-label="Sua conta"]`. A frase do plano "a seção existe no HTML do painel" vale para o painel aberto.
- **Files modified:** apps/web/components/mobile-menu.tsx, apps/web/e2e/avisos.spec.ts
- **Commit:** 37cea4f

**2. [Rule 3 - Blocking] Convite validado em `lib/sessao.ts`, não em `lib/aviso.ts`**
- `aviso.ts` não está em `files_modified`; `conviteDoDiscord` e `tipoDeAviso` ficaram em `sessao.ts`.

### Observações sobre o TDD

- Task 3: os testes passaram na primeira execução, sem mudança de classes; não houve commit `feat` (o plano prevê esse caso). O RED de unidade da Task 1 foi só de 5 testes; o ciclo do tracer usou `textoDoAviso` só com `membro` e a Task 2 acrescentou o resto.
- O E2E "já conferido, Discord fora" depende de o Discord falso `modo: 'fora'` re-registrado valer no segundo login; passou.
- Dependência circular de módulos `mobile-menu` <-> `menu-conta` (o `escapeClosesMenu` já era importado pelo menu da conta); só há uso em tempo de render, sem efeito de carga.

## Known Stubs

Nenhum. `rebaixou` já tem texto e teste de unidade, mas quem grava `nl_aviso=rebaixou` é o fluxo de rebaixar a si mesmo (03-14).

## Threat Flags

Nenhum novo. T-03-39: o cookie só escolhe um tipo de `TIPOS_AVISO` (teste de unidade com payload de XSS; E2E de texto fixo). T-03-40: `conviteDoDiscord` (10 casos ruins em teste) e `rel="noopener noreferrer"` com `target="_blank"` (E2E). T-03-SC: nenhum pacote novo.

## Pendências

- `proxy.ts`/`security-headers.ts` (03-12) e `avatar.tsx`/`menu-conta.tsx`/`conta.spec.ts` (03-22) não foram tocados.
- Moderador no primeiro login não tem E2E (precisa de papel no banco); coberto por unidade em `textoDoAviso` e `avisoDoLogin` (03-19).

## Self-Check: PASSED

Arquivos criados e os 6 commits conferidos no branch `gsd/phase-03-login-com-discord-e-controle-de-acesso`; `test(03-11)` antes de cada `feat(03-11)`.

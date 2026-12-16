---
gsd_state_version: "1.0"
current_phase: 03
current_phase_name: Login com Discord e controle de acesso
status: executing
stopped_at: Phase 3 UI-SPEC approved
last_updated: "2026-12-07T01:25:16.453Z"
last_activity: 2026-12-06
last_activity_desc: Phase 03 execution started
state_head: dd91c377663e3239f7694c04410f113a3da6b409
progress:
  total_phases: 8
  completed_phases: 2
  total_plans: 53
  completed_plans: 28
  percent: 25
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-11-26)

**Core value:** Membros do clã conseguem publicar e reencontrar a história do grupo — posts com imagens/vídeos, organizados por ano e categoria, navegáveis por qualquer pessoa.
**Current focus:** Phase 03 — Login com Discord e controle de acesso

## Current Position

Phase: 03 (Login com Discord e controle de acesso) — EXECUTING
Plan: 1 of 25
Status: Executing Phase 03
Last activity: 2026-12-06 — Phase 03 execution started

Progress: [███░░░░░░░] 25%

## Performance Metrics

**Velocity:**
- Total plans completed: 28
- Average duration: -
- Total execution time: 0 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| 01 | 14 | - | - |
| 02 | 14 | - | - |

**Recent Trend:**
- Last 5 plans: -
- Trend: -

*Updated after each plan completion*
**Per-Plan Metrics:**

| Plan | Duration | Tasks | Files |
|------|----------|-------|-------|
| Phase 02 P09 | 45 min | 3 tasks | 6 files |

## Accumulated Context

### Decisions

Decisions are logged in PROJECT.md Key Decisions table.
Recent decisions affecting current work:

- [Roadmap]: 8 fases verticais (modo MVP); cada uma termina implantada e com os próprios testes verdes.
- [Roadmap]: A identidade visual (Fase 2) vem antes de qualquer tela real, e o login Discord (Fase 3) vem antes de qualquer conteúdo.
- [Roadmap]: A auditoria e os jobs (pg-boss) entram com a moderação (Fase 4); os comentários só depois das ferramentas de moderação (Fase 7).
- [Roadmap]: O SEC-02 (rate limit) é verificado em conjunto na Fase 7; cada fase aplica limite e validação às rotas que cria.
- [Roadmap]: Eras e conquistas ficam isoladas na Fase 8 (dependem só da Fase 6) e podem ser adiadas sem bloquear o lançamento.
- [Fase 1, concluída 2026-11-26]: produção no ar (Vercel iad1 + Render Virginia + Supabase us-east-1), `ci-ok` obrigatório, deploy no merge, backups cifrados diários. `TRUST_PROXY_HOPS=3` medido por sonda; o DSN do Sentry estava com chave errada e foi corrigido; plano B da Railway provado e apagado.
- [Fase 1]: Oracle descartada (exige CNPJ); API na Render (Virginia), plano B Railway em boot único; Supabase us-east-1, Vercel iad1. Só .claude/CLAUDE.md vai para o repo público. Repo público, branch por fase + PR, deploy automático. ORM: Prisma 7.10.1.
- [Phase 02]: [02-09] verify-remote-web.sh separa xframe de csp e usa só o caminho do og:image no host verificado; E2E local validado na imagem oficial do Playwright (Docker) antes do push

### Pending Todos

- Texto definitivo do Sobre o clã, escrito pelo autor (D-12, backlog).

### Blockers/Concerns

- [Fase 5] `sharp` num container de ~512 MB pode estourar memória.
- [Fase 5] Definir a política para GIFs animados: recusar, usar o primeiro quadro ou converter para WebP animado com limite.
- [Fase 7] Qualquer usuário Discord pode comentar, mas ban/mute e denúncia estão em "Ideias futuras". Mitigação: rate limit e remoção por moderador. Reavaliar antes de divulgar o blog.
- [Fase 2] RESOLVIDO (02-09): a home era só a página de status, sem CSS e sem CSP (01-UI-REVIEW.md, 13/24). A Fase 2 reconstruiu a home como capa estática, moveu o status para `/status` e pôs a CSP v1 no web.
- [Fase 4, BLOQUEANTE antes de aceitar conteúdo de usuário] A CSP v1 do web usa `'unsafe-inline'` em `script-src` (sem nonce); migrar para nonce por `proxy.ts` quando houver conteúdo de usuário (02-RESEARCH, Open Question 5; 02-REVIEW WR-02: avaliar nonce com `strict-dynamic` ou hashes e trocar a asserção de `security-headers.test.ts`). Em produção, conferir que o `.ts` importado pelo `next.config.ts` carrega na Vercel e que as rotas continuam estáticas.
- [Backlog 999.1] Backup sem retry em 5xx da API do GitHub (falhou em 2026-11-25).
- [Fases 3, 4, 5, 6] Há spikes indicados pela pesquisa; ver "Notas transversais" no ROADMAP.md.

### Quick Tasks Completed

| # | Description | Date | Commit | Directory |
|---|-------------|------|--------|-----------|
| 261128-f8e | Atualizar o parágrafo da capa para o texto do autor (Somos a No Law ... resiste até os dias de hoje para além do GTA ...) | 2026-11-28 | 56ebf5a | [261128-f8e-atualizar-o-par-grafo-da-capa-para-somos](./quick/261128-f8e-atualizar-o-par-grafo-da-capa-para-somos/) |
| 261129-gkj | Remover as duas pontas vermelhas de nuvem da borda inferior do emblema da capa (gap UAT 02 item 3) | 2026-11-29 | 1da9264 | [261129-gkj-remover-as-duas-pontas-vermelhas-de-nuve](./quick/261129-gkj-remover-as-duas-pontas-vermelhas-de-nuve/) |

## Deferred Items

Items acknowledged and deferred at milestone close, most recent first:

| Category | Item | Status | Deferred At | Milestone |
|----------|------|--------|-------------|-----------|
| *(none)* | | | | |

## Session Continuity

Last session: 2026-12-04T16:16:24.275Z
Stopped at: Phase 3 UI-SPEC approved
Resume file: .planning/phases/03-login-com-discord-e-controle-de-acesso/03-UI-SPEC.md

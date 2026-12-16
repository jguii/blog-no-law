---
phase: "3"
slug: "login-com-discord-e-controle-de-acesso"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: draft
nyquist_compliant: false
wave_0_complete: false
created: "2026-12-04"
---

# Phase 3 — Validation Strategy

> Contrato de validação da fase para amostrar o feedback durante a execução. Fonte: `03-RESEARCH.md` §"Validation Architecture".

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 4.1.12 (API: projetos `unit`, `http`, `int`; web: `unit`, `int`), Supertest 7.3.2, Playwright 1.65.1 + `@axe-core/playwright` 4.14.0 (E2E, só na CI), `node:test` para scripts da raiz |
| **Config file** | `apps/api/vitest.config.ts`, `apps/web/vitest.config.ts`, `apps/web/playwright.config.ts` (existem; o último ganha `webServer` para o proxy do GoTrue e o Discord falso) |
| **Quick run command** | `pnpm --filter @blog/shared test && pnpm --filter @blog/api test && pnpm --filter @blog/web test` |
| **Full suite command** | `docker compose -f compose.test.yaml up -d --wait && pnpm run verify` (local); job `ci-ok` na CI (inclui `e2e`) |
| **Estimated runtime** | ~120 segundos (rápido); suíte completa com Postgres real ~5 min; E2E só na CI |

---

## Sampling Rate

- **After every task commit:** o `<automated>` da tarefa (Vitest do pacote tocado) + `pnpm turbo run lint typecheck`
- **After every plan wave:** `docker compose -f compose.test.yaml up -d --wait && pnpm run verify`
- **Before `/gsd-verify-work`:** suíte completa verde e `ci-ok` verde no PR (E2E com axe nos dois temas e em 390 px)
- **Max feedback latency:** 120 segundos

---

## Per-Task Verification Map

> Semeado por requisito; o planner/executor detalha por tarefa (`{N}-{plan}-{task}`).

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 3-TBD | TBD | TBD | SEC-01 | T-3 (JWT) | Guard recusa sem token, expirado, forjado, `alg` `none`/HS256, `iss`/`aud` errados, sem identidade Discord | unit + http | `pnpm --filter @blog/api test` / `test:http` | ❌ W0 | ⬜ pending |
| 3-TBD | TBD | TBD | SEC-01 | T-3 (authz) | Papel vem do banco: mudança vale na próxima requisição, token antigo não importa | int | `pnpm --filter @blog/api test:integration` | ❌ W0 | ⬜ pending |
| 3-TBD | TBD | TBD | AUTH-01 | T-3 (sessão) | Login no Discord falso; cookie httpOnly; `provider_token` fora do cookie; `next` só caminho interno | unit + e2e | `pnpm --filter @blog/web test` / `test:e2e` | ❌ W0 | ⬜ pending |
| 3-TBD | TBD | TBD | AUTH-02 | — | Sair de qualquer página limpa os cookies | unit + e2e | `pnpm --filter @blog/web test` | ❌ W0 | ⬜ pending |
| 3-TBD | TBD | TBD | AUTH-03 | T-3 (fail-closed) | Com cargo ⇒ membro; sem cargo ⇒ comum; Discord fora ⇒ último estado; novo + falha ⇒ comum | unit + e2e | `pnpm --filter @blog/api test` | ❌ W0 | ⬜ pending |
| 3-TBD | TBD | TBD | AUTH-04 | T-3 (acesso) | Visitante lê tudo; `/admin/papeis` 404; rotas de escrita 401 | http + e2e | `pnpm --filter @blog/api test:http` | ❌ W0 | ⬜ pending |
| 3-TBD | TBD | TBD | AUTH-05 | T-3 (último admin) | Promover/rebaixar; último admin bloqueado (corrida com 2 transações); histórico append-only | int + e2e | `pnpm --filter @blog/api test:integration` | ❌ W0 | ⬜ pending |
| 3-TBD | TBD | TBD | AUTH-06 | — | Cargos novos ocultos, ordem por `position`, cor AA nos 2 temas | unit + e2e + axe | `pnpm --filter @blog/web test` | ❌ W0 | ⬜ pending |
| 3-TBD | TBD | TBD | SEC-04 (QA) | T-3 (RLS) | RLS/GRANT nas tabelas novas; `app_api` sem UPDATE/DELETE no histórico; anônimo no PostgREST não lê | int + CI | `pnpm --filter @blog/api test:integration` | ✅ estender `test/rls.int-spec.ts` | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `docs/bdd/login.feature.md`, `gate-membro.feature.md`, `papeis.feature.md` — cenários Dado/Quando/Então com tags `@unit`/`@int`/`@e2e`
- [ ] `packages/shared/src/{auth,perfil,papeis}.ts` + testes (SDD)
- [ ] Migration de identidade + estender `test/rls.int-spec.ts`, `verify-db-security.mjs` (`PROTECTED_TABLES`) e o teste de corrida do último admin
- [ ] Harness E2E: `apps/web/e2e/support/{fake-discord.mjs,auth-proxy.mjs,db.ts}`, GoTrue no job `e2e` do `ci.yml` e `webServer` no `playwright.config.ts`
- [ ] Atualizar os testes quebrados pelo Pitfall 13 (`e2e/navegacao.spec.ts`, `security-headers.test.ts`, Privacidade)
- [ ] Instalar os pacotes novos (depois do `checkpoint:human-verify`)

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Bot real consulta membro e cargos sem intent privilegiada (A1/A2) | AUTH-03, AUTH-06 | Depende do servidor real do clã e do token do bot | Spike com o bot real: `GET /guilds/{id}/members/{id}` (200 com cargos; 404 `10007` para quem não está) e `GET /guilds/{id}/roles` |
| Login real com o Discord em produção | AUTH-01 | OAuth do Discord não é automatizável | Entrar pelo site de produção, conferir cookie httpOnly, reabrir o navegador e sair |
| Configuração do Supabase de produção (Discord ligado, e-mail desligado, "sem e-mail" ligado, Site URL e allowlist) | AUTH-01 | Painel do Supabase | Conferir `/auth/v1/settings` depois da mudança |
| Texto da Privacidade (D-28) | AUTH-01 | Aprovação do autor | Checkpoint do plano |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 120s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending

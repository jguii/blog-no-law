---
phase: 03-login-com-discord-e-controle-de-acesso
plan: 05
subsystem: web-content
tags: [privacidade, conteudo, bdd, e2e, sentry-guard]
requires: [03-03]
provides:
  - "PRIVACIDADE com 5 seções (2 listas, 8 itens) aprovada pelo autor (D-28)"
  - "Guarda scripts/privacidade-guard.test.mjs (sem setUser / sendDefaultPii)"
affects: [apps/web/lib/conteudo.ts, apps/web/e2e/paginas.spec.ts]
key-files:
  created: [scripts/privacidade-guard.test.mjs]
  modified:
    - apps/web/lib/conteudo.ts
    - apps/web/lib/conteudo.test.ts
    - apps/web/app/privacidade/page.test.tsx
    - apps/web/e2e/paginas.spec.ts
    - docs/bdd/paginas-institucionais.feature.md
decisions:
  - "Autor escolheu a opção a: proposta da UI-SPEC com uma única frase trocada (e-mail honesto, D-27)"
status: complete
commits: 2
plan_head_before: 41bd372de7194f1808fd89fb7415e35a2469c8db
plan_head_after: 5836085c4ad379b3a9c8a5baeb19ecd3a9a6204a
completed: 2026-12-11
---

# Phase 3 Plan 05: Privacidade com Discord Summary

Política de Privacidade reescrita para o login com Discord, no texto aprovado pelo autor, com testes de unidade, E2E (inclui 320px nos dois temas), cenário BDD e uma guarda que impede `setUser`/`sendDefaultPii` do Sentry.

## Tasks

| Task | Nome | Commit |
|------|------|--------|
| 1 | Autor aprova o texto (checkpoint:decision, opção "a") | (decisão, sem commit) |
| 2 | Tracer: RED | 630da7b `test(03-05)` |
| 2 | Tracer: GREEN | 5836085 `feat(03-05)` |

## Texto final aprovado (palavra por palavra)

**h1:** Política de Privacidade

**Abertura:** Este site é o espaço do clã No Law para guardar e mostrar a nossa história. Para ler, não precisa entrar. Para entrar, o site usa a sua conta do Discord.

**h2 O que o site guarda** (lista)
1. A sua escolha de tema (claro ou escuro), salva no seu próprio navegador para a próxima visita.
2. Se você entrar, a sua sessão, salva no seu navegador para você não precisar entrar de novo a cada visita. Ela vale até você sair.
3. Se você entrar, estes dados do seu Discord: o ID da conta, o seu @, o nome que aparece no servidor do clã, o seu avatar e os cargos que você tem lá.
4. Registros técnicos da hospedagem, como data, hora e endereço de acesso, usados para manter o site no ar e investigar problemas.
5. Avisos automáticos de erro, sem dados pessoais, para a gente corrigir o que quebrar.

**h2 Para que serve o login** (lista)
1. Mostrar quem você é no blog: nome, avatar e as insígnias dos seus cargos.
2. Saber se você é do clã. Um bot do clã confere os seus cargos no servidor quando você entra e uma vez por dia. Só quem tem o cargo do clã publica.
3. Guardar quem mudou o papel de quem no blog, para os admins acompanharem.

**h2 O que fica público:** Membros, moderadores e admins têm um perfil no blog com nome, avatar, @, as insígnias escolhidas pelos admins e desde quando estão no blog. Quem entrou, mas não é do clã, não tem página pública.

**h2 O que o site não faz:** Não vende os seus dados e não usa nada disso para propaganda. Não lê as suas mensagens nem vê de quais outros servidores você participa. O e-mail da sua conta do Discord, quando existe, fica só no serviço de login: não aparece no blog e não é usado para nada. Os serviços que o site usa (hospedagem, login e aviso de erros) recebem só o necessário para funcionar.

**h2 Seus dados, sua escolha:** Você pode sair quando quiser pelo menu da sua conta. Para apagar os seus dados do blog, peça a um admin do clã.

**Fecho:** Dúvidas sobre os seus dados? Fale com um admin do clã.

(Sem "LGPD" e sem "cookie". Saíram "Por enquanto ele não pede cadastro." e "Quando o login com o Discord chegar, esta página explica o que muda.". A única diferença da proposta da UI-SPEC é a frase do e-mail, trocada pelo autor.)

## Verificação

- Vitest web: 25 arquivos, 382 testes verdes (RED falhou em 11 antes do GREEN).
- `node --test scripts/privacidade-guard.test.mjs`: 3/3 (nasce verde, como previsto no plano).
- `bash scripts/e2e-local.sh e2e/paginas.spec.ts`: 10 passed, `E2E_LOCAL_OK` (8 listitems, h2 aprovados, 320px nos dois temas, axe limpo, chromium e mobile).
- `pnpm --filter @blog/web lint`: limpo. Prettier aplicado nos arquivos tocados.
- Critérios: "Por enquanto ele não pede cadastro" em conteudo.ts = 0; lgpd/cookie em conteudo.ts = 0; `toHaveCount(8)` = 1; commit `test` antes do `feat`.

## Deviations from Plan

None - plan executed exactly as written. Observação: o teste de 320px do E2E virou um cenário próprio da Privacidade (viewport 320x800, dois temas), além do cenário "cabem no celular" já existente.

## Known Stubs

None.

## Threat Flags

None. T-03-16 mitigado pela guarda e pela frase do e-mail.

## Self-Check: PASSED

Arquivos e commits 630da7b e 5836085 existem na branch.

---
phase: 03
fixed_at: 2026-12-16
review_path: .planning/phases/03-login-com-discord-e-controle-de-acesso/03-REVIEW.md
iteration: 1
findings_in_scope: 5
fixed: 4
skipped: 1
status: partial
---

# Fase 3: Relatório de correções da revisão (metade web)

**Corrigido em:** 2026-12-16
**Revisão de origem:** `.planning/phases/03-login-com-discord-e-controle-de-acesso/03-REVIEW.md`
**Iteração:** 1

**Escopo pedido:** WR-09, WR-11, WR-12, mais IN-07 e IN-09 se fossem pequenos e seguros. Fora do escopo por instrução: WR-10 (decisão de produto do autor) e os achados da API (WR-01..WR-08, IN-01..IN-05).

**Resumo:**
- Achados no escopo: 5 (WR-09, WR-11, WR-12, IN-07, IN-09)
- Corrigidos: 4 (WR-09, WR-11, WR-12, IN-07), mais metade do IN-09
- Pulados: 1 (a metade 1 do IN-09, ver abaixo)

Todas as correções seguiram TDD: um commit `test(03)` vermelho e depois o `fix(03)`. Os trabalhos foram feitos no checkout principal (`/home/jgui/Blog No Law`, branch `gsd/phase-03-login-com-discord-e-controle-de-acesso`), sem worktree, conforme o pino de raiz do pedido. Nenhum pacote foi adicionado.

## Corrigidos

### WR-09: 308 do perfil movido preso no cache do navegador

**Arquivos modificados:** `apps/web/app/membros/[handle]/page.tsx`, `apps/web/app/membros/[handle]/page.test.tsx`
**Commits:** `dd7ebc1` (teste), `45bfdad` (correção)
**Correção aplicada:** `permanentRedirect` virou `redirect` (307) quando a API responde `movido`, com um comentário explicando o laço que o 308 causaria quando a pessoa volta ao `@` antigo. O teste unitário agora exige `redirect('/membros/@atual')` e que `permanentRedirect` não seja chamado.
**Nota sobre o E2E:** o E2E do 03-13 (`e2e/perfil.spec.ts`, "Endereço antigo redireciona para o novo") só confere a URL final (`/membros/@novo`), não o status 308. Não havia asserção de 308 no E2E, então não precisou mudar, e ele passou.
**Verificação da afirmação:** `membros.service.ts` realmente deixa o `profiles.handle` vencer a tabela de antigos, então a volta ao `@` antigo é um cenário suportado e o 308 em cache o quebraria.

### WR-11: falha de `/api/sessao` guardada em módulo

**Arquivos modificados:** `apps/web/lib/sessao.ts`, `apps/web/components/conta/menu-conta.tsx`, `apps/web/lib/sessao.test.ts`
**Commits:** `7b25609` (teste), `0c22b00` (correção)
**Correção aplicada:** a leitura foi extraída para `criarCarregadorSessao(fetchImpl)` em `lib/sessao.ts` (pura, testável sem DOM). Só o sucesso fica guardado. Erro de rede, resposta que não é 2xx, corpo que não é JSON e corpo fora do contrato devolvem `null` e zeram o cache, então a próxima leitura tenta de novo. `useSessao` não grava `null` no estado: o header fica no espaço reservado 44x44 em vez de mostrar "Entrar com Discord" para quem tem sessão. Os testes cobrem o sucesso compartilhado (uma só chamada) e os quatro tipos de falha seguidos de nova tentativa bem-sucedida.
**Observação:** a nova tentativa acontece na próxima montagem de um consumidor de `useSessao` (por exemplo, abrir o painel do menu mobile ou carregar outra página inteira). O `MenuConta` do header não remonta numa navegação suave, então ali a pessoa continua vendo o espaço reservado até uma nova montagem. É o comportamento sugerido pelo revisor e é melhor que o "deslogado" falso anterior, mas não é uma repetição automática.

### WR-12: `destinoDoSite` aceitava caracteres de controle

**Arquivos modificados:** `apps/web/lib/safe-next.ts`, `apps/web/components/conta/conferindo.tsx`, `apps/web/lib/safe-next.test.ts`, `apps/web/components/conta/conferindo.test.tsx`
**Commits:** `474fe9a` (teste), `4cf9486` (correção)
**Correção aplicada:** novo predicado exportado `ehCaminhoInterno` em `lib/safe-next.ts` (começa com uma `/` só, sem `\`, sem controles `\u0000-\u001f\u007f` e sem controle codificado `%0d`, `%00`, `%7f`). `caminhoSeguro` passou a usá-lo, e `destinoDoSite` em `conferindo.tsx` também. O predicado não bloqueia `/entrar` nem `/auth`, porque a rota `/api/sessao/conferir` também devolve `/entrar?erro=…` e isso continua valendo (há teste para isso). Os testes cobrem tab, LF, CR, nulo, DEL, barra invertida, controle codificado e esquema, todos terminando em `/`.
**Verificação da afirmação:** os testes ficaram vermelhos antes da correção para tab, LF, CR, nulo, DEL e `%0d%0a`, o que confirma que a segunda barreira realmente os deixava passar.

### IN-07: `caminhoSeguro` descartava destinos legítimos

**Arquivos modificados:** `apps/web/lib/safe-next.ts`, `apps/web/lib/safe-next.test.ts`
**Commits:** `5f00bf7` (teste), `daeb674` (correção)
**Correção aplicada:** removido o bloco do `:` (a entrada já começa com `/`, então esquema disfarçado não é possível) e `/entrar` e `/auth` passam a ser comparados por segmento (`/x`, `/x/…`, `/x?…`, `/x#…`). Agora `/status?x=1:2`, `/a?u=https://x.com` e `/entrarX` passam; `/entrar`, `/entrar/x`, `/entrar#x` e `/auth#x` vão para `/`. O `#` foi acrescentado além do que o revisor sugeriu, para manter a proteção contra laço com `/entrar#…` e `/auth#…`, que antes passavam.

### IN-09, metade 2: callback deixava a pessoa meio logada

**Arquivos modificados:** `apps/web/app/auth/callback/route.ts`, `apps/web/app/auth/callback/route.test.ts` (novo)
**Commits:** `71a5cc9` (teste), `724e266` (correção)
**Correção aplicada:** no ramo `erroSessao`, o callback agora chama `sb.auth.signOut({ scope: 'local' })` (dentro de `try/catch`, para uma falha do signOut não impedir o redirecionamento) antes de ir para `/entrar?erro=falha`. Isso tira o cookie `sb-*` da troca, que ainda carregava o `provider_token`. Foi criado um teste unitário novo para a rota, com `@/lib/supabase/server`, `@/lib/api` e `next/headers` simulados (a rota não tinha teste unitário).

## Pulados

### IN-09, metade 1: `/api/sair` responde 403 vazio quando o `Origin` não bate

**Arquivo:** `apps/web/app/api/sair/route.ts:12-14`
**Motivo:** pulado de propósito. O 403 sem corpo para `Origin` ausente ou de outro site é um contrato de segurança coberto de forma explícita pelos E2E `conta.spec.ts:161-167` e `conferindo.spec.ts:97-99` (T-03-36, defesa de CSRF). Trocá-lo por um redirecionamento 303 muda esse contrato e exigiria reescrever esses testes e reavaliar a ameaça, o que não é "pequeno e seguro" e deve ser decisão do autor. O caso que o revisor descreve (acesso por um alias de domínio diferente do `SITE_URL`) é de configuração, não de uso normal. Se o autor quiser, a alternativa de menor impacto é devolver o 403 com um corpo curto explicativo e um link para `/`, mantendo o status.
**Problema original:** a pessoa que acessa por um domínio que não é o `SITE_URL` vê uma página em branco ao clicar em "Sair".

## Não tocados por instrução

- **WR-10** (painel indisponível revela a existência de `/admin/papeis`): decisão de produto do autor.
- **WR-01..WR-08, IN-01..IN-05:** corrigidos por outro fixer, em paralelo.
- **IN-06 e IN-08:** fora do escopo pedido.

## Verificação

Todas as verificações rodaram no checkout principal (`/home/jgui/Blog No Law`), não em worktree, então os números são reproduzíveis na árvore atual.

| Verificação | Resultado |
|---|---|
| `pnpm lint` (`@blog/web`) | sem erros |
| `pnpm typecheck` (`@blog/web`) | sem erros |
| `pnpm test` (`@blog/web`, projeto `unit`) | 52 arquivos, 749 testes, todos passaram |
| E2E `perfil.spec.ts` | 12 passaram, 12 ignorados (projeto desktop/mobile), `E2E_LOCAL_OK` |
| E2E `conta.spec.ts` | 13 passaram, 13 ignorados, `E2E_LOCAL_OK` |
| E2E `conferindo.spec.ts` | 7 passaram, 1 ignorado, `E2E_LOCAL_OK` |
| E2E `login.spec.ts` | 18 passaram, `E2E_LOCAL_OK` |

Cada E2E rodou numa invocação separada, com `flock` e `scripts/e2e-local.sh`, sem `--repeat-each`. As cópias dos registros ficaram em `/tmp/claude-1000/s/062135041870/scratchpad/e2e-<spec>.log`.

A árvore de trabalho está limpa: todos os commits de correção estão feitos e este relatório não foi commitado.

---

_Corrigido em: 2026-12-16_
_Corretor: Claude (gsd-code-fixer)_
_Iteração: 1_

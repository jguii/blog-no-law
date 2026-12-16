# Phase 3: Login com Discord e controle de acesso - Context

**Gathered:** 2026-12-04
**Status:** Ready for planning

<domain>
## Phase Boundary

Login exclusivo com Discord e o controle de quem pode escrever no blog, implantados em produção:
- **Entrar e sair:** "Entrar com Discord" no header; sessão em cookies httpOnly (Next como BFF) que persiste entre visitas; sair a partir de qualquer página.
- **Gate de membro:** o bot do Discord (REST, sem gateway) confere se a pessoa tem um dos cargos do clã. Só quem pode publicar ganha essa permissão; falha do Discord nunca concede permissão por engano.
- **Papéis do blog:** membro (vem do cargo), moderador e admin (dados pelo admin), num painel de papéis com histórico. O último admin nunca pode ser removido.
- **Identidade exibida:** avatar, nome e insígnias com nome e cor dos cargos do Discord, num **perfil público mínimo** por membro.
- **API:** recusa chamada sem token, com token expirado ou forjado, ou com algoritmo, issuer ou audience errados; papéis sempre lidos do banco do blog (SEC-01).
- **Testes:** cenários BDD de login, logout, gate de membro e painel de papéis como E2E na CI com Discord simulado, mais testes negativos de JWT. Login funcionando em produção com o Discord real.

Requisitos: AUTH-01, AUTH-02, AUTH-03, AUTH-04, AUTH-05, AUTH-06, SEC-01.

Fora desta fase: posts e fila de aprovação (Fase 4), diretório de membros e posts no perfil (Fase 6), comentários e reações (Fase 7), conquistas e eras (Fase 8), banimento completo (Ideias futuras).

</domain>

<decisions>
## Implementation Decisions

### Gate de membro
- **D-01:** "Membro" vem de **ter um dos cargos do clã** no servidor do Discord, não só de estar no servidor (convidados e visitantes do servidor não viram membro). A lista de cargos é **configurável e pode ter mais de um cargo** (ex.: Membro, Veterano, Líder): IDs por variável de ambiente da API (ex.: `DISCORD_MEMBER_ROLE_IDS`), junto com o ID do servidor. O autor informa os IDs na configuração do bot (tarefa manual do plano).
- **D-02:** A conferência acontece **em cada login e numa rotina diária** para todos os perfis (`@nestjs/schedule`), mais um botão **"Ressincronizar"** no painel do admin. Quem sai do clã perde a permissão em até ~24h mesmo sem relogar.
- **D-03:** Quem **perde o cargo ou sai do servidor perde "membro"** e volta a usuário comum (lê; comentará na Fase 7). **O que publicou continua no acervo.** Se voltar ao clã, recupera "membro" na próxima conferência.
- **D-04:** **Discord fora do ar ou com erro mantém o último estado confirmado:** ninguém ganha nem perde permissão por causa da falha. Usuário novo entra como comum até uma conferência dar certo. A falha é registrada em log/Sentry, nunca vira "membro".

### Papéis, primeiro admin e painel
- **D-05:** Modelo de papéis: **usuário comum** (logado, sem papel), **membro** (automático, segue o cargo do Discord), **moderador** e **admin** (concedidos pelo admin no painel). Moderador e admin incluem tudo que o membro faz.
- **D-06:** **Moderador e admin são independentes do cargo do Discord:** quem os tem e sai do clã **mantém o papel e continua podendo publicar**. Só o admin tira, pelo painel.
- **D-07:** O admin pode dar moderador/admin a **alguém sem o cargo do clã** (ex.: ex-membro, amigo de fora). **"Membro" nunca é concedido manualmente:** sempre vem do cargo.
- **D-08:** **Bloqueio manual de publicação:** o admin pode marcar "não pode publicar" num perfil que tem o cargo do clã; o bloqueio vence o cargo e sobrevive às conferências. É estreito: **não impede login nem leitura** e fica registrado no histórico de papéis. Para bloquear um moderador/admin, o admin primeiro o rebaixa. Banimento completo (login, comentários) continua em Ideias futuras.
- **D-09:** **Primeiro admin por variável de ambiente:** uma lista de IDs do Discord (ex.: `BOOTSTRAP_ADMIN_DISCORD_IDS`) vira admin no login. Para não brigar com o painel, a variável **só promove enquanto não houver nenhum admin no banco** (bootstrap); depois disso, admins se gerenciam pelo painel.
- **D-10:** **Um admin pode rebaixar a si mesmo**, com confirmação, se existir outro admin. Remover o último admin é **sempre bloqueado com mensagem clara** (na API e na UI), inclusive por rotina automática.
- **D-11:** **Histórico de mudanças de papel já nesta fase:** registro **só de inserção** (quem mudou, de quem, de qual papel para qual, bloqueio/desbloqueio, quando), visível no painel. Inclui também as mudanças automáticas de membro, com o autor "Conferência com o Discord", só quando o estado muda (decidido no UI-SPEC, A4, 2026-12-04). A Fase 4 amplia para o log de auditoria geral, reaproveitando ou migrando esta tabela. — **Reversibility:** one-way — tabela append-only com RLS na primeira migration; mudar o formato depois exige migração preservando o histórico.
- **D-12:** **O painel lista todos que já logaram**, com busca por nome, filtro por papel, se a pessoa tem o cargo do clã, bloqueio e data da última conferência (para entender por que alguém não virou membro).
- **D-13:** **Acesso ao painel:** link "Papéis" no menu da conta, **só para admin**. A rota (ex.: `/admin/papeis`) responde **404 para quem não é admin**, sem revelar que existe, e fica fora dos buscadores (`noindex`). A API também recusa (o gate do Next não é a única barreira).
- **D-14:** **Moderador não vê o painel** nesta fase; as ferramentas dele chegam na Fase 4.

### Insígnias, nome e perfil público
- **D-15:** **O admin escolhe quais cargos do Discord viram insígnia**, numa seção do painel que lista os cargos do servidor sincronizados pelo bot (nome e cor em cache no banco, atualizados por rotina e no "Ressincronizar"). **Cargos novos começam ocultos.**
- **D-16:** **Ordem das insígnias = hierarquia do Discord** (o cargo mais alto primeiro), com a cor do cargo e **contraste AA garantido nos dois temas** (tinta e pergaminho), ajustando a apresentação quando a cor do cargo não passa.
- **D-17:** **Nome exibido:** apelido no servidor do clã; sem apelido, o nome global do Discord; sem ele, o `@usuario`. Atualiza a cada conferência.
- **D-18:** **Perfil público mínimo já nesta fase** (adianta uma fatia da Fase 6): avatar, nome, papel no blog (moderador/admin), insígnias e "no blog desde <mês/ano>". Posts, conquistas, eras e diretório ficam para as Fases 6 e 8, reaproveitando os mesmos componentes.
- **D-19:** **Quem tem perfil público:** membros, moderadores e admins. Usuário comum não tem página pública. Quem deixa de ser membro (e não tem papel manual) tem o perfil **ocultado (404) até voltar**.
- **D-20:** **URL do perfil: `/membros/@usuario-do-discord`.** Se a pessoa trocar o `@`, o endereço antigo **redireciona** para o novo (guardar os handles anteriores). — **Reversibility:** one-way — links de perfil compartilhados no Discord/WhatsApp viram contrato público; trocar o esquema quebra links e o Open Graph da Fase 6.
- **D-21:** **Avatar pela CDN do Discord** (`cdn.discordapp.com`, a única origem nova liberada em `img-src` da CSP), com **fallback de iniciais** se a imagem falhar. Nada copiado para o Storage.

### Entrar, sair e não-membro
- **D-22:** **"Entrar com Discord" no header** (e no menu ☰ do celular). Logado, o botão vira o **avatar com um menu**: Meu perfil, Papéis (só admin) e Sair. Segue o D-08 da Fase 2: o menu só mostra o que existe.
- **D-23:** **Depois do login, volta para a página de onde a pessoa clicou em Entrar**, aceitando só caminhos do próprio site (sem redirecionamento aberto). No primeiro login, um aviso curto diz se ela foi reconhecida como membro.
- **D-24:** **Quem entra sem o cargo do clã vê um aviso gentil** ("Você entrou, mas ainda não é reconhecido como membro do clã. Se é do clã, peça o cargo no Discord") **com o link de convite do servidor**, configurável por variável de ambiente do web. Isso revisa o D-09 da Fase 2 só para este aviso: o rodapé continua sem link do Discord.
- **D-25:** **Sessão dura até a pessoa sair**, renovando sozinha enquanto ela usa o site (padrão do Supabase); cai por inatividade longa ou logout.
- **D-26:** **"Sair" encerra a sessão só neste aparelho.** Sair de todos os aparelhos fica para depois, se fizer falta.
- **D-27:** **O blog não guarda e-mail.** Pede ao Discord só o necessário e não copia e-mail para as tabelas do blog. Contas do Discord sem e-mail funcionam igual (confirmar no spike da fase).
- **D-28:** **A página de Privacidade é atualizada nesta fase** para dizer o que o login usa do Discord (ID, @, apelido, avatar, cargos), para quê, e que dá para pedir a remoção a um admin. Mesmo tom do D-14 da Fase 2 (curta, simples, sem citar a LGPD, sem juridiquês). **Claude propõe o texto e o autor aprova** num checkpoint do plano.

### Decididos no planejamento (2026-12-04, a partir das Open Questions do RESEARCH)
- **D-29:** **Auth no dev e no E2E usa o container do GoTrue** (`supabase/gotrue:v2.199.0`, digest fixado) com um Discord falso (`GOTRUE_EXTERNAL_DISCORD_URL`), reaproveitando o `supabase/postgres` da CI e um proxy de prefixo `/auth/v1`, **no lugar do Supabase CLI** previsto no CLAUDE.md. O desvio fica registrado no plano e no CLAUDE.md.
- **D-30:** **Cookie de sessão válido com a API dormindo (cold start):** o header mostra a pessoa **logada só com avatar/nome do cookie e o item "Sair"**, sem "Meu perfil" nem "Papéis", e sem supor papel ou permissão. Cookie ausente ou inválido continua sendo estado deslogado. Refina a regra do UI-SPEC "falha ao ler a sessão ⇒ deslogado", que passa a valer só para sessão inválida.

- **D-31:** **Critério 3 do ROADMAP ("qualquer ação de escrita convida a entrar com Discord"):** a Fase 3 entrega a **peça pronta**: uma regra reutilizável e testada (unitário) que leva o visitante sem sessão a `/entrar?next=<página atual>` (só caminhos internos, mesma validação do D-23) ao tentar escrever, mais o "Entrar com Discord" do header. O **E2E de uma ação de escrita real fica adiado para as Fases 4 (posts) e 7 (comentários e reações)**, que criam os botões de escrever; a Fase 3 não tem superfície de escrita pública.
- **D-32:** **Exceção de tamanho aceita pelo autor:** planos com 10 a 14 arquivos em `files_modified` são aceitos nesta fase (cada fatia vertical atravessa todas as camadas e boa parte dos arquivos são testes ao lado do código). O limite de bloqueio (15) continua valendo.

### Claude's Discretion
- Avatar: preferir o avatar do servidor quando existir, senão o global, senão o padrão do Discord (mesma regra do nome, D-17).
- Nomes exatos de rotas além de `/membros/@usuario` e do painel, de tabelas, colunas e variáveis de ambiente.
- Cadência exata da rotina diária e como espaçar as chamadas ao Discord (respeitando rate limit e `Retry-After`).
- Textos de interface (avisos, confirmações, estados vazios) no tom do D-11 da Fase 2, a serem fixados no UI-SPEC.
- Visual do botão Entrar, do menu do avatar, das insígnias e do painel: definido no `/gsd-ui-phase 3` seguindo a direção Síntese.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Escopo e requisitos
- `.planning/ROADMAP.md` §"Phase 3: Login com Discord e controle de acesso" — goal, critérios de sucesso e os spikes da Fase 3 em "Notas transversais"
- `.planning/REQUIREMENTS.md` — AUTH-01 a AUTH-06 e SEC-01
- `.planning/PROJECT.md` §"Key Decisions" — login exclusivo via Discord, papéis gerenciados no blog, bot somente-leitura, Next como BFF, API em `*.onrender.com`

### Stack e segurança (decisões técnicas já travadas)
- `.claude/CLAUDE.md` §"Auth: validating Supabase JWTs in a NestJS guard" — `jose` + JWKS, ES256, `iss`/`aud`, resolver de chaves injetável (`createLocalJWKSet` nos testes), perfil criado just-in-time no Nest, papéis lidos por requisição com cache de segundos
- `.claude/CLAUDE.md` §"Discord integration" — `@discordjs/rest` com token de bot, `GET /guilds/{guild.id}/members/{user.id}` e `GET /guilds/{guild.id}/roles` (campo `colors`), sem `discord.js`, cache de cargos em tabela própria
- `.claude/CLAUDE.md` §"Stack Patterns by Variant" — sessão httpOnly sem cliente Supabase no navegador, login iniciado por route handler
- `.claude/CLAUDE.md` §"Validation, sanitisation and HTTP hardening" — Zod em toda rota, throttler com `getTracker()` por `sub` para rotas autenticadas vindas do Next
- `.claude/CLAUDE.md` §"Database access from NestJS" — papel `app_api` sem `BYPASSRLS`, RLS em toda tabela nova na própria migration, revoke de `anon`/`authenticated`

### Decisões de fases anteriores que valem aqui
- `.planning/phases/01-esqueleto-no-ar-com-testes-e-ci/01-CONTEXT.md` — D-02 (BFF, cookie nunca no domínio da API), D-08/D-13 (branch por fase + PR), D-09 (pre-push com Postgres real, E2E só na CI), D-14 (portão PostgREST anônimo)
- `.planning/phases/02-identidade-visual-no-law/02-CONTEXT.md` — D-08 (menu só mostra o que existe), D-09 (rodapé sem Discord; revisado só pelo aviso do D-24), D-11 (tom), D-14 (Privacidade)
- `.planning/phases/02-identidade-visual-no-law/02-UI-SPEC.md` — tokens, escala de espaçamento, componentes e contraste
- `.claude/skills/sketch-findings-blog-no-law/SKILL.md` — direção visual Síntese, temas tinta/pergaminho

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `apps/web/components/site-header.tsx`, `mobile-menu.tsx`, `nav-links.tsx` e `apps/web/lib/nav.ts` (`NAV_ITEMS`, `navItemClassName`): onde entram o botão Entrar e o menu do avatar, nas duas variantes (pílula e painel ☰).
- `apps/web/components/ui/button.tsx` e `card.tsx`: base do botão Entrar, do aviso de não-membro, do perfil e do painel.
- `apps/web/components/reading-page.tsx`: casca de leitura com o respiro novo (quick 261130-vdt), útil para o perfil e para o painel.
- `apps/web/lib/conteudo.ts`: textos testados das páginas (onde entra a Privacidade revisada).
- `apps/web/lib/contrast.ts`: cálculo de contraste já testado, para garantir AA nas cores das insígnias (D-16).
- `apps/web/lib/security-headers.ts`: CSP do web (hoje `img-src 'self' data: blob:`); recebe `https://cdn.discordapp.com` (D-21).
- `apps/web/lib/api.ts`: cliente servidor-a-servidor da API (padrão do `/status`), base para chamadas com Bearer.
- `apps/api/src/config/env.ts`: schema Zod do ambiente da API (padrão `emptyToUndefined`/`digitsOnly`), onde entram guild ID, cargos do clã, token do bot, admins de bootstrap e URL do JWKS.
- `packages/shared/src/status.ts`: padrão de contrato Zod compartilhado (SDD) para os novos contratos de sessão, perfil e papéis.

### Established Patterns
- ESM no Nest 12, Vitest nas duas apps, Playwright + axe só na CI, Zod compartilhado em `packages/shared`.
- Prisma 7 com migrations em SQL que incluem RLS e grants para `app_api` (`apps/api/prisma/migrations/`); só existe a tabela `Heartbeat` hoje.
- Rotas do web estáticas sempre que possível; o layout não lê cookies (comentário em `app/layout.tsx`). O estado de login no header exige decidir como manter as páginas públicas estáticas (pesquisa da fase).

### Integration Points
- Ainda **não existe nada de auth**: nem cliente Supabase, nem `proxy.ts`, nem a pasta `supabase/` do ambiente local (Supabase CLI para Auth no dev e no E2E).
- Next: route handlers de login/callback/logout, leitura da sessão no servidor, menu da conta no header, `/membros/@usuario`, painel de admin.
- API: guard JWT global, módulo de identidade (perfis, papéis, histórico, cargos), cliente do Discord, rotina diária.

</code_context>

<specifics>
## Specific Ideas

- Aviso de não-membro no tom de amigos: "Você entrou, mas ainda não é reconhecido como membro do clã. Se é do clã, peça o cargo no Discord", com o convite do servidor.
- Cargos de história (ex.: Fundador, Veterano) podem virar insígnia mesmo sem dar "membro": a escolha das insígnias (D-15) é separada da lista de cargos que dá "membro" (D-01).
- Spikes já indicados no ROADMAP para esta fase: consulta de membro pelo bot sem intent privilegiada; cookies httpOnly com `@supabase/ssr`; contas Discord sem e-mail. Somam-se: campos da identidade Discord no `user_metadata` do Supabase (ID, `@`, avatar) e o apelido/avatar do servidor vindos do endpoint de membro.

</specifics>

<deferred>
## Deferred Ideas

- Banimento completo (bloquear login e comentários) — continua em Ideias futuras; esta fase só tem o bloqueio de publicação (D-08).
- Diretório de membros, posts e conquistas no perfil — Fases 6 e 8.
- "Sair de todos os aparelhos" — avaliar se fizer falta.
- E-mail para avisos — não guardado agora (D-27); notificações são no site (Fase 7).

</deferred>

---

*Phase: 03-login-com-discord-e-controle-de-acesso*
*Context gathered: 2026-12-04*

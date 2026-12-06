# Phase 3: Login com Discord e controle de acesso - Research

**Researched:** 2026-12-04
**Domain:** Auth OAuth Discord via Supabase Auth (GoTrue) com Next 16 como BFF (cookies httpOnly), NestJS 12 validando JWT ES256 por JWKS, gate de membro por bot REST do Discord, papéis no banco do blog (Prisma 7, RLS, `app_api`), painel de admin e E2E com Discord simulado
**Confidence:** MEDIUM-HIGH (o fluxo OAuth inteiro, o formato do JWT, os cookies do `@supabase/ssr`, a verificação do `jose` e o parâmetro `%40` do Next foram **executados nesta sessão** contra um GoTrue real e o Next 16.4.6 do repositório; o comportamento do bot real do Discord e das telas do painel do Supabase só se confirmam nos checkpoints manuais, listados em Open Questions)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Gate de membro**
- **D-01:** "Membro" vem de **ter um dos cargos do clã** no servidor do Discord, não só de estar no servidor (convidados e visitantes do servidor não viram membro). A lista de cargos é **configurável e pode ter mais de um cargo** (ex.: Membro, Veterano, Líder): IDs por variável de ambiente da API (ex.: `DISCORD_MEMBER_ROLE_IDS`), junto com o ID do servidor. O autor informa os IDs na configuração do bot (tarefa manual do plano).
- **D-02:** A conferência acontece **em cada login e numa rotina diária** para todos os perfis (`@nestjs/schedule`), mais um botão **"Ressincronizar"** no painel do admin. Quem sai do clã perde a permissão em até ~24h mesmo sem relogar.
- **D-03:** Quem **perde o cargo ou sai do servidor perde "membro"** e volta a usuário comum (lê; comentará na Fase 7). **O que publicou continua no acervo.** Se voltar ao clã, recupera "membro" na próxima conferência.
- **D-04:** **Discord fora do ar ou com erro mantém o último estado confirmado:** ninguém ganha nem perde permissão por causa da falha. Usuário novo entra como comum até uma conferência dar certo. A falha é registrada em log/Sentry, nunca vira "membro".

**Papéis, primeiro admin e painel**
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

**Insígnias, nome e perfil público**
- **D-15:** **O admin escolhe quais cargos do Discord viram insígnia**, numa seção do painel que lista os cargos do servidor sincronizados pelo bot (nome e cor em cache no banco, atualizados por rotina e no "Ressincronizar"). **Cargos novos começam ocultos.**
- **D-16:** **Ordem das insígnias = hierarquia do Discord** (o cargo mais alto primeiro), com a cor do cargo e **contraste AA garantido nos dois temas** (tinta e pergaminho), ajustando a apresentação quando a cor do cargo não passa.
- **D-17:** **Nome exibido:** apelido no servidor do clã; sem apelido, o nome global do Discord; sem ele, o `@usuario`. Atualiza a cada conferência.
- **D-18:** **Perfil público mínimo já nesta fase** (adianta uma fatia da Fase 6): avatar, nome, papel no blog (moderador/admin), insígnias e "no blog desde <mês/ano>". Posts, conquistas, eras e diretório ficam para as Fases 6 e 8, reaproveitando os mesmos componentes.
- **D-19:** **Quem tem perfil público:** membros, moderadores e admins. Usuário comum não tem página pública. Quem deixa de ser membro (e não tem papel manual) tem o perfil **ocultado (404) até voltar**.
- **D-20:** **URL do perfil: `/membros/@usuario-do-discord`.** Se a pessoa trocar o `@`, o endereço antigo **redireciona** para o novo (guardar os handles anteriores). — **Reversibility:** one-way — links de perfil compartilhados no Discord/WhatsApp viram contrato público; trocar o esquema quebra links e o Open Graph da Fase 6.
- **D-21:** **Avatar pela CDN do Discord** (`cdn.discordapp.com`, a única origem nova liberada em `img-src` da CSP), com **fallback de iniciais** se a imagem falhar. Nada copiado para o Storage.

**Entrar, sair e não-membro**
- **D-22:** **"Entrar com Discord" no header** (e no menu ☰ do celular). Logado, o botão vira o **avatar com um menu**: Meu perfil, Papéis (só admin) e Sair. Segue o D-08 da Fase 2: o menu só mostra o que existe.
- **D-23:** **Depois do login, volta para a página de onde a pessoa clicou em Entrar**, aceitando só caminhos do próprio site (sem redirecionamento aberto). No primeiro login, um aviso curto diz se ela foi reconhecida como membro.
- **D-24:** **Quem entra sem o cargo do clã vê um aviso gentil** ("Você entrou, mas ainda não é reconhecido como membro do clã. Se é do clã, peça o cargo no Discord") **com o link de convite do servidor**, configurável por variável de ambiente do web. Isso revisa o D-09 da Fase 2 só para este aviso: o rodapé continua sem link do Discord.
- **D-25:** **Sessão dura até a pessoa sair**, renovando sozinha enquanto ela usa o site (padrão do Supabase); cai por inatividade longa ou logout.
- **D-26:** **"Sair" encerra a sessão só neste aparelho.** Sair de todos os aparelhos fica para depois, se fizer falta.
- **D-27:** **O blog não guarda e-mail.** Pede ao Discord só o necessário e não copia e-mail para as tabelas do blog. Contas do Discord sem e-mail funcionam igual (confirmar no spike da fase).
- **D-28:** **A página de Privacidade é atualizada nesta fase** para dizer o que o login usa do Discord (ID, @, apelido, avatar, cargos), para quê, e que dá para pedir a remoção a um admin. Mesmo tom do D-14 da Fase 2 (curta, simples, sem citar a LGPD, sem juridiquês). **Claude propõe o texto e o autor aprova** num checkpoint do plano.

### Claude's Discretion
- Avatar: preferir o avatar do servidor quando existir, senão o global, senão o padrão do Discord (mesma regra do nome, D-17).
- Nomes exatos de rotas além de `/membros/@usuario` e do painel, de tabelas, colunas e variáveis de ambiente.
- Cadência exata da rotina diária e como espaçar as chamadas ao Discord (respeitando rate limit e `Retry-After`).
- Textos de interface (avisos, confirmações, estados vazios) no tom do D-11 da Fase 2, a serem fixados no UI-SPEC.
- Visual do botão Entrar, do menu do avatar, das insígnias e do painel: definido no `/gsd-ui-phase 3` seguindo a direção Síntese.

### Deferred Ideas (OUT OF SCOPE)
- Banimento completo (bloquear login e comentários) — continua em Ideias futuras; esta fase só tem o bloqueio de publicação (D-08).
- Diretório de membros, posts e conquistas no perfil — Fases 6 e 8.
- "Sair de todos os aparelhos" — avaliar se fizer falta.
- E-mail para avisos — não guardado agora (D-27); notificações são no site (Fase 7).

**Também travado (03-UI-SPEC.md, aprovado em 2026-12-04):** componentes locais sem `radix-ui`/`sonner`/`lucide-react`/`date-fns` (HTML nativo: `<dialog>`, `<select>`, disclosure), rotas `/entrar`, `/entrar/conferindo`, `/membros/@usuario`, `/admin/papeis`, `/admin/papeis/insignias`, `/admin/papeis/historico`, os `data-testid` estáveis do E2E, a copy exata, a cor das insígnias como atributo `fill` do SVG (sem `style=`) com ajuste por tema em `lib/contrast.ts`, logout por `POST`, datas em `America/Sao_Paulo`, e as respostas A1 a A4 do autor (A4 = histórico registra as mudanças automáticas de membro com o autor "Conferência com o Discord", só quando o estado muda).
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| AUTH-01 | Login exclusivo com Discord (Supabase Auth); sessão em cookies httpOnly entre visitas | Fluxo PKCE executado contra GoTrue real; `cookieOptions: { httpOnly: true }` obrigatório (o default do `@supabase/ssr` é `httpOnly: false`); Pattern 1 e 2; Pitfalls 3, 4, 5, 6; produção hoje tem o provedor **email habilitado** (Pitfall 2) |
| AUTH-02 | Sair de qualquer página | `POST` com `signOut({ scope: 'local' })` testado (204, cookies removidos, `GET /user` do token revogado dá 403); limpeza manual dos cookies se o Supabase falhar |
| AUTH-03 | Bot confere se o usuário tem o cargo do clã; só membro publica | `@discordjs/rest` + `Routes.guildMember`/`guildRoles`; falha nunca concede (D-04); Pattern 4 e 5; Pitfalls 8, 9, 10 |
| AUTH-04 | Visitante lê tudo; ação de escrita convida a entrar | Páginas continuam estáticas (conta lida por `fetch` no cliente, Pattern 2); `/entrar` como destino; guard global da API com `@Public()` explícito |
| AUTH-05 | Admin gerencia papéis; último admin protegido | Modelo de dados com histórico append-only; trava por `pg_advisory_xact_lock` + trigger de segurança; Pattern 6; Pitfall 11 |
| AUTH-06 | Nome e cor dos cargos sincronizados e exibidos como insígnias | `GET /guilds/{id}/roles` (`colors.primary_color`, `position`, `managed`); cache em `discord_roles`; `corDaInsignia` em `lib/contrast.ts` (UI-SPEC) |
| SEC-01 | API valida JWT por JWKS (ES256, iss, aud); papéis do banco | `jose@6.2.17` verificado com 9 casos negativos executados; resolver injetável; **a identidade do Discord NÃO pode vir de `user_metadata`** (Pitfall 1, provado) |
</phase_requirements>

## Summary

O caminho técnico da fase está inteiro e foi provado em laboratório: o Supabase Auth (GoTrue `v2.199.0`) aceita **redirecionar o provedor Discord para um servidor falso** (variável `GOTRUE_EXTERNAL_DISCORD_URL`), então o E2E da CI pode percorrer a dança OAuth real (`/authorize` → "Discord" → `/callback` → `code` → `exchangeCodeForSession`) sem tocar o Discord de verdade. O `@supabase/ssr@0.12.7` grava a sessão em cookies `sb-<host>-auth-token.N` e, com `cookieOptions: { httpOnly: true }`, eles ficam httpOnly; o token de acesso é ES256 e o `jose` o verifica contra o JWKS do GoTrue, recusando issuer, audience, algoritmo, `kid` e assinatura errados. O Next 16 mantém as páginas públicas estáticas se o estado de login for lido por um `fetch` do cliente a um Route Handler (`/api/sessao`), e o `proxy.ts` fica restrito a `/admin` e `/entrar`.

Três achados mudam o plano e precisam ficar nas tarefas. **(1) `user_metadata` é escrito pelo próprio usuário** (`PUT /auth/v1/user`) e vai para dentro do JWT: o ID do Discord dentro do token é forjável. A API precisa obter o ID do Discord de `GET /auth/v1/user` (campo `identities[].id`, imutável pelo usuário) na criação do perfil e nunca do token; nome, `@` e avatar vêm do bot (`GET /guilds/.../members/...` e `GET /users/...`), não do `user_metadata`. **(2) O projeto Supabase de produção hoje tem o provedor `email` ligado e cadastro aberto** (`disable_signup: false`, `mailer_autoconfirm: false`, lido de `/auth/v1/settings`): qualquer pessoa consegue uma sessão válida por e-mail e senha. É preciso desligar o provedor `email` no painel e, de qualquer forma, a API deve recusar (403) quem não tem identidade `discord`. **(3) O `@supabase/ssr` por padrão grava os cookies com `httpOnly: false` e persiste o `provider_token` do Discord no cookie**; os dois se resolvem em duas linhas (opção `cookieOptions` e um `setSession` logo após a troca do `code`, ambos executados).

O banco precisa de quatro tabelas novas (perfis, histórico de handles, cargos do Discord, histórico de papéis append-only) mais um registro de sincronizações, todas com RLS na própria migration e `GRANT` mínimo ao `app_api`. A regra do último admin é uma invariante de concorrência: use `pg_advisory_xact_lock` dentro da transação do serviço, com trigger de reserva no banco. A rotina diária não pode ser um cron de horário fixo, porque a Render dorme e reinicia: use um tick frequente que roda quando a última conferência geral tem mais de 24 h, e persista essa marca no banco.

**Primary recommendation:** Faça o Next ser o único dono da sessão (cookies httpOnly, `getClaims()`, `/api/sessao` para o header) e faça a API tratar o JWT só como prova de "quem é a conta Supabase"; a identidade do Discord vem de `/auth/v1/user`, os dados do Discord vêm do bot, e as permissões vêm do banco do blog. Valide o harness de E2E (GoTrue + Discord falso) já na primeira onda, porque todo cenário BDD da fase depende dele.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Iniciar e concluir o OAuth (PKCE, `code` → sessão) | Frontend Server (Route Handlers do Next) | Supabase Auth (GoTrue) | O verifier PKCE e os cookies vivem no domínio do Next (D-02 da Fase 1: cookie nunca no domínio da API) |
| Guardar e renovar a sessão | Frontend Server (cookies httpOnly + `proxy.ts`/Route Handlers) | — | Só o servidor lê/escreve os cookies; o navegador nunca vê o token |
| Estado de login no header | Browser (client component faz `fetch('/api/sessao')`) | Frontend Server (Route Handler `no-store`) | Mantém o layout sem `cookies()` e as páginas públicas estáticas |
| Validar JWT (assinatura, iss, aud, alg) | API / Backend (guard global com `jose`) | — | A API é a fronteira de confiança; o Next só repassa o Bearer |
| Descobrir o ID do Discord da conta | API / Backend (`GET /auth/v1/user`) | — | `user_metadata` do token é forjável; `identities` não |
| Conferir cargos / membro | API / Backend (cliente REST do bot) | Database (último estado confirmado) | Segredo do bot só na API; D-04 exige estado persistido |
| Papéis, bloqueio, último admin, histórico | API / Backend (serviço transacional) | Database (trigger de reserva, append-only por GRANT + trigger) | Regras de negócio na API; invariantes críticas também no banco |
| Rotina diária e "Ressincronizar" | API / Backend (`@nestjs/schedule` + tick) | Database (marca da última conferência geral, lock) | Persistência da marca sobrevive a reinício da Render |
| Perfil público `/membros/@x` | Frontend Server (RSC dinâmico, `no-store` nesta fase) | API (`GET /membros/:handle`) | Decide 404 (perfil oculto) e redirecionamento de handle antigo |
| Painel `/admin/papeis*` | Frontend Server (RSC dinâmico + Server Actions) | API (rotas `admin`, sempre revalidam o papel no banco) | O gate do Next é só UX; a API recusa de verdade (D-13) |
| Avatar | CDN do Discord (`cdn.discordapp.com`) | Browser (fallback de iniciais) | D-21; nada copiado para o Storage |
| Cor das insígnias com contraste AA | Frontend (função pura em `lib/contrast.ts`) | — | Determinística e testável; sem `style=` (CSP) |
| Discord simulado no E2E | Harness de teste (servidor Node falso) | GoTrue em container, API compilada | O mesmo servidor falso atende o OAuth (para o GoTrue) e o REST do bot (para a API) |

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `@supabase/ssr` | 0.12.7 (pin do CLAUDE.md; `npm view` 2026-12-04: 0.12.7) | Cliente Supabase no servidor do Next (cookies PKCE) | Helper oficial. `[VERIFIED: npm registry + executado: createServerClient, signInWithOAuth, exchangeCodeForSession, getClaims, signOut]` |
| `@supabase/supabase-js` | 2.119.0 (registry hoje: 2.120.0; usar o pin verificado) | Peer do `@supabase/ssr` (`^2.114.0`) | Só no **web**. A API **não** instala (usa `fetch` em `/auth/v1/user`). `[VERIFIED: npm registry]` |
| `jose` | 6.2.17 (registry hoje: 6.2.19) | Verificar JWT ES256 por JWKS na API | Citado pela doc do Supabase e pelo CLAUDE.md; 9 casos executados abaixo. `[VERIFIED: executado nesta sessão]` |
| `@discordjs/rest` | 2.6.3 | Chamadas REST autenticadas com o token do bot, com fila de rate limit | Opção `api` aceita base customizada (usada pelo Discord falso). `[VERIFIED: dist/index.d.ts do tarball]` |
| `discord-api-types` | 0.38.59 (registry hoje: 0.38.62) | `Routes.guildMember`, `Routes.guildRoles`, `APIRole`, `RESTJSONErrorCodes.UnknownMember = 10007` | Já é dependência do `@discordjs/rest` (`^0.38.50`); declare direto na API para os tipos. `[VERIFIED: tarball lido]` |
| `@nestjs/schedule` | 12.0.4 | Tick da rotina diária | Peers `@nestjs/core ^11 \|\| ^12`. `[VERIFIED: npm view]` |
| `@nestjs/throttler` | 6.7.1 (registry hoje: 6.8.0) | Rate limit das rotas novas desta fase (STATE: "cada fase aplica limite às rotas que cria") | Peers Nest até 12. `[VERIFIED: npm view @nestjs/throttler@6.8.0 peerDependencies]` |

Já existem e **não mudam**: Nest 12.5.0 (`StandardSchemaValidationPipe` já registrado em `app.setup.ts`), Prisma 7.10.1, `pg`, Zod 4.6.7, Next 16.4.6, Vitest 4.1.12, Playwright 1.65.1, `@axe-core/playwright`.

### Supporting

| Item | Versão | Purpose | When to Use |
|------|--------|---------|-------------|
| `supabase/gotrue` (imagem Docker) | `v2.199.0`, digest `sha256:85c8323c05854ba911a8b2968c513e7e1b4cf7ebf75a30124ae923e7127cf01f` (lido localmente) | Auth real no E2E da CI e no dev | Sobe ao lado do `supabase/postgres:17.12.0.000` que a CI já usa. `[VERIFIED: docker pull + executado]` |
| Servidor Node "Discord falso" (`apps/web/e2e/support/fake-discord.mjs`, sem dependência) | n/a | `/api/oauth2/authorize`, `/token`, `/users/@me` para o GoTrue; `/api/v10/guilds/...` e `/users/{id}` para o bot | Controlável por um endpoint de teste (modo `ok`/`fora`, usuários, cargos) |
| Proxy de prefixo `/auth/v1` (10 linhas, no mesmo harness) | n/a | O `supabase-js` sempre fala com `<SUPABASE_URL>/auth/v1`; o GoTrue puro serve na raiz | Só no E2E/dev. `[VERIFIED: executado]` |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| GoTrue em container + proxy de prefixo (verificado) | `supabase start -x ...` (CLI 3.5.0, tem Kong) | É a opção que o CLAUDE.md cita para o stack local, mas `email_optional` e a URL do Discord no `config.toml` **não estão documentados** (`[ASSUMED]`; a doc do CLI não lista as chaves). Só vale se um spike curto confirmar; senão fica o container. |
| `GET /auth/v1/user` para achar o ID do Discord | Chave `sb_secret_` + Admin API `GET /auth/v1/admin/users/{id}` | Exige guardar a chave secreta do Supabase na Render só para isso. `/user` com o token do próprio usuário dá o mesmo `identities[]` sem segredo novo. |
| Tick horário "se passou de 24 h" | `@Cron('0 4 * * *')` fixo | Cron fixo perde a janela se a Render estiver dormindo/reiniciando naquela hora. |
| Chave `next` em cookie curto | `next` na query do `redirectTo` | A query foi **aceita** pelo GoTrue 2.199 com allowlist exata (executado), mas o cookie independe da semântica da allowlist do Supabase hospedado. Usar o cookie. |

**Installation:**
```bash
# web
pnpm --filter @blog/web add --save-exact @supabase/ssr@0.12.7 @supabase/supabase-js@2.119.0
# api
pnpm --filter @blog/api add --save-exact jose@6.2.17 @discordjs/rest@2.6.3 discord-api-types@0.38.59 @nestjs/schedule@12.0.4 @nestjs/throttler@6.7.1
```

**Version verification (2026-12-04, `npm view`):** `@supabase/ssr` 0.12.7 (publicado 2026-09-08), `@supabase/supabase-js` 2.120.0 (2.119.0 publicado 2026-11-04), `jose` 6.2.19 (6.2.17 publicado 2026-11-09), `@discordjs/rest` 2.6.3, `discord-api-types` 0.38.62 (0.38.59 publicado 2026-11-12), `@nestjs/schedule` 12.0.4 (2026-11-13), `@nestjs/throttler` 6.8.0 (6.7.1 publicado 2026-09-24). Nenhum tem `postinstall`/`install` (`npm view <pkg> scripts.postinstall` vazio para todos). O repositório fixa versões exatas; usar os pins acima (os mesmos do CLAUDE.md, já lidos pelo autor) e deixar o Dependabot subir depois.

## Package Legitimacy Audit

> Veredito do `gsd-tools query package-legitimacy check --ecosystem npm` (2026-12-04). O único motivo de `SUS` é `too-new`: a **última** versão publicada de cada pacote tem menos de ~30 dias. Todos têm dezenas de milhões (ou milhões) de downloads por semana e repositório de origem público; o pin recomendado é a versão anterior, já listada no CLAUDE.md.

| Package | Registry | Idade da última versão | Downloads/semana | Source Repo | Verdict | Disposition |
|---------|----------|------------------------|------------------|-------------|---------|-------------|
| `@supabase/ssr` | npm | 2026-09-08 | 11,4 M | github.com/supabase/ssr | OK | Approved |
| `@supabase/supabase-js` | npm | 2026-11-30 (pin: 2026-11-04) | 65,2 M | github.com/supabase/supabase-js | SUS (too-new) | Flagged — planner agrupa o `add` num `checkpoint:human-verify` |
| `jose` | npm | 2026-11-30 (pin: 2026-11-09) | 242 M | github.com/panva/jose | SUS (too-new) | Flagged — idem |
| `@discordjs/rest` | npm | 2026-07-19 | 2,6 M | github.com/discordjs/discord.js | OK | Approved |
| `discord-api-types` | npm | 2026-11-30 (pin: 2026-11-12) | 4,1 M | github.com/discordjs/discord-api-types | SUS (too-new) | Flagged — idem |
| `@nestjs/schedule` | npm | 2026-11-13 | 7,5 M | github.com/nestjs/schedule | SUS (too-new) | Flagged — idem |
| `@nestjs/throttler` | npm | 2026-11-16 (pin: 2026-09-24) | 6,9 M | github.com/nestjs/throttler | SUS (too-new) | Flagged — idem |

**Packages removed due to [SLOP] verdict:** nenhum.
**Packages flagged as suspicious [SUS]:** `@supabase/supabase-js`, `jose`, `discord-api-types`, `@nestjs/schedule`, `@nestjs/throttler` — o planner insere **um** `checkpoint:human-verify` antes do `pnpm add` desta lista (basta o autor confirmar os pins exatos; nenhum tem script de instalação).

*Todos os nomes vieram do CLAUDE.md do projeto (documento autoritativo lido nesta sessão) e foram conferidos no registro; nenhum veio só de busca na web.* `radix-ui`, `sonner`, `lucide-react` e `date-fns` **não entram** (UI-SPEC). `discord.js`, `@nestjs/jwt`, `passport`, `jsonwebtoken` e o pacote `supabase` (CLI) **não entram** (CLAUDE.md "What NOT to Use" e decisão de usar o container do GoTrue).

## Architecture Patterns

### System Architecture Diagram

```
Navegador ──(1) clica "Entrar" (<a> GET)──► Next Route Handler /entrar/iniciar
   ▲                                          │ grava cookie nl_next (caminho validado), PKCE verifier (cookie httpOnly)
   │                                          │ after(): GET API /health/live  (acorda a Render enquanto a pessoa autoriza)
   │                                          ▼
   │                                  302 → Supabase Auth /authorize?provider=discord  (GoTrue)
   │                                          │ 302 → Discord (authorize)   [no E2E: Discord falso]
   │                                          │ ← usuário autoriza; Discord → GoTrue /callback?code
   │                                          │ GoTrue troca o code, lê /users/@me, cria usuário + identidade
   │            302 ◄─────────────────────────┘ → SITE_URL/auth/callback?code=…
   │
   └──(2) Next Route Handler /auth/callback
          ├─ exchangeCodeForSession(code)   → cookies sb-*-auth-token.N (httpOnly)
          ├─ setSession(access, refresh)    → regrava SEM provider_token (Discord do usuário não fica no cookie)
          ├─ POST API /me/sessao  (Bearer = access_token, timeout ~8 s)
          │      API: jose.jwtVerify (JWKS ES256, iss, aud) ──► GET {SUPABASE}/auth/v1/user ──► identities[discord].id
          │           ├─ cria/atualiza perfil (upsert por auth_user_id)
          │           ├─ bootstrap de admin (só se não há admin e o ID está na lista)
          │           └─ bot Discord REST: membro? cargos? apelido? avatar?  ──falha──► mantém último estado (D-04)
          │      retorna { perfil, papel, membro, conferencia: ok|falhou, primeiroLogin }
          ├─ cookie de aviso de uso único (nl_aviso)
          └─ 302 → nl_next (se a API demorou: 302 → /entrar/conferindo, que refaz a chamada com tela de espera)

Páginas públicas (estáticas) ──► <MenuConta/> (client) ──fetch──► /api/sessao (no-store)
                                          ├─ supabase.auth.getClaims()  (verifica a assinatura, renova se preciso)
                                          └─ API GET /me  (Bearer) ──► identidade + papel do BANCO

Painel /admin/papeis* (RSC dinâmico + Server Actions) ─proxy.ts renova a sessão─► API /admin/* (guard: JWT → perfil no banco → @Roles('admin'))

API (Nest): AuthGuard global (JWT) → ThrottlerGuard → RolesGuard (papel lido do banco) → controllers
Cron: tick a cada hora → "última conferência geral > 24 h?" → conferência de todos os perfis (lock no banco)
```

### Recommended Project Structure

```
packages/shared/src/
├── auth.ts            # sessão, papel (`none|moderator|admin`), permissões; `podePublicar()` pura
├── perfil.ts          # perfil público, handle (`[a-z0-9_.]{2,32}`), insígnia
└── papeis.ts          # entradas/saídas do painel, histórico, erros (`ultimo_admin`, ...)
apps/api/src/
├── auth/              # jwt-verifier.ts (resolver injetável), auth.guard.ts, roles.guard.ts, decorators (@Public, @Roles)
├── identidade/        # perfis (JIT), papéis, histórico, insígnias, controllers /me, /membros, /admin
├── discord/           # discord.client.ts (REST), discord-sync.service.ts, discord-sync.scheduler.ts
└── supabase/          # supabase-auth.client.ts (GET /auth/v1/user)
apps/api/prisma/migrations/2026120x_identidade/migration.sql
apps/web/
├── proxy.ts                         # matcher: ['/admin/:path*', '/entrar/:path*']
├── lib/supabase/{server.ts,session.ts}   # createServerClient + helpers; lib/safe-next.ts
├── app/entrar/{page.tsx,iniciar/route.ts,conferindo/page.tsx}
├── app/auth/callback/route.ts       # (fora de /entrar para a allowlist do Supabase ser uma URL só)
├── app/api/{sessao/route.ts,sair/route.ts}
├── app/membros/[handle]/page.tsx    # handle chega como `%40usuario` (Pitfall 7)
├── app/admin/papeis/{page.tsx,insignias/page.tsx,historico/page.tsx}
├── components/{conta,admin}/…       # do UI-SPEC
└── e2e/support/{fake-discord.mjs,auth-proxy.mjs,db.ts}  +  e2e/{login,logout,gate-membro,papeis}.spec.ts
docs/bdd/{login,gate-membro,papeis}.feature.md   # BDD escrito ANTES dos testes
```

### Pattern 1: Cliente Supabase do servidor com cookies httpOnly e sessão sem `provider_token`

**What:** uma fábrica única usada por `/entrar/iniciar`, `/auth/callback`, `/api/sessao`, `/api/sair` e `proxy.ts`. **Executado** contra o GoTrue real (cookie `sb-127-auth-token.0` e `.1`, 3180 + 381 bytes, `httpOnly=true`, `maxAge=34560000`).
**Example:**
```typescript
// Source: dist/main/cookies.js e createServerClient.js do @supabase/ssr@0.12.7 (lidos) + execução local
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

export async function supabaseServer() {
  const store = await cookies();
  return createServerClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
    // DEFAULT_COOKIE_OPTIONS tem httpOnly:false; sem esta linha o AUTH-01 NÃO é atendido.
    cookieOptions: { httpOnly: true, secure: siteIsHttps(), sameSite: 'lax', path: '/' },
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list, headers) => {
        // Server Components não podem escrever cookie; Route Handlers e Server Actions podem.
        try { list.forEach(({ name, value, options }) => store.set(name, value, options)); } catch {}
        // `headers` traz Cache-Control: no-store; repasse na resposta do Route Handler.
      },
    },
  });
}

// No callback, logo depois do exchangeCodeForSession:
//   const { data } = await sb.auth.exchangeCodeForSession(code);
//   await sb.auth.setSession({ access_token: data.session.access_token, refresh_token: data.session.refresh_token });
// [VERIFIED executado] o cookie passa de {…, provider_token, provider_refresh_token} para {access_token, refresh_token, user, token_type, expires_in, expires_at}
```
Notas: o nome do cookie vem do host do `SUPABASE_URL` (`sb-<primeiro rótulo>-auth-token`); `maxAge` é forçado a 400 dias pelo helper (a vida real da sessão é o refresh token, D-25); o `secure` deve seguir o esquema do `SITE_URL` (o E2E roda em `http://127.0.0.1`). A opção `cookies.encode: 'tokens-only'` existe mas é `@experimental`: não usar.

### Pattern 2: Header estático + conta por `fetch` do cliente

**What:** o `layout.tsx` continua sem `cookies()`. `MenuConta` (client) faz `fetch('/api/sessao', { cache: 'no-store' })` ao montar. O Route Handler lê a sessão com `getClaims()` (verifica a assinatura e renova), chama `GET /me` da API com o Bearer e devolve só o que o header precisa. Estados do UI-SPEC: "desconhecido" (reservado) → "logado" | "deslogado".
**Degradação recomendada (decisão para o planner, ver Open Questions):** cookie válido + API fora (Render acordando, timeout de 3 s) ⇒ responde `logado` com nome/avatar do próprio cookie (só exibição) e **sem** "Meu perfil"/"Papéis"; nunca mostra papel inventado. Cookie ausente/inválido ⇒ `deslogado`.
`proxy.ts` (renomeado de `middleware.ts` no Next 16, Node runtime) com `matcher: ['/admin/:path*', '/entrar/:path*']` renova a sessão para os Server Components dessas rotas; Server Components não conseguem gravar o cookie renovado, e a rotação de refresh token quebraria a sessão se a renovação acontecesse tarde demais. `[CITED: node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/proxy.md]`; `[CITED: supabase.com/docs/guides/auth/server-side/nextjs: "Never trust getSession() inside server code"; use getClaims()]`.

### Pattern 3: Guard global de JWT com resolver de chaves injetável (SEC-01)

**What:** `APP_GUARD` de autenticação em **todas** as rotas, com `@Public()` explícito nas públicas (`/status`, `/health/*`, `/membros/:handle`). Falha fechado: sem `SUPABASE_JWKS_URL` configurado, tudo que não é `@Public()` responde 401/503, nunca "libera".
**Example:**
```typescript
// Source: jose@6.2.17 executado nesta sessão contra o JWKS do GoTrue (9 casos); injeção segue o CLAUDE.md
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';

export const JWT_KEY_RESOLVER = Symbol('JWT_KEY_RESOLVER');

export function remoteResolver(jwksUrl: string): JWTVerifyGetKey {
  return createRemoteJWKSet(new URL(jwksUrl), { cooldownDuration: 30_000, cacheMaxAge: 600_000, timeoutDuration: 5_000 });
}

export async function verifySupabaseJwt(token: string, resolver: JWTVerifyGetKey, issuer: string) {
  const { payload } = await jwtVerify(token, resolver, {
    issuer,                   // ex.: https://<ref>.supabase.co/auth/v1
    audience: 'authenticated',
    algorithms: ['ES256'],    // fecha HS256 e `none`
  });
  return { sub: payload.sub!, sessionId: payload.session_id as string | undefined };
}
// Testes usam createLocalJWKSet({ keys:[publicJwk] }) com generateKeyPair('ES256'): o guard roda sem Supabase.
```
Resultado dos casos executados (códigos do `jose`): issuer errado `ERR_JWT_CLAIM_VALIDATION_FAILED`; audience errada `ERR_JWT_CLAIM_VALIDATION_FAILED`; algoritmo fora da lista `ERR_JOSE_ALG_NOT_ALLOWED`; assinado por outra chave com `kid` roubado `ERR_JWS_SIGNATURE_VERIFICATION_FAILED`; `kid` desconhecido `ERR_JWKS_NO_MATCHING_KEY`; HS256 com o segredo legado `ERR_JOSE_ALG_NOT_ALLOWED`; `alg:none` `ERR_JOSE_ALG_NOT_ALLOWED`; lixo `ERR_JWS_INVALID`. **Expirado** não foi executado contra o GoTrue (não dá para assinar com a chave dele): cobrir com chave local nos testes unitários (`ERR_JWT_EXPIRED`). Todos devem virar **401 sem corpo detalhado**.

### Pattern 4: Perfil criado sob demanda, identidade do Discord só de `identities`

**What:** só `POST /me/sessao` cria perfil. Chama `GET {SUPABASE_AUTH_URL}/user` com `Authorization: Bearer <token do usuário>` e `apikey: <publishable>`; exige `identities[]` com `provider === 'discord'` e usa `identities[i].id` (string snowflake). Sem identidade `discord` ⇒ **403** `sem_identidade_discord` (fecha o cadastro por e-mail, Pitfall 2). Dali em diante o perfil é achado por `auth_user_id = sub` (`uuid`), e o `discord_id` é imutável nesse perfil.
**Executado:** com `user_metadata.provider_id` adulterado para `999…` (via `PUT /auth/v1/user`), `GET /user` continuou devolvendo `identities[0].id = 777000111222333444`.
Nome, `@` e avatar vêm do **bot**: `GET /guilds/{guild}/members/{id}` (membro: `nick`, `avatar`, `user.username`, `user.global_name`, `user.avatar`, `roles`); para não-membro (404/`10007`) usa `GET /users/{id}` (`[ASSUMED]` que o token de bot é aceito; a doc não declara auth).

### Pattern 5: Conferência com o Discord (bot REST) que nunca concede por engano

**What:** `DiscordClient` em cima de `@discordjs/rest`, com `api` configurável (`DISCORD_API_BASE`, padrão `https://discord.com/api`; o E2E aponta para o falso). Resultado tipado: `{ kind: 'membro', roles, nick, avatar, user } | { kind: 'nao-membro', user } | { kind: 'falha', motivo }`. **Só `membro`/`nao-membro` alteram o estado**; `falha` (rede, 5xx, 429 esgotado, 401/403 do bot) mantém o último estado e é registrada (Sentry com tag, sem token). Membro do clã = interseção de `roles` com `DISCORD_MEMBER_ROLE_IDS` não vazia (D-01).
```typescript
// Source: discord-api-types@0.38.59 (Routes.guildMember(guildId,userId), Routes.guildRoles(guildId), RESTJSONErrorCodes.UnknownMember = 10007) e @discordjs/rest@2.6.3 (`api`, DiscordAPIError.code/.status) lidos nos tarballs
import { REST, DiscordAPIError } from '@discordjs/rest';
import { Routes, RESTJSONErrorCodes, type APIGuildMember, type APIUser } from 'discord-api-types/v10';

const rest = new REST({ version: '10', api: env.DISCORD_API_BASE, timeout: 10_000, retries: 2 }).setToken(env.DISCORD_BOT_TOKEN);
try {
  const m = (await rest.get(Routes.guildMember(guildId, discordId))) as APIGuildMember;
  return { kind: 'membro', /* … */ };
} catch (e) {
  if (e instanceof DiscordAPIError && e.status === 404 && e.code === RESTJSONErrorCodes.UnknownMember) return { kind: 'nao-membro' /* + GET /users/{id} */ };
  return { kind: 'falha', motivo: classificar(e) };   // 401/403 do bot, 429, 5xx, timeout, rede
}
```
O envio de `User-Agent` com formato `DiscordBot ($url, $version)` é exigido pela doc do Discord; o `@discordjs/rest` já envia o seu. `[CITED: docs.discord.com/developers/reference]`.

### Pattern 6: Mudanças de papel como transação serializada

**What:** `IdentidadeService.mudarPapel/bloquear/desbloquear` abrem `prisma.$transaction`, executam `SELECT pg_advisory_xact_lock(hashtext('identidade:admins'))`, releem o alvo e a contagem de admins, aplicam a regra (último admin ⇒ erro `ultimo_admin`, 409), gravam a mudança **e** a linha de `role_changes` na mesma transação. A rotina de conferência usa o mesmo serviço (nunca rebaixa admin, pois admin independe do cargo, D-06). O bootstrap (D-09) também roda sob o lock: promove se `count(admin) = 0` e o ID está em `BOOTSTRAP_ADMIN_DISCORD_IDS`. Com **vários** IDs na lista só o primeiro a logar vira admin (é o que o D-09 manda); documentar no runbook.
Reserva no banco: trigger `BEFORE UPDATE OF role OR DELETE ON profiles` que, quando `OLD.role = 'admin'` e o resultado deixaria zero admins, lança exceção (`ERRCODE '23514'`, mensagem `ultimo_admin`) depois de tomar o mesmo advisory lock.

### Pattern 7: Esquema (decisões one-way em negrito)

```sql
-- Source: padrão da baseline (apps/api/prisma/migrations/20261117120000_baseline/migration.sql:29-31)
-- "GRANT USAGE ON SCHEMA public TO app_api;
--  GRANT SELECT ON heartbeat TO app_api;
--  CREATE POLICY heartbeat_app_api_select ON heartbeat FOR SELECT TO app_api USING (true);"
CREATE TABLE profiles (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id        uuid        NOT NULL UNIQUE,          -- sub do JWT; SEM FK para auth.users (app_api não enxerga o schema auth)
  discord_id          text        NOT NULL UNIQUE CHECK (discord_id ~ '^[0-9]{17,20}$'),  -- snowflake como TEXT (ROADMAP)
  handle              text        NOT NULL UNIQUE CHECK (handle ~ '^[a-z0-9_.]{2,32}$'),
  display_name        text        NOT NULL,
  avatar_guild_hash   text, avatar_user_hash text,
  role                text        NOT NULL DEFAULT 'none' CHECK (role IN ('none','moderator','admin')),
  clan_member         boolean     NOT NULL DEFAULT false,    -- último estado CONFIRMADO (D-04)
  publish_blocked     boolean     NOT NULL DEFAULT false,
  discord_role_ids    text[]      NOT NULL DEFAULT '{}',
  last_checked_at     timestamptz, last_check_failed_at timestamptz,
  created_at          timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE profile_handles (handle text PRIMARY KEY, profile_id uuid NOT NULL REFERENCES profiles(id), retired_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE discord_roles (id text PRIMARY KEY, name text NOT NULL, color_primary integer NOT NULL DEFAULT 0, position integer NOT NULL, managed boolean NOT NULL, show_badge boolean NOT NULL DEFAULT false, grants_member boolean NOT NULL DEFAULT false, updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE role_changes (       -- append-only (D-11, one-way)
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), occurred_at timestamptz NOT NULL DEFAULT now(),
  actor_profile_id uuid REFERENCES profiles(id),
  actor_kind text NOT NULL CHECK (actor_kind IN ('admin','bootstrap','discord_sync')),
  target_profile_id uuid NOT NULL REFERENCES profiles(id),
  kind text NOT NULL CHECK (kind IN ('role','publish_block','membership')),
  from_value text, to_value text NOT NULL
);
CREATE TABLE sync_state (id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1), last_full_sync_at timestamptz, last_full_sync_started_at timestamptz);
-- Para cada tabela: ENABLE ROW LEVEL SECURITY; REVOKE ALL FROM anon, authenticated, service_role;
-- GRANT mínimo ao app_api (role_changes: SELECT, INSERT apenas) e uma POLICY FOR <cmd> TO app_api por comando concedido.
-- role_changes: trigger BEFORE UPDATE OR DELETE OR TRUNCATE que lança exceção (defesa extra; vale até para o dono).
```
Detalhes: `UPDATE` do perfil nunca toca `auth_user_id`/`discord_id`; `GRANT UPDATE (coluna, …)` por coluna restringe o resto. Os `CHECK` repetem os enums do Zod compartilhado. **O PostgREST anônimo (job `postgrest-anon` da CI) cobre as tabelas novas sozinho**, mas `PROTECTED_TABLES` em `apps/api/scripts/verify-db-security.mjs:21` (`const PROTECTED_TABLES = ['heartbeat', '_prisma_migrations'];`) e o `rls.int-spec.ts` precisam listar as novas.

### Anti-Patterns to Avoid

- **Ler o ID/nome/avatar do Discord de `user_metadata`/`user_metadata.provider_id` do JWT:** forjável pelo próprio usuário (provado). Vale para qualquer claim dentro de `user_metadata`.
- **Confiar no `role` do JWT ou em `app_metadata` para papel do blog:** o papel vem sempre do banco, a cada requisição (cache no máximo de segundos, e nesta escala sem cache).
- **Cookie de sessão sem `httpOnly: true` explícito:** o default do `@supabase/ssr` é `false`.
- **`getSession()` para autorizar no servidor:** só `getClaims()`; o `access_token` lido de `getSession()` só é **repassado** à API, que o valida.
- **Cron em horário fixo para a conferência diária.**
- **Fallback silencioso quando o Discord falha** (virar "não-membro" rebaixaria todo mundo por uma queda do Discord; virar "membro" concederia por engano). Falha ⇒ não muda nada.
- **FK de `profiles` para `auth.users`:** acopla o schema `auth` do Supabase ao Prisma e o `app_api` não tem acesso a ele.
- **`redirect_to` montado a partir de `request.url`/`Host`:** use `SITE_URL` do ambiente.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Verificação de JWT, JWKS, cache e rotação de chaves | Parser/verificador de JWT próprio | `jose` (`createRemoteJWKSet`/`jwtVerify`) | Cooldown e cache do JWKS, `kid`, lista de algoritmos e `alg:none` já tratados e testados aqui |
| Sessão, PKCE, refresh, chunking de cookie | Cookies próprios com o token | `@supabase/ssr` | O chunking (3180 B), a limpeza de chunks velhos e o verifier PKCE têm armadilhas (chunks de gerações misturadas) |
| Rate limit e fila de 429 do Discord | `setTimeout` e contadores | `@discordjs/rest` (buckets, `Retry-After`) | Respeita o limite por rota e o global; configure `retries`/`timeout` |
| Contagem/bloqueio do último admin | `if (count > 1)` sem trava | `pg_advisory_xact_lock` + trigger | Duas demissões concorrentes passam no `if` e zeram os admins |
| Trilha só de inserção | Convenção "ninguém dá UPDATE" | `GRANT SELECT, INSERT` + trigger que bloqueia UPDATE/DELETE/TRUNCATE | Imutabilidade garantida pelo banco, testável |
| Cálculo de contraste das insígnias | Fórmula nova | `apps/web/lib/contrast.ts` (`contrastRatio`, `relativeLuminance`) já testado | UI-SPEC manda estender com `corDaInsignia(hex, tema)` |
| Validação de `next` (caminho de retorno) | Regex solta no handler | Uma função `safeNext()` única, com testes (`/x` ok; `//x`, `/\x`, `http:`, controles ⇒ `/`) | Redirecionamento aberto é o erro clássico do fluxo OAuth |
| Validação de entrada | `if`s manuais | Zod de `packages/shared` + `StandardSchemaValidationPipe` (já registrado) com `z.strictObject` nas mutações | SDD; o mesmo schema vale no web |
| Hash do avatar → URL | Concatenação espalhada | Uma função pura em `packages/shared` que implementa as 3 regras da doc (servidor, global, padrão) | O índice do avatar padrão muda entre o sistema novo e o legado |

**Key insight:** o que parece "só login" é, na verdade, uma fronteira de confiança em três pontos (token, `user_metadata`, Discord). Cada um tem uma biblioteca ou um padrão que já resolve o caso difícil; o código próprio fica nas regras do blog (papéis, bloqueio, histórico).

## Common Pitfalls

### Pitfall 1: `user_metadata` do JWT é controlado pelo usuário
**What goes wrong:** a API usa `user_metadata.provider_id` como ID do Discord; um usuário logado chama `PUT /auth/v1/user` com `{"data":{"provider_id":"<ID de um admin do bootstrap>"}}` e o novo token carrega o valor falso (`user_metadata.provider_id = 999999999999999999` no JWT após o refresh, **executado**). Vira escalada de privilégio (bootstrap de admin, gate de membro).
**Why it happens:** o Supabase trata `user_metadata` como dado do usuário; `app_metadata` e `identities` são do servidor.
**How to avoid:** o ID do Discord vem de `GET /auth/v1/user` → `identities[].id` (continuou correto após a adulteração, **executado**). Nome/`@`/avatar vêm do bot. Teste de contrato: perfil criado com `user_metadata` adulterado mantém o `discord_id` da identidade.
**Warning signs:** código que lê `payload.user_metadata`/`user.user_metadata` na API.

### Pitfall 2: Provedor de e-mail do Supabase de produção está ligado e o cadastro está aberto
**What goes wrong:** `GET <SUPABASE_URL>/auth/v1/settings` (com a chave publishable, lida em 2026-12-04) devolve `external: { email: true }`, `disable_signup: false`, `mailer_autoconfirm: false`, `external.discord: false`. Qualquer pessoa cria conta por e-mail/senha, confirma o próprio e-mail e recebe um JWT válido. Sem tratamento isso contradiz o AUTH-01 ("exclusivamente com Discord").
**How to avoid:** (a) **tarefa manual:** desligar o provedor Email (e conferir que anonymous sign-ins está desligado: `anonymous_users` não veio como `true`) no painel; (b) na API, `POST /me/sessao` exige identidade `discord` (403 `sem_identidade_discord`); e todas as rotas autenticadas exigem que exista perfil provisionado (ou são só de leitura da própria sessão). Incluir um teste negativo: JWT válido de usuário sem identidade Discord ⇒ 403.
**Warning signs:** `/auth/v1/settings` com algum provedor `true` além de `discord`.

### Pitfall 3: Cookie da sessão não é httpOnly por padrão
**What goes wrong:** `createServerClient` sem `cookieOptions` grava `httpOnly: false` (`DEFAULT_COOKIE_OPTIONS`). JavaScript injetado lê o token.
**How to avoid:** `cookieOptions: { httpOnly: true, sameSite: 'lax', path: '/', secure: <https> }` (Pattern 1) e um teste E2E que lê `document.cookie` e não encontra `sb-` (ao mesmo tempo que `context.cookies()` encontra, com `httpOnly: true`).

### Pitfall 4: O token OAuth do Discord do usuário fica no cookie
**What goes wrong:** após `exchangeCodeForSession` o JSON do cookie contém `provider_token` e `provider_refresh_token` (**executado**); `GET /user` e o `getClaims` não precisam deles.
**How to avoid:** `setSession({ access_token, refresh_token })` logo em seguida (o cookie passou a ter só `access_token, refresh_token, user, token_type, expires_in, expires_at`, **executado**). Teste: o cookie decodificado não tem `provider_token`.

### Pitfall 5: Renovação do token fora de lugar derruba a sessão
**What goes wrong:** Server Components não gravam cookie; o token expira (1 h), a renovação roda num RSC e o novo par se perde; na próxima requisição o refresh token antigo é reutilizado (a rotação invalida).
**How to avoid:** `getClaims()` cedo, em `proxy.ts` (para `/admin` e `/entrar`) e dentro dos Route Handlers; repassar `Cache-Control: no-store` que o `setAll` recebe. Páginas públicas estáticas **não** leem sessão.

### Pitfall 6: Cold start da Render durante o login
**What goes wrong:** a API dorme após 15 min (`docs/runbooks/render.md`: "o primeiro acesso espera cerca de 1 minuto"); o callback chama a API e o navegador fica minutos "carregando".
**How to avoid:** híbrido: no `/entrar/iniciar` use `after(() => fetch(API/health/live))` (acorda enquanto a pessoa autoriza no Discord); no callback faça a chamada com teto de ~8 s; se estourar, `302` para `/entrar/conferindo`, que chama `POST /api/sessao/conferir` (Route Handler com `export const maxDuration = 90`, Vercel Hobby aceita até 300 s com Fluid compute, `[CITED: vercel.com/docs/functions/configuring-functions/duration]`) mostrando a tela de espera do UI-SPEC. Ao passar de 60 s: segue logado, aviso "Discord fora" (D-04). A conferência é idempotente.

### Pitfall 7: O `@` do `/membros/@usuario` chega codificado
**What goes wrong:** `app/membros/[handle]/page.tsx` recebe `params.handle === '%40zeca'` tanto para `/membros/@zeca` quanto para `/membros/%40zeca` (**executado no Next 16.4.6**; o resultado de `decodeURIComponent` é `@zeca`). Além disso, com `generateStaticParams` vazio a página foi servida com `x-nextjs-cache: MISS` e depois `HIT`: ficaria em cache.
**How to avoid:** `decodeURIComponent` e exigir o prefixo `@` (senão `notFound()`); validar com o regex do handle; **não** usar nome de pasta começando com `@` (é slot de rota paralela). Nesta fase renderize o perfil dinâmico (`fetch(..., { cache: 'no-store' })`), porque a visibilidade (D-19) e as insígnias mudam sem deploy; a estratégia de cache fica para o spike do Cache Components da Fase 6. `permanentRedirect()` para o handle antigo.

### Pitfall 8: Rotação de handle colide com o `UNIQUE`
**What goes wrong:** o Discord reaproveita `@usuario`: B passa a ter o `@` que A largou, mas o perfil de A só atualiza no login ou na conferência diária; o `UNIQUE (handle)` faz o login de B falhar.
**How to avoid:** no upsert, se outro perfil tem o handle desejado, primeiro **reconferir A** pelo bot (atualiza o handle dele); se não resolver, trocar o handle de A para `u<discord_id>` na mesma transação e registrar em `profile_handles`. A busca do perfil prefere sempre o handle **atual**; `profile_handles` só serve de redirecionamento quando nenhum perfil atual usa aquele handle (mais recente vence). Handle fora do padrão (`[a-z0-9_.]{2,32}`, contas legadas) cai em `u<discord_id>`.

### Pitfall 9: Rate limit e 429 do Discord na conferência geral
**What goes wrong:** conferir N perfis em paralelo estoura o limite por rota (e, com 10 000 respostas inválidas em 10 min, o Cloudflare bane o IP, `[ASSUMED]` de treinamento).
**How to avoid:** sequencial (ou concorrência 2) pelo `@discordjs/rest`, `retries` baixo, parada antecipada quando o bot recebe 401/403 repetido (token inválido ou bot fora do servidor) e resultado `parcial` (UI-SPEC: "Conferidos {n} de {total}"). Cargos (`/roles`) com 1 chamada por conferência geral.

### Pitfall 10: Conferência diária que não roda
**What goes wrong:** `@Cron` em horário fixo + Render dormindo/reiniciando ⇒ a janela passa e ninguém é reconferido por dias.
**How to avoid:** `@Interval(3_600_000)` (ou `@Cron('0 * * * *')`) que lê `sync_state.last_full_sync_at`; se `> 24 h`, adquire `pg_try_advisory_lock` e roda. O botão "Ressincronizar" usa a mesma função, com a regra de "1 por minuto" (`last_full_sync_started_at`). O UptimeRobot (5 min) mantém a API acordada; sem ele, o primeiro login do dia dispara a rotina por "stale".

### Pitfall 11: Último admin e corrida
**What goes wrong:** dois admins se rebaixam ao mesmo tempo; ambos veem "o outro ainda é admin" e o sistema fica com zero admins.
**How to avoid:** Pattern 6 e um teste de integração com **duas transações concorrentes** em Postgres real (uma deve falhar com `ultimo_admin`). Incluir a rotina automática no mesmo teste (ela nunca mexe em `role`).

### Pitfall 12: E-mail do Discord (D-27) não pode ser evitado no Supabase
**What goes wrong:** o GoTrue sempre pede os escopos `email` e `identify` (`oauthScopes := []string{"email","identify"}` em `discord.go`; escopos extras só são **acrescentados**) e guarda o e-mail em `auth.users`/`auth.identities`; o JWT também carrega `email`. Contas sem e-mail **falham** com `error=server_error&error_description=Error getting user email from external provider` (executado), a menos que o provedor tenha `EmailOptional` (variável `GOTRUE_EXTERNAL_DISCORD_EMAIL_OPTIONAL=true`; com ela o login passou, `email: ''`, executado).
**How to avoid:** (a) tarefa manual: ativar "Allow users without an email" para o Discord no painel do Supabase (nome do botão `[ASSUMED]`: o campo existe no código do GoTrue; o rótulo veio de fontes de terceiros); (b) o blog nunca copia o e-mail (a API não lê `email` do token nem do `/user`); (c) o texto da Privacidade deve dizer a verdade: o e-mail "não aparece no blog e não é usado para nada" continua certo, mas convém acrescentar "e fica só no serviço de login" (ver Assumptions e Open Questions); (d) o callback trata `error`/`error_description` na query (cancelou, falhou) mapeando para a copy de `/entrar?erro=`.

### Pitfall 13: Testes existentes que passam a falhar
**What goes wrong:** `apps/web/e2e/navegacao.spec.ts:30` (`/Explorar|Perfil|Entrar|em breve/` no header) quebra com o botão Entrar (a linha 17, `toHaveCount(3)` na nav "Principal", segue valendo se o slot da conta ficar fora dessa `<nav>`); `lib/security-headers.test.ts:62` (`['img-src', "'self' data: blob:"]`); testes de `site-header`, `mobile-menu`, `layout`, `lib/conteudo.test.ts` e `app/privacidade/page.test.tsx` (texto e contagem de itens da Privacidade).
**How to avoid:** a tarefa que muda cada componente atualiza o teste e o cenário BDD correspondente (`docs/bdd/*.md`) no mesmo commit (RED primeiro).

### Pitfall 14: `secure` e ambiente de teste
**What goes wrong:** `secure: true` fixo impede o cookie em `http://127.0.0.1` do E2E (`[ASSUMED]` que o Chromium aceita `Secure` em `127.0.0.1`; a regra documentada vale para `localhost`).
**How to avoid:** derivar de `new URL(process.env.SITE_URL).protocol === 'https:'`.

## Code Examples

### Rota de início do login (sem redirecionamento aberto)
```typescript
// Source: padrão do Supabase para `signInWithOAuth` no servidor (`skipBrowserRedirect`), executado com o @supabase/ssr@0.12.7
export async function GET(request: Request) {
  const next = safeNext(new URL(request.url).searchParams.get('next'));   // '/…' só do próprio site
  const sb = await supabaseServer();
  const { data, error } = await sb.auth.signInWithOAuth({
    provider: 'discord',
    options: { redirectTo: `${process.env.SITE_URL}/auth/callback`, skipBrowserRedirect: true },
  });
  if (error || !data.url) return redirect('/entrar?erro=falha');
  (await cookies()).set('nl_next', next, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 600, secure: siteIsHttps() });
  after(() => { void fetch(`${process.env.API_URL}/health/live`).catch(() => undefined); });
  return Response.redirect(data.url, 302);
}
```

### Esqueleto do guard (a verificar no teste: papel vem do banco, não do token)
```typescript
// [ASSUMED: padrão Nest; não executado nesta sessão] — APP_GUARD na ordem Auth → Throttler → Roles
@Injectable()
export class AuthGuard implements CanActivate {
  async canActivate(ctx: ExecutionContext) {
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [ctx.getHandler(), ctx.getClass()])) return true;
    const req = ctx.switchToHttp().getRequest();
    const token = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1];
    if (!token) throw new UnauthorizedException();
    try { req.auth = await verifySupabaseJwt(token, this.resolver, this.issuer); }
    catch { throw new UnauthorizedException(); }          // corpo igual para todo erro
    return true;
  }
}
// RolesGuard: carrega o perfil por auth_user_id a CADA requisição; 'admin' exige profile.role === 'admin'; senão 403 (a API) / 404 (o Next).
```

### Contrato compartilhado (SDD) de permissão
```typescript
// packages/shared/src/auth.ts  [ASSUMED: desenho; segue o padrão de packages/shared/src/status.ts]
export const papelSchema = z.enum(['none', 'moderator', 'admin']);
export function podePublicar(p: { role: Papel; clanMember: boolean; publishBlocked: boolean }): boolean {
  if (p.role === 'admin' || p.role === 'moderator') return true;       // D-06 (independe do cargo)
  return p.clanMember && !p.publishBlocked;                            // D-01, D-08
}
export function temPerfilPublico(p: { role: Papel; clanMember: boolean }) { return p.role !== 'none' || p.clanMember; } // D-19
```

### GoTrue para o E2E (executado nesta sessão; os `-e` essenciais)
```bash
# Pré-requisito (uma vez, como superusuário do container): senha do papel que o GoTrue usa
#   psql -U supabase_admin -c "ALTER ROLE supabase_auth_admin WITH PASSWORD 'postgres'"   # credencial só de teste
docker run -d --name gotrue --add-host host.docker.internal:host-gateway -p 127.0.0.1:9999:9999 \
  -e GOTRUE_API_HOST=0.0.0.0 -e GOTRUE_API_PORT=9999 -e DB_NAMESPACE=auth -e GOTRUE_DB_DRIVER=postgres \
  -e GOTRUE_DB_DATABASE_URL='postgres://supabase_auth_admin:postgres@<host-do-db>:<porta>/postgres' \
  -e API_EXTERNAL_URL=http://127.0.0.1:54321/auth/v1  -e GOTRUE_JWT_ISSUER=http://127.0.0.1:54321/auth/v1 \
  -e GOTRUE_SITE_URL=http://127.0.0.1:3200 -e GOTRUE_URI_ALLOW_LIST=http://127.0.0.1:3200/auth/callback \
  -e GOTRUE_JWT_SECRET=<32+ chars> -e GOTRUE_JWT_AUD=authenticated -e GOTRUE_JWT_EXP=3600 \
  -e GOTRUE_JWT_KEYS='[<JWK EC P-256 privada com kid e alg ES256>]' -e GOTRUE_JWT_VALID_METHODS=ES256,HS256 \
  -e GOTRUE_DISABLE_SIGNUP=false -e GOTRUE_MAILER_AUTOCONFIRM=true \
  -e GOTRUE_EXTERNAL_DISCORD_ENABLED=true -e GOTRUE_EXTERNAL_DISCORD_CLIENT_ID=fakeid -e GOTRUE_EXTERNAL_DISCORD_SECRET=fakesecret \
  -e GOTRUE_EXTERNAL_DISCORD_REDIRECT_URI=http://127.0.0.1:54321/auth/v1/callback \
  -e GOTRUE_EXTERNAL_DISCORD_URL=http://<host-do-falso>:9876 -e GOTRUE_EXTERNAL_DISCORD_EMAIL_OPTIONAL=true \
  supabase/gotrue:v2.199.0
```
Na CI (Linux nativo) use `--network host` e `127.0.0.1` para o DB e para o Discord falso (o navegador do Playwright também resolve `127.0.0.1`). Em Docker Desktop/WSL o `--network host` não alcança o host: usar `-p` + `host.docker.internal` e reescrever o host com `page.route` (só para depuração local; o E2E oficial roda na CI, D-09). O `Location` que o GoTrue devolve para o Discord é `<GOTRUE_EXTERNAL_DISCORD_URL>/api/oauth2/authorize?...` (executado), então o falso responde em `/api/oauth2/authorize`, `/api/oauth2/token` e `/api/users/@me`.

### Fluxo da conferência com resultado serializável (pseudo-contrato)
```typescript
// POST /me/sessao → 200
{ perfil: { handle, nome, avatarUrl }, papel: 'none'|'moderator'|'admin', membro: boolean,
  podePublicar: boolean, temPerfilPublico: boolean, primeiroLogin: boolean, conferencia: 'ok' | 'falhou' | 'nunca' }
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `middleware.ts` | `proxy.ts` (Node runtime) | Next 16 | Renovação de sessão do Supabase vai no `proxy.ts` |
| `getSession()` no servidor | `getClaims()` (verifica assinatura por JWKS quando o token é assimétrico) | Supabase 2025 | `getClaims` cai para `getUser()` só com HS256/sem `kid` |
| Segredo HS256 legado do JWT | Chaves de assinatura assimétricas (ES256) + JWKS | Supabase 2025 | **Produção já serve JWKS com 1 chave ES256** (lido de `/auth/v1/.well-known/jwks.json`, 2026-12-04) |
| Role `color` do Discord | `colors.primary_color/secondary_color/tertiary_color` | docs atuais | `color` é obsoleto mas ainda vem; usar `colors.primary_color` (UI-SPEC) |
| `anon`/`service_role` JWT | `sb_publishable_`/`sb_secret_` | Supabase 2025/2026 | A chave publishable do env do GitHub já é desse formato |

**Deprecated/outdated:**
- `@supabase/auth-helpers-*`: o `createServerClient` avisa se detectado (`warnDeprecatedPackage`).
- `GET /guilds/{id}/members` (List Guild Members) exige a intent privilegiada `GUILD_MEMBERS`; **não** usar. O `Get Guild Member` e o `Get Guild Roles` não citam intent nem permissão na doc (`[CITED: docs.discord.com/developers/resources/guild]`), mas isso é silêncio da doc: ver A1.

## Assumptions Log

> Itens `[ASSUMED]`: precisam de confirmação (automática no spike indicado ou manual do autor) antes de virarem decisão.

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `GET /guilds/{id}/members/{id}` e `GET /guilds/{id}/roles` funcionam com o token do bot, sem intent privilegiada e sem permissão extra, com o bot apenas no servidor (a doc é **silenciosa**; ausência de requisito ≠ prova) | Pattern 5, Summary | O gate de membro não funciona; precisa de intent/permissão ou do plano B (`guilds.members.read` no login). **Spike com o bot real é a primeira tarefa manual da produção** |
| A2 | Para quem não está no servidor o Discord responde 404 com código `10007` (o código existe em `discord-api-types`: `UnknownMember = 10007`, lido; o comportamento do endpoint não foi executado) | Pattern 5 | Não-membro seria tratado como "falha" (mantém estado) em vez de "não-membro"; usuário novo fica comum de qualquer jeito (seguro), mas ex-membro nunca perde o cargo |
| A3 | `GET /users/{id}` aceita o token de bot (doc não declara auth) | Pattern 4 | Nome/avatar de não-membros caem para o `user_metadata` (só exibição, spoofável) ou ficam vazios |
| A4 | O Supabase hospedado exige o header `apikey` em `GET /auth/v1/user` (o GoTrue puro do spike não exigiu) e o aceita com a chave publishable | Pattern 4 | Perfil nunca é criado em produção. Sempre enviar `apikey`; confirmar no 1º deploy |
| A5 | O painel hospedado tem o interruptor "Allow users without an email" por provedor, equivalente a `EMAIL_OPTIONAL` (o campo existe no GoTrue; o rótulo veio de fontes de terceiros) | Pitfall 12 | Contas Discord sem e-mail não conseguem entrar em produção |
| A6 | `config.toml` do Supabase CLI aceita `[auth.external.discord] url` e `email_optional` (a doc do CLI não lista) | Alternatives | Só afeta a alternativa descartada |
| A7 | O Supabase hospedado se comporta como o GoTrue local quanto a `user_metadata` gravável e presente no JWT (mesmo software) | Pitfall 1 | Se não fosse, o risco seria menor; a mitigação vale igual |
| A8 | Trigger `BEFORE UPDATE/DELETE` na tabela de histórico dispara para o dono (`postgres`) mesmo depois da migration que revoga `EXECUTE` de funções para `PUBLIC` | Pattern 7 | A defesa extra falharia; o `GRANT` mínimo já impede o `app_api`. Provar no `*.int-spec.ts` |
| A9 | Chromium aceita cookie `Secure` em `http://127.0.0.1` | Pitfall 14 | Mitigado derivando `secure` do `SITE_URL` |
| A10 | Mais de ~10 000 respostas 4xx/429 em 10 min banem o IP no Discord (limite "invalid request") | Pitfall 9 | Só afeta o tamanho do `retries`; improvável nesta escala |
| A11 | Plano Free do Supabase não oferece `sessions.timebox`/`inactivity_timeout` | D-25 | Nada a configurar; D-25 ("até sair") é o comportamento padrão |
| A12 | O texto da Privacidade com a frase "e fica só no serviço de login" é aceitável para o autor | Pitfall 12 | Autor aprova no checkpoint do D-28 |

## Open Questions (RESOLVED)

Todas as perguntas abaixo foram resolvidas antes do planejamento ou dentro dos planos; cada uma traz a linha **Resolução** com a decisão e o plano que a executa.

1. **Estado do header quando o cookie é válido e a API está dormindo**
   - What we know: UI-SPEC diz "Falha ao ler a sessão ⇒ estado deslogado (nunca finge sessão nem permissão)"; o cold start leva ~1 min.
   - What's unclear: se "falha ao ler a sessão" inclui "API fora".
   - Recommendation: separar os dois casos. Cookie inválido/ausente ⇒ deslogado. Cookie válido + API fora ⇒ logado só com avatar/nome do cookie e o item "Sair"; sem "Meu perfil" nem "Papéis". Assim o usuário não "perde o login" a cada cold start. Levar ao autor como decisão pequena.
   - **Resolução (RESOLVED):** decidido pelo autor como D-30 no 03-CONTEXT.md (cookie válido com a API dormindo mostra a pessoa logada só com o nome, o avatar e "Sair"). Implementado no 03-10 (Task 2, `resolverSessao` e `GET /api/sessao`).
2. **E2E: container do GoTrue vs. Supabase CLI**
   - What we know: o container + Discord falso foi provado de ponta a ponta; o CLAUDE.md e o CONTEXT citam o CLI 3.5.0.
   - What's unclear: se o `config.toml` do CLI expõe `url`/`email_optional` do Discord.
   - Recommendation: seguir com o container (rápido, reaproveita o `supabase/postgres` do job, digest fixado) e registrar o desvio do CLAUDE.md numa nota do plano; se o autor preferir o CLI, o spike é de 30 min.
   - **Resolução (RESOLVED):** decidido pelo autor como D-29 no 03-CONTEXT.md (container do GoTrue + Discord falso, sem o Supabase CLI). Implementado no 03-03, que também registra o desvio no `.claude/CLAUDE.md` e no `.planning/research/STACK.md`.
3. **Aviso de e-mail na Privacidade (D-27/D-28)**
   - What we know: o Supabase guarda o e-mail em `auth.users`; o blog não o copia; o Sentry está com `dataCollection` zerado (sem `setUser`, conferido em `apps/api/src/instrument.ts` e nos arquivos do web).
   - What's unclear: se o autor quer a frase honesta "fica só no serviço de login".
   - Recommendation: propor no checkpoint do D-28; o item 5 da lista ("avisos de erro sem dados pessoais") continua verdadeiro **desde que** a fase não chame `Sentry.setUser`.
   - **Resolução (RESOLVED):** a frase honesta ("fica só no serviço de login: não aparece no blog e não é usado para nada") vai ao autor no checkpoint `checkpoint:decision` do 03-05 (Task 1, D-28), junto com a Assumption A12; a condição do Sentry vira a guarda `scripts/privacidade-guard.test.mjs` no mesmo plano (nenhum `setUser`, nenhum `sendDefaultPii: true`).
4. **Quantos IDs no `BOOTSTRAP_ADMIN_DISCORD_IDS`**
   - Com a regra do D-09 só o primeiro a logar vira admin. Se o autor listar dois IDs esperando dois admins, o segundo precisa ser promovido pelo painel. Documentar no runbook; não muda o código.
   - **Resolução (RESOLVED):** sem mudança de código. O 03-04 grava em `docs/runbooks/discord.md` que a variável só promove enquanto não há admin (com vários IDs, só quem entrar primeiro vira admin; os outros são promovidos pelo painel do 03-14), e o 03-06 implementa a regra do D-09 sob o advisory lock.
5. **Cache do perfil público**
   - Renderização dinâmica agora (simples e sempre fresca); `revalidate` por tempo só se o custo da API acordando incomodar. A Fase 6 decide com o spike de Cache Components.
   - **Resolução (RESOLVED):** renderização dinâmica nesta fase: o 03-13 busca o perfil com `callApi` (`cache: 'no-store'`) a cada visita; `revalidate` por tempo fica fora do escopo da fase e é decidido na Fase 6, junto com o spike de Cache Components.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | tudo | ✓ | v26.13.1 | — |
| pnpm | workspace | ✓ | no PATH (`pnpm@12.21.0` fixado no `package.json`) | — |
| Docker (daemon, Docker Desktop) | Postgres de teste, GoTrue, E2E local | ✓ | 29.9.3 (`blognolaw-db-test-1` rodando em `127.0.0.1:54329`) | CI tem Docker nativo |
| `supabase/postgres:17.12.0.000` | testes de integração e E2E | ✓ | mesma imagem da CI | — |
| `supabase/gotrue:v2.199.0` | E2E/dev com Auth real | ✓ (puxada nesta sessão) | digest `sha256:85c8323c…cf01f` | — |
| Supabase CLI | só se escolhido no lugar do container | ✗ (não instalado; `npm view supabase` = 3.5.0) | — | Container do GoTrue (recomendado) |
| Playwright Chromium no WSL | E2E local | ✗ (faltam libs do sistema, nota de memória do projeto) | — | E2E só na CI (D-09) ou imagem Docker do Playwright |
| Aplicação/bot do Discord, servidor do clã, IDs de cargos | AUTH-03/06 em produção | ✗ **tarefa manual do autor** | — | Sem fallback: a produção real depende disso |
| Supabase de produção: provedor Discord ligado, e-mail desligado, "sem e-mail" ligado, Site URL e allowlist | AUTH-01 em produção | ✗ (`external.discord: false`, `email: true` hoje) | — | Tarefa manual do autor |
| JWKS assimétrico em produção | SEC-01 | ✓ (1 chave ES256, `kid` `bef8e3e2…`) | — | — |
| Variáveis novas na Render e na Vercel | produção | ✗ **tarefa manual** (a API da Render dá 403 ao escrever env-vars; "Save only" no painel e depois o `Deploy API`) | — | — |

**Missing dependencies with no fallback:** aplicação/bot do Discord e IDs (autor); configuração do Supabase de produção (autor); env-vars da Render/Vercel (autor).
**Missing dependencies with fallback:** Supabase CLI (container do GoTrue); Chromium local (CI).

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | Vitest 4.1.12 (API: projetos `unit`, `http`, `int`; web: `unit`, `int`), Supertest 7.3.2, Playwright 1.65.1 + `@axe-core/playwright` 4.14.0 (E2E, só na CI), `node:test` para scripts da raiz |
| Config file | `apps/api/vitest.config.ts`, `apps/web/vitest.config.ts`, `apps/web/playwright.config.ts` (existem; o último ganha `webServer` para GoTrue-proxy e Discord falso) |
| Quick run command | `pnpm --filter @blog/shared test && pnpm --filter @blog/api test && pnpm --filter @blog/web test` |
| Full suite command | `docker compose -f compose.test.yaml up -d --wait && pnpm run verify` (local); `ci-ok` (CI, inclui `e2e`) |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| SEC-01 | Guard recusa sem token, expirado, forjado (outra chave, `kid` roubado), `alg` `none`/HS256, issuer e audience errados, usuário sem identidade Discord | unit + http | `pnpm --filter @blog/api test` e `test:http` | ❌ Wave 0 (`src/auth/*.spec.ts`, `test/auth.http-spec.ts`) |
| SEC-01 | Papel vem do banco: promover/rebaixar vale na próxima requisição, token antigo não importa | int | `pnpm --filter @blog/api test:integration` | ❌ Wave 0 |
| AUTH-01 | Login completo no Discord falso; cookie httpOnly; sessão sobrevive a reabrir o navegador | e2e | `pnpm --filter @blog/web test:e2e -g "@e2e Entrar"` | ❌ Wave 0 |
| AUTH-01 | `provider_token` fora do cookie; `next` só caminho interno | unit (web) | `pnpm --filter @blog/web test` | ❌ Wave 0 |
| AUTH-02 | Sair de qualquer página limpa cookies e mostra o aviso | e2e + unit | idem | ❌ Wave 0 |
| AUTH-03 | Com cargo ⇒ membro; sem cargo ⇒ comum; Discord fora ⇒ último estado; usuário novo + falha ⇒ comum | unit (serviço, cliente Discord falso) + e2e | `pnpm --filter @blog/api test` | ❌ Wave 0 |
| AUTH-04 | Visitante lê tudo; `/admin/papeis` 404; rotas de escrita 401 | e2e + http | idem | ❌ Wave 0 |
| AUTH-05 | Promover/rebaixar; último admin bloqueado (corrida com 2 transações); histórico append-only | int + e2e | `pnpm --filter @blog/api test:integration` | ❌ Wave 0 |
| AUTH-06 | Insígnias: cargos novos ocultos, ordem por `position`, cor ajustada nos 2 temas, `colors.primary_color` | unit (`corDaInsignia`, serviço) + e2e + axe | `pnpm --filter @blog/web test` | ❌ Wave 0 |
| (QA/SEC-04) | RLS/GRANT nas tabelas novas; `app_api` sem UPDATE/DELETE em `role_changes`; anônimo no PostgREST não lê | int + CI `postgrest-anon` | `pnpm --filter @blog/api test:integration` | ✅ estender `test/rls.int-spec.ts` e `PROTECTED_TABLES` |

### Sampling Rate
- **Per task commit:** o `<automated>` da tarefa (Vitest do pacote tocado) + `pnpm turbo run lint typecheck`.
- **Per wave merge:** `docker compose -f compose.test.yaml up -d --wait && pnpm run verify`.
- **Phase gate:** `ci-ok` verde no PR (inclui E2E com axe nos dois temas e em 390 px) e UAT em produção com o Discord real.

### Wave 0 Gaps
- [ ] `docs/bdd/login.feature.md`, `gate-membro.feature.md`, `papeis.feature.md` (BDD antes dos testes; cenários Dado/Quando/Então com tags `@unit`/`@int`/`@e2e`).
- [ ] `packages/shared/src/{auth,perfil,papeis}.ts` + testes (SDD).
- [ ] Migration `identidade` + estender `rls.int-spec.ts`, `verify-db-security.mjs` (`PROTECTED_TABLES`) e o teste de corrida do último admin.
- [ ] Harness E2E: `apps/web/e2e/support/{fake-discord.mjs,auth-proxy.mjs,db.ts}`; passos novos no job `e2e` do `ci.yml` (subir o GoTrue com `--network host`, definir a senha do `supabase_auth_admin`, `prepare-test-db`) e `webServer` no `playwright.config.ts`. O Discord falso deve ter endpoint de controle (`ok`/`fora`, usuários e cargos). Specs serializadas, com reset de tabelas por SQL administrativo entre cenários; os de painel só no projeto `chromium`.
- [ ] Atualizar os testes listados no Pitfall 13.
- [ ] Instalar os pacotes (após o `checkpoint:human-verify`).

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | yes | Discord OAuth via Supabase (PKCE); desligar o provedor e-mail; exigir identidade `discord` na API |
| V3 Session Management | yes | Cookies httpOnly + `SameSite=Lax` + `Secure`; renovação em `proxy.ts`; logout `POST` (revoga a sessão no GoTrue); sem token no JS |
| V4 Access Control | yes | Papel lido do banco por requisição; guard global com `@Public()` explícito; `@Roles('admin')`; 404 no Next e 403 na API; IDOR: o painel nunca aceita `profileId` sem revalidar o papel do chamador |
| V5 Input Validation | yes | Zod (`z.strictObject`) em toda rota nova; `safeNext()`; handle com regex; paginação com limites |
| V6 Cryptography | yes | `jose`/Supabase (ES256); nunca implementar JWT à mão; segredos só em env (`DISCORD_BOT_TOKEN` nunca em log: o `pino` já redige `authorization`, `cookie`, `*.token`) |
| V7 Error handling & logging | yes | 401 sem detalhe; falha do Discord para Sentry com tags (sem token, sem corpo); sem `Sentry.setUser` |
| V13 API & Web Service | yes | CORS já restrito (`GET/HEAD/OPTIONS`, sem credenciais); BFF servidor a servidor; rate limit nas rotas novas |

### Known Threat Patterns for esta stack

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Forjar identidade via `user_metadata` | Spoofing / Elevation | ID do Discord só de `identities`; nome/avatar só do bot |
| Cadastro por e-mail em produção | Spoofing | Desligar o provedor; 403 sem identidade Discord |
| Confusão de algoritmo (`none`, HS256 com segredo legado) | Spoofing | `algorithms: ['ES256']`; 9 negativos de teste |
| Token roubado após logout | Spoofing | Aceito: `exp` ≤ 1 h; `session_id` disponível no claim se um dia precisar |
| Redirecionamento aberto em `next` | Tampering | `safeNext()`; `redirectTo` fixo de `SITE_URL`; allowlist exata no Supabase |
| Login/logout CSRF | Tampering | PKCE + `state` do GoTrue; logout só `POST` com cookie `SameSite=Lax` e checagem de `Origin` no handler |
| Conceder permissão numa falha do Discord | Elevation | Resultado `falha` nunca altera `clan_member`; teste dedicado |
| Corrida na regra do último admin | Tampering | Advisory lock + trigger; teste com transações concorrentes |
| Adulteração do histórico | Repudiation | `GRANT SELECT, INSERT` + trigger anti-UPDATE/DELETE/TRUNCATE |
| Enumeração de perfis ocultos | Info disclosure | Perfil oculto e inexistente respondem a mesma 404 |
| Vazamento do token do bot | Info disclosure | Só na Render; redigido nos logs; runbook de rotação (`docs/runbooks/rotacao-segredos.md`) |
| Vazamento do token OAuth do Discord do usuário | Info disclosure | `setSession` sem `provider_token` (Pitfall 4) |
| XSS lendo cookie | Info disclosure | `httpOnly`; CSP existente; avatar `referrerPolicy="no-referrer"` e `img-src` com `https://cdn.discordapp.com` (único acréscimo) |
| Abuso de "Ressincronizar"/mudança de papel | DoS | `@nestjs/throttler` por `sub` + a regra de 1 por minuto; `getTracker` por `sub` depois do `AuthGuard` |

## Project Constraints (from CLAUDE.md)

Diretivas de `.claude/CLAUDE.md` que o plano deve respeitar (mesma autoridade das decisões travadas):

- **Stack:** TypeScript ponta a ponta; Next (web), NestJS (API), Supabase (Postgres, Auth, Storage). Custo mensal zero; só planos gratuitos.
- **Deploy:** Next na Vercel; API em container Docker na Render (primária) com Railway como plano B; API configurada só por variáveis de ambiente e sem estado em memória que importe (a Render reinicia a qualquer momento).
- **Auth:** `jose` + JWKS ES256 com `iss`/`aud`/algoritmo explícitos; **nunca** `@nestjs/jwt`, `passport`, `jsonwebtoken` ou o segredo HS256 legado; papéis do blog vêm do banco, nunca do token; perfil criado just-in-time no Nest (não por trigger em `auth.users`); resolver de chaves injetável (`createLocalJWKSet` nos testes); `getClaims()`, nunca `getSession()` para autorizar.
- **Discord:** `@discordjs/rest` com token de bot; **sem** `discord.js`; cache de nome/cor dos cargos em tabela própria atualizado por `@nestjs/schedule`; nunca chamar o Discord na renderização de página; `colors` em vez de `color`.
- **Sessão no web:** BFF; sessão httpOnly sem cliente Supabase no navegador; login iniciado por Route Handler; Next 16 usa `proxy.ts` (não `middleware.ts`), `await` em `cookies()`/`params`, sem `next lint`. (O CLAUDE.md cita `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`; como o navegador não fala com o Supabase, use a variável **sem** `NEXT_PUBLIC_`, a mesma que o repositório já chama `SUPABASE_PUBLISHABLE_KEY`.)
- **Banco:** Prisma 7.10.1 com versões exatas; migrations em SQL que incluem RLS e grants para `app_api` (sem `BYPASSRLS`); revoke de `anon`/`authenticated`; Prisma Migrate é o único sistema de migrations de `public`; RLS em toda tabela na própria migration.
- **Segurança HTTP:** Zod em toda rota (`z.strictObject` nas mutações); `trust proxy` por saltos (nunca `true`); `@nestjs/throttler` com `getTracker()` por `sub` nas rotas autenticadas vindas do Next; sem Redis.
- **Práticas:** TDD (RED→GREEN→REFACTOR), SDD (contratos Zod em `packages/shared` antes do código), BDD (Dado/Quando/Então viram E2E), DDD pragmático (contexto Identidade); **nada sobe para o GitHub sem testes passando** (pre-push roda `pnpm run verify`).
- **Supabase CLI:** o CLAUDE.md o prevê só para a pilha local de dev. Este relatório propõe o container do GoTrue no lugar (registrado em Open Questions 2).
- **GSD:** edições de arquivo só por fluxo GSD (`/gsd-execute-phase`).

## Sources

### Primary (HIGH confidence)
- Execução local nesta sessão (2026-12-04), `supabase/gotrue:v2.199.0` + `supabase/postgres:17.12.0.000` + Discord falso: fluxo PKCE completo, JWT (`alg ES256`, `iss`, `aud`, `user_metadata`, `session_id`), `GET /user` e `identities[].id`, `PUT /user` adulterando `user_metadata`, logout `scope=local` (204 e 403 depois), `EMAIL_OPTIONAL` (falha sem, passa com), allowlist exata com e sem query em `redirect_to`, JWKS.
- Execução local: `@supabase/ssr@0.12.7` + `@supabase/supabase-js@2.119.0` (cookies, chunks, `httpOnly`, `getClaims`, `signOut`, `setSession`); `jose@6.2.17` (9 casos).
- Execução local: Next 16.4.6 (`next build` + `next start` num app mínimo): `params.handle = %40zeca`, cache `MISS/HIT`, Route Handler `no-store`.
- Código-fonte `supabase/auth` (`internal/api/provider/discord.go`, `provider.go` `chooseHost`, `external.go` linha 184, `conf/configuration.go` `OAuthProviderConfiguration`) baixado e lido.
- Tarballs lidos: `@supabase/ssr@0.12.7` (`cookies.js`, `createServerClient.js`, `utils/constants.js`, `types.d.ts`), `@supabase/auth-js@2.119.0` (`getClaims`), `@discordjs/rest@2.6.3` (`api`, `DiscordAPIError`), `discord-api-types@0.38.59` (`Routes`, `APIRole.colors`, `UnknownMember = 10007`).
- Repositório (arquivos lidos): `apps/api/{package.json,prisma/schema.prisma,prisma/migrations/*,src/app.module.ts,src/app.setup.ts,src/config/env.ts,src/instrument.ts,vitest.config.ts,scripts/prepare-test-db.mjs,scripts/verify-db-security.mjs,test/*}`, `apps/web/{lib/security-headers.ts,lib/api.ts,playwright.config.ts,components/*,e2e/*}`, `.github/workflows/ci.yml`, `docs/runbooks/{render,rotacao-segredos,supabase-producao}.md`.
- `GET <SUPABASE_URL>/auth/v1/settings` e `/auth/v1/.well-known/jwks.json` do projeto de produção (lidos em 2026-12-04; só booleanos e `alg`/`kid`, nenhum segredo).
- `node_modules/next/dist/docs/01-app/` (`proxy.md`, `after.md`, `keeping-pages-static.md`).
- `npm view` (versões, peers, `scripts.postinstall`) e `gsd-tools query package-legitimacy check`.

### Secondary (MEDIUM confidence)
- https://supabase.com/docs/guides/auth/server-side/nextjs (proxy, `getClaims`, avisos sobre `getSession`)
- https://supabase.com/docs/guides/auth/social-login/auth-discord (callback, `signInWithOAuth`)
- https://supabase.com/docs/guides/local-development/cli/config (`site_url`, `additional_redirect_urls`, `jwt_expiry`, `enable_refresh_token_rotation`, sessions Pro)
- https://docs.discord.com/developers/resources/guild (Get Guild Member/Roles sem intent citada), `/resources/user` (Get User), `/reference` (CDN, avatar padrão, User-Agent)
- https://vercel.com/docs/functions/configuring-functions/duration (Hobby 300 s com Fluid compute)

### Tertiary (LOW confidence)
- Busca web sobre "Allow users without an email" (guardlayer.io e discussões do GitHub): rótulo do painel (A5).
- Limite de requisições inválidas do Discord (treinamento, A10).

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — versões do registro, pacotes lidos e comportamento executado.
- Architecture: MEDIUM-HIGH — OAuth, cookies, JWT e Next executados; guard/serviços Nest e SQL novos são desenho a validar no TDD.
- Pitfalls: HIGH para os provados (1, 3, 4, 7, 12 e a allowlist); MEDIUM para os de operação (6, 9, 10).
- Discord real: LOW-MEDIUM até o spike com o bot (A1 a A3).

**Research date:** 2026-12-04
**Valid until:** 2027-01-03 (30 dias; Supabase, Discord e Next mudam rápido; reconferir `/auth/v1/settings` e as versões antes de instalar)

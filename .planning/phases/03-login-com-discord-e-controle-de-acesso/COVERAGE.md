# API Coverage — Discord e Supabase Auth (Fase 3)

> Full coverage by default. Opt-outs are explicit, reasoned decisions.
> Escopo: a superfície de cada API que serve à necessidade desta fase (identificar a pessoa, conferir o cargo do clã, ler cargos e manter a sessão). Nas linhas INTEGRATE, a coluna de motivo diz onde a capacidade entra.

## Discord (API REST v10, bot só de leitura e OAuth via Supabase)

| capability | decision | reason |
|---|---|---|
| oauth-identify | INTEGRATE | login pelo Supabase com o escopo padrão `identify` (03-04, 03-09) |
| get-guild-member | INTEGRATE | `GET /guilds/{id}/members/{user}` com o token do bot (03-06) |
| get-guild-roles | INTEGRATE | `GET /guilds/{id}/roles`: nome, `colors`, posição e `managed` (03-08) |
| get-user | INTEGRATE | `GET /users/{id}`: nome e avatar de quem não está no servidor (03-06) |
| cdn-avatars | INTEGRATE | `cdn.discordapp.com` para o avatar do servidor, global ou padrão (03-10, 03-13) |
| rate-limit-handling | INTEGRATE | 429 e `Retry-After` pelos buckets do `@discordjs/rest` (03-06, 03-08) |
| list-guild-members | OPT-OUT | exige o intent privilegiado GUILD_MEMBERS; a rodada confere só quem já entrou, um por um |
| oauth-guilds-members-read | OPT-OUT | o token do usuário não é guardado nem renovado pelo Supabase; fica como plano B no runbook |
| oauth-email | OPT-OUT | D-27: o blog não guarda e-mail; contas sem e-mail entram igual |
| gateway-websocket | OPT-OUT | o bot nunca conecta; REST basta no login, na rotina e no botão Ressincronizar |
| webhooks | OPT-OUT | explicitly out of scope: o aviso de post aprovado chega com a publicação (Fases 4 e 7) |
| guild-member-writes | OPT-OUT | bot só de leitura por segurança; o blog nunca muda cargo, apelido ou membros do servidor |
| guild-role-writes | OPT-OUT | bot só de leitura; cargos são geridos no próprio Discord |
| messages-and-channels | OPT-OUT | not needed: a fase não lê nem escreve mensagens |
| interactions-and-commands | OPT-OUT | not needed: nenhuma interação pelo Discord nesta fase |

## Supabase Auth (GoTrue)

| capability | decision | reason |
|---|---|---|
| oauth-authorize-pkce | INTEGRATE | `/auth/v1/authorize` com PKCE pelo `@supabase/ssr` (03-09) |
| code-exchange-and-refresh | INTEGRATE | `exchangeCodeForSession` no callback e renovação no `proxy.ts` (03-09, 03-12) |
| claims-and-jwks | INTEGRATE | `getClaims()` no Next e JWKS ES256 no guard da API (03-01, 03-09) |
| get-user-identities | INTEGRATE | `/auth/v1/user` para a identidade Discord da conferência (03-06) |
| sign-out-local | INTEGRATE | `signOut({ scope: 'local' })` no Sair (03-10) |
| settings-read | INTEGRATE | `/auth/v1/settings` conferido pelo `verify-supabase-auth.mjs` (03-04) |
| sign-out-global | OPT-OUT | D-26: sair é só deste aparelho; sair de todos fica para depois |
| email-password-otp | OPT-OUT | D-27 e D-01: o único login é o Discord; o provedor Email fica desligado |
| anonymous-sign-in | OPT-OUT | not needed: a leitura pública não precisa de conta |
| admin-api | OPT-OUT | o perfil é criado pela API do blog com o `sub` verificado; nenhuma chave secreta do Auth é usada |
| mfa | OPT-OUT | not needed yet: o Discord já cuida do segundo fator da conta |
| signing-key-rotation-api | OPT-OUT | rotação manual pelo painel, descrita no runbook de rotação de segredos |
| auth-hooks | OPT-OUT | o perfil nasce na API just-in-time, não por hook ou trigger em `auth.users` |
| storage | OPT-OUT | explicitly out of scope: chega com as imagens (Fase 5) |
| realtime-and-edge-functions | OPT-OUT | not needed: a API Nest concentra a lógica |

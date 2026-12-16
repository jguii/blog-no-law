# Funcionalidade: Validação do JWT do Supabase na API

Escrita antes dos testes (BDD). Cada cenário traz a tag do teste que o implementa:
`@http` roda em `apps/api/test/auth.http-spec.ts` (AppModule real montado com um JWKS local, sem Supabase);
as checagens de produção da configuração rodam em `apps/api/src/config/env.spec.ts`.

O guard global exige `Authorization: Bearer <jwt>` em toda rota sem `@Public()`. Toda recusa devolve o mesmo corpo,
`{"message":"Unauthorized","statusCode":401}`, sem código do `jose` e sem dizer o motivo.

Como a API do blog
Quero recusar qualquer chamada sem um JWT legítimo do Supabase
Para que só a sessão verdadeira chegue às regras do blog

## Cenário: Token válido chega à rota protegida

Tags: `@http`

- **Dado** um JWT ES256 assinado pela chave do Supabase, com `iss`, `aud` `authenticated` e `exp` válidos
- **Quando** o cliente chama uma rota protegida com `Authorization: Bearer <jwt>`
- **Então** a API responde 200
- **E** a rota recebe o `sub` do token

## Cenário: Token ausente ou malformado é recusado

Tags: `@http`

- **Dado** uma chamada sem cabeçalho `Authorization`, com texto que não é JWT, com esquema `Basic` ou com `Bearer` vazio
- **Quando** o cliente chama uma rota protegida
- **Então** a API responde 401 com o corpo `{"message":"Unauthorized","statusCode":401}`

## Cenário: Token forjado é recusado

Tags: `@http`

- **Dado** um JWT assinado por outra chave, com o `kid` da chave verdadeira copiado, ou com um `kid` desconhecido
- **Quando** o cliente chama uma rota protegida
- **Então** a API responde 401 com o mesmo corpo de qualquer outra recusa

## Cenário: Algoritmo errado é recusado

Tags: `@http`

- **Dado** um JWT com `alg` `none` (sem assinatura) ou assinado com HS256 a partir de um segredo
- **Quando** o cliente chama uma rota protegida
- **Então** a API responde 401 com o mesmo corpo de qualquer outra recusa

## Cenário: Token fora da validade é recusado

Tags: `@http`

- **Dado** um JWT com `exp` no passado ou com `nbf` no futuro
- **Quando** o cliente chama uma rota protegida
- **Então** a API responde 401 com o mesmo corpo de qualquer outra recusa

## Cenário: Issuer ou audience errados são recusados

Tags: `@http`

- **Dado** um JWT assinado pela chave certa, mas com `iss` de outro projeto ou `aud` `anon`
- **Quando** o cliente chama uma rota protegida
- **Então** a API responde 401 com o mesmo corpo de qualquer outra recusa

## Cenário: Papel do token não conta

Tags: `@http`

- **Dado** um JWT válido com `role` `service_role` e `app_metadata.role` `admin`
- **Quando** o cliente chama uma rota protegida
- **Então** o guard deixa passar
- **E** o contexto de autenticação da rota tem só `sub`, `sessionId` e `token`, sem papel nenhum

## Cenário: Sem configuração, nada passa

Tags: `@http`

- **Dado** uma API subida sem `SUPABASE_URL` e sem resolver de chaves
- **Quando** o cliente chama uma rota protegida com um token bem formado
- **Então** a API responde 401 com o mesmo corpo de qualquer outra recusa
- **E** as rotas públicas (`/status`, `/health/live`) continuam respondendo 200

## Cenário: Produção sem configuração de auth não sobe

Tags: `@unit`

- **Dado** `NODE_ENV=production` com `DATABASE_URL` válida
- **Quando** falta `SUPABASE_URL` (ou ela usa `http:`), `SUPABASE_PUBLISHABLE_KEY`, `DISCORD_BOT_TOKEN`, `DISCORD_GUILD_ID` ou `DISCORD_MEMBER_ROLE_IDS` vem vazio
- **Então** o boot falha citando o nome da chave
- **E** a mensagem de erro nunca traz o valor de nenhuma variável
- **E** `BOOTSTRAP_ADMIN_DISCORD_IDS` continua opcional

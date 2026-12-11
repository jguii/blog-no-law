# Runbook: Discord (login e bot do clã)

Só nomes e IDs. O token do bot e o Client Secret do OAuth nunca entram aqui, no chat, em log nem em arquivo do repositório.

## Peças

- **Aplicação "Blog No Law"** (Discord Developer Portal): faz o OAuth do login. O Client ID e o Client Secret vão direto para o painel do Supabase (Authentication -> Providers -> Discord). Redirect cadastrado em OAuth2 -> Redirects: `https://<ref-do-projeto>.supabase.co/auth/v1/callback`.
- **Bot só leitura** na mesma aplicação: `Public Bot` desligado, as três Privileged Gateway Intents desligadas (Presence, Server Members, Message Content) e, no servidor, só a permissão **View Channels** (OAuth2 -> URL Generator, scope `bot`). A API lê pelo REST com o token de bot, sem conectar ao gateway: `GET /guilds/{id}/roles`, `GET /guilds/{id}/members/{id}` (200 com cargos, ou 404 `code` 10007 para quem não está no servidor) e `GET /users/{id}`.

## Onde cada coisa vive

| Item                          | Onde                                                                             |
| ----------------------------- | -------------------------------------------------------------------------------- |
| `DISCORD_BOT_TOKEN` (segredo) | `~/.config/blog-no-law/discord-bot.token` (modo 600) e variável da Render        |
| `DISCORD_GUILD_ID`            | `~/.config/blog-no-law/production.env` e Render (não é segredo)                  |
| `DISCORD_MEMBER_ROLE_IDS`     | idem; IDs de cargo separados por vírgula                                         |
| `BOOTSTRAP_ADMIN_DISCORD_IDS` | idem                                                                             |
| `DISCORD_INVITE_URL`          | env file local e Vercel (Production); convite que não expira                     |
| `DISCORD_CHECK_NON_MEMBER_ID` | só no env file local: conta conhecida que não está no servidor, usada pelo spike |

IDs se copiam no Discord com Configurações -> Avançado -> Modo desenvolvedor ligado, clique direito no servidor, cargo ou usuário.

## Acrescentar um cargo de membro

Mude `DISCORD_MEMBER_ROLE_IDS` na Render (e no env file local) e reimplante a imagem certa (ver "Atenção" em `deploy.md`). Rode `node scripts/discord-bot-check.mjs`: ele falha com `cargos-de-membro` se algum ID não existir no servidor.

## Bootstrap do primeiro admin (D-09)

`BOOTSTRAP_ADMIN_DISCORD_IDS` só promove **enquanto não houver nenhum admin**. Com vários IDs, só quem entrar primeiro vira admin; os demais são promovidos pelo painel de admin. Depois que existe um admin a variável não faz mais nada.

## Conferir o bot contra o Discord real

```bash
node scripts/discord-bot-check.mjs
```

Termina em `DISCORD_BOT_OK` (linhas `PASS cargos`, `PASS membro`, `PASS nao-membro`, `PASS usuario`). `FAIL membro acesso-negado` significa que o bot precisa de mais acesso (ou usar o plano B do escopo `guilds.members.read` no login). Nunca imprime o token.

## Rotacionar o token do bot

1. Developer Portal -> Blog No Law -> Bot -> Reset Token.
2. Gravar sem ecoar: `umask 077; read -rs T; printf '%s' "$T" > ~/.config/blog-no-law/discord-bot.token; unset T`.
3. Colar o mesmo valor em `DISCORD_BOT_TOKEN` na Render e reimplantar.
4. `node scripts/discord-bot-check.mjs` deve terminar em `DISCORD_BOT_OK`.

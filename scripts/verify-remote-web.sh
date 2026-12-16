#!/usr/bin/env bash
# Verificação HTTPS da identidade visual publicada do web (VIS-01..04, critério 5 da Fase 2): a capa com o
# tema escuro e o slogan, a imagem de preview, os ícones, os cabeçalhos de segurança, o noindex de /kit e
# /status e as páginas institucionais. Serve à produção na Vercel e a um `next start` local.
#
# Uso:
#   bash scripts/verify-remote-web.sh {base_url}
#
# Variáveis:
#   VERIFY_TIMEOUT_S  tempo máximo esperando a capa trazer o slogan e o tema escuro (default 300; a Vercel
#                     leva alguns minutos para promover o deploy)
#   VERIFY_POLL_S     intervalo entre consultas (default 10)
#
#   VERIFY_AUTH_ORIGIN  origem esperada do `authorize` do Supabase em /entrar/iniciar (por exemplo
#                     http://127.0.0.1:54321 num `next start` local). Sem ela, vale qualquer https://*.supabase.co
#
# Saídas: REMOTE_WEB_OK {base_url}, ou REMOTE_WEB_FAIL {shell|csp|csp_avatar|xframe|nosniff|referrer|og_image|
# icon|noindex:/rota|page:/rota|admin_404|api_sessao|entrar_iniciar} com saída 1. Uso errado sai com 2.
# Itens da Fase 3 (login e controle de acesso):
#   csp_avatar       o `img-src` da CSP inclui https://cdn.discordapp.com, para o avatar do Discord (D-21)
#   noindex:/entrar  /entrar tem X-Robots-Tag noindex, como /kit e /status (D-13)
#   admin_404        /admin/papeis responde 404 para visitante (D-13)
#   api_sessao       GET /api/sessao deslogado devolve `"estado":"deslogado"` com Cache-Control no-store (D-25, D-30)
#   entrar_iniciar   /entrar/iniciar redireciona para {origem}/auth/v1/authorize com provider=discord (AUTH-01, D-01)
# Só lê respostas públicas; imprime apenas rota e item, nunca corpo de resposta, `Location` nem cookie (o do
# PKCE inclusive); não recebe nem imprime segredo. Sem tracing do shell.
set -euo pipefail

if [ "$#" -ne 1 ]; then
  echo "uso: $0 {base_url}" >&2
  exit 2
fi

BASE=${1%/}
SLOGAN='Uma nova face, uma nova história.'
TIMEOUT_S=${VERIFY_TIMEOUT_S:-300}
POLL_S=${VERIFY_POLL_S:-10}
CURL_MAX_TIME=20
AUTH_ORIGIN=${VERIFY_AUTH_ORIGIN:-}
AUTH_ORIGIN=${AUTH_ORIGIN%/}

WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT
HEADERS="$WORK/headers"
BODY="$WORK/body"

fail() {
  echo "REMOTE_WEB_FAIL $1"
  exit 1
}

# Busca {caminho} em {BASE}, guardando cabeçalhos e corpo em arquivos (nunca no terminal). Imprime o código
# HTTP; falha de rede conta como "000", sem derrubar o script.
fetch() {
  curl -sS --max-time "$CURL_MAX_TIME" -D "$HEADERS" -o "$BODY" -w '%{http_code}' "${BASE}$1" 2> /dev/null || true
}

# Valor do tipo de conteúdo da última resposta, sem parâmetros (charset) e em minúsculas.
content_type() {
  grep -i '^content-type:' "$HEADERS" | tail -n 1 | tr -d '\r' | sed -E 's/^[^:]*:[[:space:]]*//; s/;.*$//' | tr '[:upper:]' '[:lower:]' || true
}

# Lê o `content` da meta `og:image` do HTML da capa com node (independe da ordem dos atributos). Vazio se não houver.
og_image_url() {
  node -e "
const fs = require('node:fs');
const html = fs.readFileSync(process.argv[1], 'utf8');
for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
  if (!/property=\"og:image\"/i.test(tag)) continue;
  const content = tag.match(/content=\"([^\"]*)\"/i);
  if (content) process.stdout.write(content[1].replace(/&amp;/g, '&'));
  break;
}
" "$BODY"
}

# 1. A capa com o tema escuro e o slogan, por polling: 5xx, conexão recusada e deploy ainda antigo contam
# como "ainda não". Os cabeçalhos desta mesma resposta são os conferidos em seguida.
deadline=$(($(date +%s) + TIMEOUT_S))
matched=0
while :; do
  code=$(fetch /)
  if [ "$code" = "200" ] && grep -qF 'data-theme="dark"' "$BODY" && grep -qF "$SLOGAN" "$BODY"; then
    matched=1
    break
  fi
  [ "$(date +%s)" -lt "$deadline" ] || break
  sleep "$POLL_S"
done
[ "$matched" = "1" ] || fail shell

# 2. Cabeçalhos de segurança da capa (T-02-04), como a produção os serve: CSP sem enquadramento por
# terceiros, sem plugins (`object-src 'none'`) e sem `unsafe-eval`; X-Frame-Options; nosniff; Referrer-Policy.
grep -iE "^content-security-policy:.*frame-ancestors[[:space:]]+'none'" "$HEADERS" > /dev/null || fail csp
grep -iE "^content-security-policy:.*object-src[[:space:]]+'none'" "$HEADERS" > /dev/null || fail csp
if grep -iE "^content-security-policy:.*unsafe-eval" "$HEADERS" > /dev/null; then fail csp; fi
grep -iE '^x-frame-options:[[:space:]]*deny' "$HEADERS" > /dev/null || fail xframe
grep -iE '^x-content-type-options:[[:space:]]*nosniff' "$HEADERS" > /dev/null || fail nosniff
grep -iE '^referrer-policy:' "$HEADERS" > /dev/null || fail referrer
# O avatar do Discord (D-21): o host precisa estar na diretiva `img-src`, não em qualquer outra.
grep -iE "^content-security-policy:.*img-src[^;]*https://cdn\.discordapp\.com" "$HEADERS" > /dev/null || fail csp_avatar

# 3. A imagem de preview: `og:image` absoluto (o Discord e o WhatsApp exigem URL absoluta), cujo caminho,
# buscado no próprio host verificado, responde image/jpeg.
og=$(og_image_url)
case "$og" in
  https://*) ;;
  *) fail og_image ;;
esac
og_path=/${og#https://*/}
[ "$(fetch "$og_path")" = "200" ] || fail og_image
[ "$(content_type)" = "image/jpeg" ] || fail og_image

# 4. Ícones: o SVG dos dragões, o favicon.ico de reserva e o ícone da tela inicial.
[ "$(fetch /icon.svg)" = "200" ] || fail icon
[ "$(content_type)" = "image/svg+xml" ] || fail icon
[ "$(fetch /favicon.ico)" = "200" ] || fail icon
case "$(content_type)" in
  image/x-icon | image/vnd.microsoft.icon) ;;
  *) fail icon ;;
esac
[ "$(fetch /apple-icon.png)" = "200" ] || fail icon
[ "$(content_type)" = "image/png" ] || fail icon

# 5. /kit, /status e /entrar ficam públicos, mas fora dos buscadores (D-22, D-13).
for route in /kit /status /entrar; do
  [ "$(fetch "$route")" = "200" ] || fail "page:${route}"
  grep -iE '^x-robots-tag:.*noindex' "$HEADERS" > /dev/null || fail "noindex:${route}"
done

# 6. Páginas institucionais: 200 e um título (h1) no HTML.
for route in /sobre /regras /privacidade; do
  [ "$(fetch "$route")" = "200" ] || fail "page:${route}"
  grep -qi '<h1' "$BODY" || fail "page:${route}"
done

# 7. O painel de papéis não existe para quem não entrou (D-13): 404, não redirecionamento nem 403.
[ "$(fetch /admin/papeis)" = "404" ] || fail admin_404

# 8. O estado da sessão deslogada (D-25, D-30): JSON com `deslogado` e sem cache, o corpo só é pesquisado.
[ "$(fetch /api/sessao)" = "200" ] || fail api_sessao
grep -qE '"estado"[[:space:]]*:[[:space:]]*"deslogado"' "$BODY" || fail api_sessao
grep -iE '^cache-control:.*no-store' "$HEADERS" > /dev/null || fail api_sessao

# 9. O início do login (AUTH-01, D-01): redirecionamento (sem seguir) para o `authorize` do Supabase com
# provider=discord. O cookie do PKCE vem nos cabeçalhos guardados e nunca é impresso.
case "$(fetch /entrar/iniciar)" in
  301 | 302 | 303 | 307 | 308) ;;
  *) fail entrar_iniciar ;;
esac
location=$(grep -i '^location:' "$HEADERS" | tail -n 1 | tr -d '\r' | sed -E 's/^[^:]*:[[:space:]]*//' || true)
if [ -n "$AUTH_ORIGIN" ]; then
  case "$location" in
    "${AUTH_ORIGIN}/auth/v1/authorize?"*) ;;
    *) fail entrar_iniciar ;;
  esac
else
  printf '%s' "$location" | grep -qE '^https://[A-Za-z0-9-]+\.supabase\.co/auth/v1/authorize\?' || fail entrar_iniciar
fi
printf '%s' "$location" | grep -qE '[?&]provider=discord(&|$)' || fail entrar_iniciar

echo "REMOTE_WEB_OK ${BASE}"

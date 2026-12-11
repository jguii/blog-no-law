#!/usr/bin/env bash
# Sobe e derruba o Auth do E2E (D-29, 03-03): GoTrue real em container + Discord falso.
#
# Uso: gotrue.sh up|down ci|local
#   ci    Linux nativo (job `e2e`): o Discord falso roda no host em segundo plano (pid em
#         ${RUNNER_TEMP:-/tmp}/discord-falso.pid) e o GoTrue usa `--network host` com o banco do serviço
#         `db` em 127.0.0.1:54329.
#   local Docker Desktop/WSL: o Discord falso roda num container (`e2e-discord-falso`) e o GoTrue
#         (`e2e-gotrue`) compartilha o namespace de rede dele; assim `127.0.0.1:9876` vale igual para o
#         navegador (host) e para o GoTrue. O banco é o `db-test` do compose.test.yaml.
#
# As chaves do GoTrue (JWK EC P-256 e o segredo HS256) são geradas a cada `up`, ficam só em variáveis de
# ambiente e entram no `docker run` por `-e NOME` sem valor: nada na linha de comando nem em arquivo (T-03-09).
# A senha `postgres` do papel do GoTrue é credencial só de teste do banco descartável.
set -euo pipefail

ACAO=${1:-}
MODO=${2:-}
case "$ACAO" in up | down) ;; *) echo "uso: gotrue.sh up|down ci|local" >&2; exit 2 ;; esac
case "$MODO" in ci | local) ;; *) echo "uso: gotrue.sh up|down ci|local" >&2; exit 2 ;; esac

RAIZ=$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd)
IMAGEM_GOTRUE='supabase/gotrue:v2.199.0@sha256:85c8323c05854ba911a8b2968c513e7e1b4cf7ebf75a30124ae923e7127cf01f'
IMAGEM_DB='supabase/postgres:17.12.0.000'
IMAGEM_NODE='node:26-bookworm-slim'
GOTRUE=e2e-gotrue
FALSO=e2e-discord-falso
PID_FILE="${RUNNER_TEMP:-/tmp}/discord-falso.pid"

derrubar() {
  docker rm -f "$GOTRUE" >/dev/null 2>&1 || true
  docker rm -f "$FALSO" >/dev/null 2>&1 || true
  if [ -f "$PID_FILE" ]; then
    kill "$(cat "$PID_FILE")" >/dev/null 2>&1 || true
    rm -f "$PID_FILE"
  fi
}

if [ "$ACAO" = down ]; then
  derrubar
  exit 0
fi

derrubar

# Container do banco (superusuário supabase_admin) e a senha só de teste do papel do GoTrue.
if [ "$MODO" = ci ]; then
  DB_CONTAINER=$(docker ps --filter "ancestor=$IMAGEM_DB" -q | head -n 1)
else
  DB_CONTAINER=$(docker compose -f "$RAIZ/compose.test.yaml" ps -q db-test)
fi
if [ -z "$DB_CONTAINER" ]; then
  echo "banco de teste não encontrado: suba o serviço db (compose.test.yaml) antes" >&2
  exit 1
fi
docker exec "$DB_CONTAINER" psql -U supabase_admin -d postgres -v ON_ERROR_STOP=1 \
  -c "ALTER ROLE supabase_auth_admin WITH PASSWORD 'postgres'" >/dev/null

# Chaves geradas a cada subida; só em variáveis de ambiente exportadas.
GOTRUE_JWT_KEYS=$(node -e "
const { generateKeyPairSync, randomBytes } = require('node:crypto');
const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const jwk = privateKey.export({ format: 'jwk' });
process.stdout.write(JSON.stringify([{ ...jwk, kid: randomBytes(8).toString('hex'), alg: 'ES256', use: 'sig', key_ops: ['sign', 'verify'] }]));
")
GOTRUE_JWT_SECRET=$(node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('hex'))")
export GOTRUE_JWT_KEYS GOTRUE_JWT_SECRET

if [ "$MODO" = ci ]; then
  DB_HOST='127.0.0.1:54329'
  node "$RAIZ/apps/web/e2e/support/fake-discord.mjs" >"${RUNNER_TEMP:-/tmp}/discord-falso.log" 2>&1 &
  echo $! >"$PID_FILE"
  REDE=(--network host)
else
  NETWORK=$(docker inspect "$DB_CONTAINER" --format '{{range $k, $_ := .NetworkSettings.Networks}}{{$k}}{{"\n"}}{{end}}' | head -n 1)
  DB_HOST='db-test:5432'
  docker run -d --name "$FALSO" --network "$NETWORK" \
    -p 127.0.0.1:9876:9876 -p 127.0.0.1:9999:9999 \
    -v "$RAIZ:/repo:ro" -e HOST=0.0.0.0 -e PORT=9876 \
    "$IMAGEM_NODE" node /repo/apps/web/e2e/support/fake-discord.mjs >/dev/null
  REDE=(--network "container:$FALSO")
fi

# Espera o Discord falso antes do GoTrue (o GoTrue só o chama no login, mas o smoke precisa dele).
for _ in $(seq 1 30); do
  if curl -fsS http://127.0.0.1:9876/__control/saude >/dev/null 2>&1; then break; fi
  sleep 1
done
curl -fsS http://127.0.0.1:9876/__control/saude >/dev/null

docker run -d --name "$GOTRUE" "${REDE[@]}" \
  -e GOTRUE_API_HOST=0.0.0.0 -e GOTRUE_API_PORT=9999 -e DB_NAMESPACE=auth -e GOTRUE_DB_DRIVER=postgres \
  -e "GOTRUE_DB_DATABASE_URL=postgres://supabase_auth_admin:postgres@${DB_HOST}/postgres?sslmode=disable" \
  -e API_EXTERNAL_URL=http://127.0.0.1:54321/auth/v1 \
  -e GOTRUE_JWT_ISSUER=http://127.0.0.1:54321/auth/v1 \
  -e GOTRUE_SITE_URL=http://127.0.0.1:3200 \
  -e GOTRUE_URI_ALLOW_LIST=http://127.0.0.1:3200/auth/callback,http://127.0.0.1:3202/auth/callback \
  -e GOTRUE_JWT_SECRET -e GOTRUE_JWT_KEYS \
  -e GOTRUE_JWT_AUD=authenticated -e GOTRUE_JWT_EXP=3600 -e GOTRUE_JWT_VALID_METHODS=ES256,HS256 \
  -e GOTRUE_DISABLE_SIGNUP=false -e GOTRUE_MAILER_AUTOCONFIRM=true \
  -e GOTRUE_EXTERNAL_EMAIL_ENABLED=false -e GOTRUE_EXTERNAL_ANONYMOUS_USERS_ENABLED=false \
  -e GOTRUE_EXTERNAL_DISCORD_ENABLED=true -e GOTRUE_EXTERNAL_DISCORD_CLIENT_ID=fakeid \
  -e GOTRUE_EXTERNAL_DISCORD_SECRET=fakesecret \
  -e GOTRUE_EXTERNAL_DISCORD_REDIRECT_URI=http://127.0.0.1:54321/auth/v1/callback \
  -e GOTRUE_EXTERNAL_DISCORD_URL=http://127.0.0.1:9876 \
  -e GOTRUE_EXTERNAL_DISCORD_EMAIL_OPTIONAL=true \
  "$IMAGEM_GOTRUE" >/dev/null

for _ in $(seq 1 60); do
  if curl -fsS http://127.0.0.1:9999/health >/dev/null 2>&1; then
    echo GOTRUE_UP
    exit 0
  fi
  sleep 1
done
echo "GoTrue não respondeu em 60 s" >&2
docker logs --tail 50 "$GOTRUE" >&2 || true
exit 1

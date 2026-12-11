#!/usr/bin/env bash
# Roda a suíte E2E (ou só os arquivos passados) localmente, com o harness de auth do 03-03 (D-29).
#
# Uso: bash scripts/e2e-local.sh [argumentos do `playwright test`, ex.: e2e/harness.spec.ts]
#
# A autoridade do E2E continua sendo a CI (D-09 da Fase 1); o pre-push não roda Playwright. Este runner
# serve à execução dos planos: o Chromium baixado pelo Playwright não roda direto no WSL desta máquina
# (faltam bibliotecas do sistema), então o navegador roda no container oficial do Playwright, por
# `run-server`, com a rede do host exposta (`<loopback>`): URLs, cookies e o allowlist do GoTrue ficam
# iguais aos da CI. Os testes, a API, o web e o proxy rodam no host, como na CI.
# Imprime E2E_LOCAL_OK só com tudo verde.
set -euo pipefail

RAIZ=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
cd "$RAIZ"

PLAYWRIGHT_VERSAO=1.65.1
NAVEGADOR=e2e-playwright
# Porta do host para o run-server (padrão 3300: a 3000 costuma estar ocupada por outros projetos).
PORTA_NAVEGADOR=${E2E_NAVEGADOR_PORTA:-3300}

limpar() {
  docker rm -f "$NAVEGADOR" >/dev/null 2>&1 || true
  bash apps/web/e2e/support/gotrue.sh down local >/dev/null 2>&1 || true
}
trap limpar EXIT

docker compose -f compose.test.yaml up -d --wait
TEST_DB_NAME=blog_e2e node apps/api/scripts/prepare-test-db.mjs
pnpm turbo run build --filter=@blog/web --filter=@blog/api

bash apps/web/e2e/support/gotrue.sh up local
node apps/web/e2e/support/auth-smoke.mjs | tee /dev/stderr | grep -q AUTH_HARNESS_OK

docker rm -f "$NAVEGADOR" >/dev/null 2>&1 || true
docker run -d --rm --init --ipc=host --name "$NAVEGADOR" \
  -p "127.0.0.1:${PORTA_NAVEGADOR}:3000" --user pwuser --workdir /home/pwuser \
  "mcr.microsoft.com/playwright:v${PLAYWRIGHT_VERSAO}-noble" \
  /bin/sh -c "npx -y playwright@${PLAYWRIGHT_VERSAO} run-server --port 3000 --host 0.0.0.0" >/dev/null

# O Docker abre a porta publicada antes do servidor responder: espera a linha "Listening on" do run-server.
for _ in $(seq 1 120); do
  if docker logs "$NAVEGADOR" 2>&1 | grep -q 'Listening on'; then break; fi
  sleep 1
done
docker logs "$NAVEGADOR" 2>&1 | grep -q 'Listening on' || {
  echo "o navegador do container não subiu" >&2
  docker logs --tail 30 "$NAVEGADOR" >&2 || true
  exit 1
}

PW_TEST_CONNECT_WS_ENDPOINT="ws://127.0.0.1:${PORTA_NAVEGADOR}/" \
  PW_TEST_CONNECT_EXPOSE_NETWORK='<loopback>' \
  pnpm --filter @blog/web exec playwright test "$@"

echo E2E_LOCAL_OK

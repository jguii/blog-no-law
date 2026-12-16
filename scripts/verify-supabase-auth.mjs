#!/usr/bin/env node
// Prova a configuração de Auth do Supabase de produção (D-27, AUTH-01) só com a chave publishable:
// Discord ligado, Email e anônimo desligados, cadastro aberto e JWKS com chave ES256.
// Sinal final: SUPABASE_AUTH_OK ou SUPABASE_AUTH_FAIL. Nunca imprime a chave.
import os from 'node:os';
import path from 'node:path';

process.loadEnvFile(
  process.env.ENV_FILE ?? path.join(os.homedir(), '.config/blog-no-law/production.env'),
);

const base = (process.env.SUPABASE_URL ?? '').replace(/\/+$/, '');
const key = process.env.SUPABASE_PUBLISHABLE_KEY ?? '';

let failed = false;
const pass = (msg) => console.log(`PASS ${msg}`);
const fail = (msg) => {
  failed = true;
  console.log(`FAIL ${msg}`);
};

async function getJson(pathname) {
  try {
    const res = await fetch(`${base}${pathname}`, {
      headers: { apikey: key },
      signal: AbortSignal.timeout(10_000),
    });
    if (res.status !== 200) return { status: res.status, body: null };
    return { status: 200, body: await res.json() };
  } catch {
    return { status: 0, body: null };
  }
}

const settings = await getJson('/auth/v1/settings');
if (settings.status !== 200 || !settings.body) {
  fail(`settings status=${settings.status}`);
} else {
  const external = settings.body.external ?? {};
  if (external.discord === true) pass('discord-ligado');
  else fail('discord-desligado');
  if (external.email === false) pass('email-desligado');
  else fail('email-ligado');
  if (external.anonymous_users === false) pass('anonimo-desligado');
  else fail('anonimo-ligado');
  if (settings.body.disable_signup === false) pass('cadastro-aberto');
  else fail('cadastro-fechado');
}

const jwks = await getJson('/auth/v1/.well-known/jwks.json');
if (
  jwks.status === 200 &&
  Array.isArray(jwks.body?.keys) &&
  jwks.body.keys.some((k) => k.alg === 'ES256')
) {
  pass('jwks ES256');
} else {
  fail(`jwks status=${jwks.status}`);
}

console.log(failed ? 'SUPABASE_AUTH_FAIL' : 'SUPABASE_AUTH_OK');
process.exit(failed ? 1 : 0);

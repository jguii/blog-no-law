// Testes de scripts/verify-supabase-auth.mjs (D-27, AUTH-01) contra um Supabase Auth falso no mesmo processo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const script = 'scripts/verify-supabase-auth.mjs';
const KEY = 'sb_publishable_SENTINEL_KEY_0123456789';

const goodSettings = {
  external: { discord: true, email: false, anonymous_users: false },
  disable_signup: false,
};
const goodJwks = { keys: [{ kty: 'EC', alg: 'ES256', crv: 'P-256', kid: 'k1', x: 'a', y: 'b' }] };

async function withSupabase({ settings = goodSettings, jwks = goodJwks }, fn) {
  const server = http.createServer((req, res) => {
    const p = new URL(req.url, 'http://127.0.0.1').pathname;
    res.setHeader('content-type', 'application/json');
    if (req.headers.apikey !== KEY) {
      res.writeHead(401);
      return res.end('{}');
    }
    if (p === '/auth/v1/settings') return res.end(JSON.stringify(settings));
    if (p === '/auth/v1/.well-known/jwks.json') return res.end(JSON.stringify(jwks));
    res.writeHead(404);
    res.end('{}');
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    return await fn(`http://127.0.0.1:${server.address().port}`);
  } finally {
    server.closeAllConnections();
    server.close();
  }
}

async function run(base) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vsa-'));
  const envFile = path.join(dir, 'production.env');
  fs.writeFileSync(envFile, `SUPABASE_URL='${base}'\nSUPABASE_PUBLISHABLE_KEY='${KEY}'\n`);
  try {
    return await new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [script], {
        cwd: repoRoot,
        env: { PATH: process.env.PATH, ENV_FILE: envFile },
      });
      let stdout = '';
      let stderr = '';
      child.stdout.on('data', (c) => (stdout += c));
      child.stderr.on('data', (c) => (stderr += c));
      child.on('error', reject);
      child.on('close', (code) => resolve({ code, stdout, stderr }));
    });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const last = (out) => out.trim().split('\n').at(-1);

test('configuração correta imprime SUPABASE_AUTH_OK', async () => {
  await withSupabase({}, async (base) => {
    const r = await run(base);
    assert.equal(r.code, 0, r.stdout + r.stderr);
    assert.equal(last(r.stdout), 'SUPABASE_AUTH_OK');
    assert.ok(!(r.stdout + r.stderr).includes(KEY));
  });
});

const cases = [
  [
    'email ligado',
    { ...goodSettings, external: { ...goodSettings.external, email: true } },
    'FAIL email-ligado',
  ],
  [
    'discord desligado',
    { ...goodSettings, external: { ...goodSettings.external, discord: false } },
    'FAIL discord-desligado',
  ],
  [
    'anônimo ligado',
    { ...goodSettings, external: { ...goodSettings.external, anonymous_users: true } },
    'FAIL anonimo-ligado',
  ],
  ['cadastro fechado', { ...goodSettings, disable_signup: true }, 'FAIL cadastro-fechado'],
];
for (const [name, settings, expected] of cases) {
  test(`${name} falha com "${expected}"`, async () => {
    await withSupabase({ settings }, async (base) => {
      const r = await run(base);
      assert.equal(r.code, 1);
      assert.match(r.stdout, new RegExp(expected));
      assert.equal(last(r.stdout), 'SUPABASE_AUTH_FAIL');
    });
  });
}

test('JWKS sem ES256 falha com jwks', async () => {
  await withSupabase({ jwks: { keys: [{ kty: 'oct', alg: 'HS256', kid: 'x' }] } }, async (base) => {
    const r = await run(base);
    assert.equal(r.code, 1);
    assert.match(r.stdout, /FAIL jwks/);
    assert.equal(last(r.stdout), 'SUPABASE_AUTH_FAIL');
  });
});

// Testes de scripts/discord-bot-check.mjs (spike A1 a A3, D-01/D-02) contra um Discord falso no mesmo processo.
// Spawn assíncrono: o servidor falso vive neste processo e precisa do event loop livre.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const script = 'scripts/discord-bot-check.mjs';
const TOKEN = 'SENTINEL-BOT-TOKEN-do-not-print-0123456789';
const GUILD = '111';
const ROLES = ['201', '202'];
const MEMBER = '301';
const NON_MEMBER = '302';

function json(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
}

async function withDiscord(overrides, fn) {
  const seenAuth = [];
  const server = http.createServer((req, res) => {
    seenAuth.push(req.headers.authorization);
    const p = new URL(req.url, 'http://127.0.0.1').pathname;
    if (req.headers.authorization !== `Bot ${TOKEN}` && !overrides.ignoreAuth) {
      return json(res, 401, { message: '401: Unauthorized', code: 0 });
    }
    if (p === `/v10/guilds/${GUILD}/roles`) {
      return overrides.roles
        ? json(res, overrides.roles.status, overrides.roles.body)
        : json(
            res,
            200,
            ROLES.map((id) => ({ id, name: `cargo-${id}`, color: 1, position: 1 })),
          );
    }
    if (p === `/v10/guilds/${GUILD}/members/${MEMBER}`) {
      return overrides.member
        ? json(res, overrides.member.status, overrides.member.body)
        : json(res, 200, { roles: ['201'], user: { id: MEMBER } });
    }
    if (p === `/v10/guilds/${GUILD}/members/${NON_MEMBER}`) {
      return overrides.nonMember
        ? json(res, overrides.nonMember.status, overrides.nonMember.body)
        : json(res, 404, { message: 'Unknown Member', code: 10007 });
    }
    if (p === `/v10/users/${MEMBER}`) {
      return json(res, 200, { id: MEMBER, username: 'fulano' });
    }
    json(res, 404, { message: 'Not Found', code: 0 });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    return await fn(`http://127.0.0.1:${server.address().port}`);
  } finally {
    server.closeAllConnections();
    server.close();
  }
}

async function run(base, { roleIds = ROLES.join(','), token = TOKEN } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dbc-'));
  const envFile = path.join(dir, 'production.env');
  const tokenFile = path.join(dir, 'bot.token');
  fs.writeFileSync(
    envFile,
    [
      `DISCORD_GUILD_ID='${GUILD}'`,
      `DISCORD_MEMBER_ROLE_IDS='${roleIds}'`,
      `BOOTSTRAP_ADMIN_DISCORD_IDS='${MEMBER}'`,
      `DISCORD_CHECK_NON_MEMBER_ID='${NON_MEMBER}'`,
    ].join('\n'),
  );
  fs.writeFileSync(tokenFile, `${token}\n`);
  try {
    return await new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [script], {
        cwd: repoRoot,
        env: {
          PATH: process.env.PATH,
          ENV_FILE: envFile,
          DISCORD_BOT_TOKEN_FILE: tokenFile,
          DISCORD_API_BASE: `${base}`,
        },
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

function lines(out) {
  return out.trim().split('\n');
}

test('Discord feliz imprime os quatro PASS e DISCORD_BOT_OK', async () => {
  await withDiscord({}, async (base) => {
    const r = await run(base);
    assert.equal(r.code, 0, r.stdout + r.stderr);
    const l = lines(r.stdout);
    for (const name of ['cargos', 'membro', 'nao-membro', 'usuario']) {
      assert.ok(
        l.some((x) => x.startsWith(`PASS ${name}`)),
        `faltou PASS ${name}: ${r.stdout}`,
      );
    }
    assert.equal(l.at(-1), 'DISCORD_BOT_OK');
    assert.ok(!(r.stdout + r.stderr).includes(TOKEN));
  });
});

test('cargo de membro ausente da lista falha com cargos-de-membro', async () => {
  await withDiscord({}, async (base) => {
    const r = await run(base, { roleIds: '201,999' });
    assert.equal(r.code, 1);
    assert.match(r.stdout, /FAIL cargos-de-membro/);
    assert.equal(lines(r.stdout).at(-1), 'DISCORD_BOT_FAIL');
    assert.ok(!(r.stdout + r.stderr).includes(TOKEN));
  });
});

test('membro com 403 code 50001 falha com acesso-negado', async () => {
  await withDiscord(
    { member: { status: 403, body: { message: 'Missing Access', code: 50001 } } },
    async (base) => {
      const r = await run(base);
      assert.equal(r.code, 1);
      assert.match(r.stdout, /FAIL membro acesso-negado/);
      assert.equal(lines(r.stdout).at(-1), 'DISCORD_BOT_FAIL');
    },
  );
});

test('nao-membro respondendo 200 falha', async () => {
  await withDiscord({ nonMember: { status: 200, body: { roles: [] } } }, async (base) => {
    const r = await run(base);
    assert.equal(r.code, 1);
    assert.match(r.stdout, /FAIL nao-membro/);
  });
});

test('token recusado (401) falha com token-do-bot sem vazar o token', async () => {
  await withDiscord({}, async (base) => {
    const r = await run(base, { token: 'outro-token-errado' });
    assert.equal(r.code, 1);
    assert.match(r.stdout, /FAIL token-do-bot/);
    assert.ok(!(r.stdout + r.stderr).includes('outro-token-errado'));
    assert.ok(!(r.stdout + r.stderr).includes(TOKEN));
  });
});

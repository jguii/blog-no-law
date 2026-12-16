#!/usr/bin/env node
// Spike A1 a A3 (D-01, D-02): prova, contra o Discord real, que o bot sem intent privilegiada lê cargos,
// membro, não-membro e usuário pelo REST. Nunca imprime o token nem o corpo cru das respostas.
// Sinal final: DISCORD_BOT_OK ou DISCORD_BOT_FAIL.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const home = os.homedir();
const envFile = process.env.ENV_FILE ?? path.join(home, '.config/blog-no-law/production.env');
const tokenFile =
  process.env.DISCORD_BOT_TOKEN_FILE ?? path.join(home, '.config/blog-no-law/discord-bot.token');
process.loadEnvFile(envFile);

const base = `${process.env.DISCORD_API_BASE ?? 'https://discord.com/api'}/v10`;
const token = fs.readFileSync(tokenFile, 'utf8').trim();
const guildId = process.env.DISCORD_GUILD_ID ?? '';
const memberRoleIds = (process.env.DISCORD_MEMBER_ROLE_IDS ?? '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const bootstrapId = (process.env.BOOTSTRAP_ADMIN_DISCORD_IDS ?? '').split(',')[0]?.trim() ?? '';
const nonMemberId = process.env.DISCORD_CHECK_NON_MEMBER_ID ?? '';

let failed = false;
const pass = (msg) => console.log(`PASS ${msg}`);
const fail = (msg) => {
  failed = true;
  console.log(`FAIL ${msg}`);
};

async function call(pathname) {
  try {
    const res = await fetch(`${base}${pathname}`, {
      headers: {
        Authorization: `Bot ${token}`,
        'User-Agent': 'DiscordBot (https://blog-no-law.vercel.app, 1.0)',
      },
      signal: AbortSignal.timeout(10_000),
    });
    let body = null;
    try {
      body = await res.json();
    } catch {
      body = null;
    }
    return { status: res.status, code: body?.code, body };
  } catch (error) {
    return { status: 0, code: undefined, body: null, error: error?.name ?? 'erro-de-rede' };
  }
}

const describe = (r) =>
  `status=${r.status}${r.code !== undefined ? ` code=${r.code}` : ''}${r.error ? ` ${r.error}` : ''}`;

function finish() {
  console.log(failed ? 'DISCORD_BOT_FAIL' : 'DISCORD_BOT_OK');
  process.exit(failed ? 1 : 0);
}

const roles = await call(`/guilds/${guildId}/roles`);
if (roles.status === 401) {
  fail(`token-do-bot ${describe(roles)}`);
  finish();
}
if (roles.status !== 200 || !Array.isArray(roles.body)) {
  fail(`cargos ${describe(roles)}`);
} else {
  const present = new Set(roles.body.map((r) => String(r.id)));
  const missing = memberRoleIds.filter((id) => !present.has(id));
  pass(`cargos total=${roles.body.length}`);
  if (memberRoleIds.length === 0 || missing.length > 0) {
    fail(`cargos-de-membro ausentes=${missing.length} configurados=${memberRoleIds.length}`);
  }
}

const member = await call(`/guilds/${guildId}/members/${bootstrapId}`);
if (member.status === 200 && Array.isArray(member.body?.roles)) {
  pass(`membro cargos=${member.body.roles.length}`);
} else if (member.status === 403) {
  fail(`membro acesso-negado ${describe(member)}`);
} else {
  fail(`membro ${describe(member)}`);
}

const nonMember = await call(`/guilds/${guildId}/members/${nonMemberId}`);
if (nonMember.status === 404 && nonMember.code === 10007) {
  pass('nao-membro 404 code=10007');
} else {
  fail(`nao-membro ${describe(nonMember)}`);
}

const user = await call(`/users/${bootstrapId}`);
if (user.status === 200 && typeof user.body?.username === 'string') {
  pass('usuario 200');
} else {
  fail(`usuario ${describe(user)}`);
}

finish();

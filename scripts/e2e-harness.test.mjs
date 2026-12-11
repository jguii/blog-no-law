// Testes do Discord falso e do proxy de prefixo /auth/v1 usados no E2E de auth (D-29, 03-03).
// Cada servidor sobe em porta 0 e é fechado no `after`; nenhum teste usa Docker ou rede externa.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const suporte = (arquivo) =>
  pathToFileURL(path.join(repoRoot, 'apps/web/e2e/support', arquivo)).href;

const { criarDiscordFalso } = await import(suporte('fake-discord.mjs'));
const { criarProxyAuth } = await import(suporte('auth-proxy.mjs'));

const GUILD = '300000000000000001';
const BOT = 'bot-token-e2e';
const REDIRECT = 'http://127.0.0.1:3200/auth/callback';

let falso;
let base;
let alvoServer;
let alvoUrl;
let proxy;
const recebidos = [];

async function controle(rota, corpo, metodo = 'POST') {
  const resposta = await fetch(`${base}/__control/${rota}`, {
    method: metodo,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(corpo),
  });
  assert.equal(resposta.status, 200, `controle ${rota} deveria dar 200`);
  return resposta.json();
}

const registrar = (usuario) => controle('usuarios', usuario);
const bot = { authorization: `Bot ${BOT}` };

before(async () => {
  falso = await criarDiscordFalso({ port: 0, botToken: BOT });
  base = falso.url;
  alvoServer = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      recebidos.push({
        method: req.method,
        url: req.url,
        headers: req.headers,
        body: Buffer.concat(chunks).toString(),
      });
      if (req.url.startsWith('/authorize')) {
        res.writeHead(302, { location: 'http://127.0.0.1:9876/api/oauth2/authorize?x=1' });
        res.end();
        return;
      }
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end('{"ok":true}');
    });
  });
  await new Promise((resolve) => alvoServer.listen(0, '127.0.0.1', resolve));
  alvoUrl = `http://127.0.0.1:${alvoServer.address().port}`;
  proxy = await criarProxyAuth({ port: 0, alvo: alvoUrl });
});

after(async () => {
  await falso?.fechar();
  await proxy?.fechar();
  await new Promise((resolve) => alvoServer?.close(resolve));
});

test('authorize redireciona para o redirect_uri com code e state do usuário marcado', async () => {
  await controle('reset', {});
  await registrar({ id: '700000000000000001', username: 'ana' });
  await controle('proximo-login', { id: '700000000000000001' });
  const resposta = await fetch(
    `${base}/api/oauth2/authorize?redirect_uri=${encodeURIComponent(REDIRECT)}&state=S1`,
    { redirect: 'manual' },
  );
  assert.equal(resposta.status, 302);
  const destino = new URL(resposta.headers.get('location'));
  assert.equal(`${destino.origin}${destino.pathname}`, REDIRECT);
  assert.equal(destino.searchParams.get('state'), 'S1');
  assert.ok(destino.searchParams.get('code'));
});

test('authorize com cancelar devolve access_denied e sem usuário marcado dá 400', async () => {
  await controle('proximo-login', { cancelar: true });
  const cancelado = await fetch(
    `${base}/api/oauth2/authorize?redirect_uri=${encodeURIComponent(REDIRECT)}&state=S2`,
    { redirect: 'manual' },
  );
  assert.equal(cancelado.status, 302);
  const destino = new URL(cancelado.headers.get('location'));
  assert.equal(destino.searchParams.get('error'), 'access_denied');
  assert.equal(destino.searchParams.get('state'), 'S2');

  await controle('reset', {});
  const vazio = await fetch(
    `${base}/api/oauth2/authorize?redirect_uri=${encodeURIComponent(REDIRECT)}&state=S3`,
    { redirect: 'manual' },
  );
  assert.equal(vazio.status, 400);
});

async function fazerLogin(usuario) {
  await controle('reset', {});
  await registrar(usuario);
  await controle('proximo-login', { id: usuario.id });
  const autorizar = await fetch(
    `${base}/api/oauth2/authorize?redirect_uri=${encodeURIComponent(REDIRECT)}&state=S`,
    { redirect: 'manual' },
  );
  return new URL(autorizar.headers.get('location')).searchParams.get('code');
}

async function trocar(code) {
  return fetch(`${base}/api/oauth2/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: REDIRECT }),
  });
}

test('token troca o código uma única vez e devolve o formato do Discord', async () => {
  const code = await fazerLogin({ id: '700000000000000002', username: 'bia', email: 'b@x.dev' });
  const ok = await trocar(code);
  assert.equal(ok.status, 200);
  const token = await ok.json();
  assert.equal(token.token_type, 'Bearer');
  assert.equal(token.scope, 'identify email');
  assert.ok(token.access_token && token.refresh_token);
  assert.equal(typeof token.expires_in, 'number');

  assert.equal((await trocar(code)).status, 400);
  assert.equal((await trocar('desconhecido')).status, 400);
});

test('users/@me omite o e-mail de quem não tem e devolve verified só com e-mail', async () => {
  const semEmail = await trocar(await fazerLogin({ id: '700000000000000003', username: 'caio' }));
  const tokenSem = (await semEmail.json()).access_token;
  const perfilSem = await (
    await fetch(`${base}/api/users/@me`, { headers: { authorization: `Bearer ${tokenSem}` } })
  ).json();
  assert.equal(perfilSem.id, '700000000000000003');
  assert.equal(perfilSem.username, 'caio');
  assert.ok(!('email' in perfilSem));
  assert.ok(!perfilSem.verified);

  const comEmail = await trocar(
    await fazerLogin({ id: '700000000000000004', username: 'duda', email: 'd@x.dev' }),
  );
  const tokenCom = (await comEmail.json()).access_token;
  const perfilCom = await (
    await fetch(`${base}/api/users/@me`, { headers: { authorization: `Bearer ${tokenCom}` } })
  ).json();
  assert.equal(perfilCom.email, 'd@x.dev');
  assert.equal(perfilCom.verified, true);

  const semToken = await fetch(`${base}/api/users/@me`, {
    headers: { authorization: 'Bearer invalido' },
  });
  assert.equal(semToken.status, 401);
});

test('membro do servidor: 200 com cargos, apelido e avatar', async () => {
  await controle('reset', {});
  await registrar({
    id: '700000000000000005',
    username: 'edu',
    globalName: 'Edu Global',
    membro: { cargos: ['200000000000000001'], nick: 'Edu do Clã', avatar: 'hashserver' },
  });
  const resposta = await fetch(`${base}/api/v10/guilds/${GUILD}/members/700000000000000005`, {
    headers: bot,
  });
  assert.equal(resposta.status, 200);
  const membro = await resposta.json();
  assert.deepEqual(membro.roles, ['200000000000000001']);
  assert.equal(membro.nick, 'Edu do Clã');
  assert.equal(membro.avatar, 'hashserver');
  assert.equal(membro.user.id, '700000000000000005');
  assert.equal(membro.user.global_name, 'Edu Global');
});

test('fora do servidor: 404 com code 10007; sem cabeçalho certo: 401 com code 0', async () => {
  await registrar({ id: '700000000000000006', username: 'fabi' });
  const fora = await fetch(`${base}/api/v10/guilds/${GUILD}/members/700000000000000006`, {
    headers: bot,
  });
  assert.equal(fora.status, 404);
  assert.deepEqual(await fora.json(), { message: 'Unknown Member', code: 10007 });

  const semAuth = await fetch(`${base}/api/v10/guilds/${GUILD}/members/700000000000000006`);
  assert.equal(semAuth.status, 401);
  assert.equal((await semAuth.json()).code, 0);
  const errado = await fetch(`${base}/api/v10/guilds/${GUILD}/members/700000000000000006`, {
    headers: { authorization: 'Bot outro' },
  });
  assert.equal(errado.status, 401);
});

test('modo fora responde 500 só para esse usuário; modo lento atrasa a resposta', async () => {
  await registrar({
    id: '700000000000000007',
    username: 'gabi',
    membro: { cargos: [] },
    modo: 'fora',
  });
  await registrar({
    id: '700000000000000008',
    username: 'hugo',
    membro: { cargos: [] },
    modo: 'lento',
    atrasoMs: 300,
  });
  const fora = await fetch(`${base}/api/v10/guilds/${GUILD}/members/700000000000000007`, {
    headers: bot,
  });
  assert.equal(fora.status, 500);

  const inicio = Date.now();
  const lento = await fetch(`${base}/api/v10/guilds/${GUILD}/members/700000000000000008`, {
    headers: bot,
  });
  assert.equal(lento.status, 200);
  assert.ok(Date.now() - inicio >= 280, 'a resposta lenta deveria demorar pelo atraso');

  const outro = await fetch(`${base}/api/v10/guilds/${GUILD}/members/700000000000000005`, {
    headers: bot,
  });
  assert.notEqual(outro.status, 500);
});

test('roles devolve os cargos do controle mais o @everyone; users/{id} devolve ou 404 10013', async () => {
  const cargos = [
    {
      id: '200000000000000001',
      name: 'Membro',
      colors: { primary_color: 255 },
      position: 3,
      managed: false,
    },
  ];
  const definido = await fetch(`${base}/__control/cargos`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(cargos),
  });
  assert.equal(definido.status, 200);
  const lista = await (
    await fetch(`${base}/api/v10/guilds/${GUILD}/roles`, { headers: bot })
  ).json();
  assert.equal(lista.length, 2);
  assert.ok(lista.some((c) => c.id === GUILD && c.name === '@everyone'));
  assert.ok(lista.some((c) => c.id === '200000000000000001' && c.name === 'Membro'));

  const usuario = await fetch(`${base}/api/v10/users/700000000000000006`, { headers: bot });
  assert.equal(usuario.status, 200);
  assert.equal((await usuario.json()).username, 'fabi');
  const nenhum = await fetch(`${base}/api/v10/users/799999999999999999`, { headers: bot });
  assert.equal(nenhum.status, 404);
  assert.equal((await nenhum.json()).code, 10013);
});

test('saúde do Discord falso responde 200', async () => {
  const resposta = await fetch(`${base}/__control/saude`);
  assert.equal(resposta.status, 200);
});

test('proxy: /auth/v1/health vira /health no alvo e a saúde própria responde 200', async () => {
  recebidos.length = 0;
  const resposta = await fetch(`${proxy.url}/auth/v1/health`);
  assert.equal(resposta.status, 200);
  assert.equal(recebidos.at(-1).method, 'GET');
  assert.equal(recebidos.at(-1).url, '/health');
  assert.equal((await fetch(`${proxy.url}/__proxy/saude`)).status, 200);
});

test('proxy: método, corpo, query e cabeçalhos passam; o Location volta sem reescrita', async () => {
  recebidos.length = 0;
  const resposta = await fetch(`${proxy.url}/auth/v1/token?grant_type=pkce`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', apikey: 'chave-teste' },
    body: JSON.stringify({ auth_code: 'abc' }),
  });
  assert.equal(resposta.status, 200);
  const visto = recebidos.at(-1);
  assert.equal(visto.method, 'POST');
  assert.equal(visto.url, '/token?grant_type=pkce');
  assert.equal(visto.headers.apikey, 'chave-teste');
  assert.equal(visto.body, '{"auth_code":"abc"}');

  const redirecionado = await fetch(`${proxy.url}/auth/v1/authorize?provider=discord`, {
    redirect: 'manual',
  });
  assert.equal(redirecionado.status, 302);
  assert.equal(
    redirecionado.headers.get('location'),
    'http://127.0.0.1:9876/api/oauth2/authorize?x=1',
  );
});

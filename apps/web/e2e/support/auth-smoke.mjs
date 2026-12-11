// Prova ponta a ponta do harness de auth (D-29, 03-03): PKCE completo pelo GoTrue real com o Discord falso,
// para uma conta Discord sem e-mail (AUTH-01). Imprime AUTH_HARNESS_OK ou `AUTH_HARNESS_FAIL <etapa>`.
// Nunca imprime tokens. O JWT é só decodificado aqui; a verificação de verdade é da API.
import { createHash, randomBytes } from 'node:crypto';
import { criarProxyAuth } from './auth-proxy.mjs';

const DISCORD = process.env.DISCORD_FALSO_URL ?? 'http://127.0.0.1:9876';
const GOTRUE = process.env.GOTRUE_URL ?? 'http://127.0.0.1:9999';
const PROXY_PORTA = Number(process.env.PROXY_PORT ?? 54321);
const PROXY = `http://127.0.0.1:${PROXY_PORTA}`;
const REDIRECT = 'http://127.0.0.1:3200/auth/callback';
const CHAVE = 'sb_publishable_TESTKEY_abc123XYZ';
const ID_DISCORD = '799000000000000001';
const ISS_ESPERADO = 'http://127.0.0.1:54321/auth/v1';

function falhar(etapa) {
  console.log(`AUTH_HARNESS_FAIL ${etapa}`);
  process.exitCode = 1;
}

const base64url = (buffer) => buffer.toString('base64url');

function decodificar(parte) {
  return JSON.parse(Buffer.from(parte, 'base64url').toString('utf8'));
}

async function controle(rota, corpo) {
  const resposta = await fetch(`${DISCORD}/__control/${rota}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(corpo),
  });
  if (!resposta.ok) throw new Error(`controle ${rota}`);
}

// Segue os 302 à mão até chegar na URL de redirect_to; devolve o `code`.
async function seguirAteCallback(inicio) {
  let url = inicio;
  for (let salto = 0; salto < 10; salto += 1) {
    const resposta = await fetch(url, { redirect: 'manual' });
    const destino = resposta.headers.get('location');
    if (resposta.status < 300 || resposta.status > 399 || !destino) return null;
    const proxima = new URL(destino, url);
    if (`${proxima.origin}${proxima.pathname}` === REDIRECT) {
      return proxima.searchParams.get('code');
    }
    url = proxima.toString();
  }
  return null;
}

let proxy;
try {
  proxy = await criarProxyAuth({ port: PROXY_PORTA, alvo: GOTRUE });
} catch {
  falhar('proxy');
}

try {
  if (proxy) {
    await controle('reset', {});
    await controle('usuarios', { id: ID_DISCORD, username: 'smoke_sem_email' }); // sem e-mail
    await controle('proximo-login', { id: ID_DISCORD });

    const verifier = base64url(randomBytes(48));
    const challenge = base64url(createHash('sha256').update(verifier).digest());
    const authorize =
      `${PROXY}/auth/v1/authorize?provider=discord&redirect_to=${encodeURIComponent(REDIRECT)}` +
      `&code_challenge=${challenge}&code_challenge_method=s256`;

    const code = await seguirAteCallback(authorize);
    if (!code) {
      falhar('authorize');
    } else {
      const troca = await fetch(`${PROXY}/auth/v1/token?grant_type=pkce`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', apikey: CHAVE },
        body: JSON.stringify({ auth_code: code, code_verifier: verifier }),
      });
      const sessao = troca.ok ? await troca.json() : null;
      if (!sessao?.access_token) {
        falhar('token');
      } else {
        const [cabecalho, payload] = sessao.access_token.split('.');
        const header = decodificar(cabecalho);
        const claims = decodificar(payload);
        if (header.alg !== 'ES256') falhar('alg');
        else if (claims.iss !== ISS_ESPERADO) falhar('iss');
        else if (claims.aud !== 'authenticated') falhar('aud');
        else {
          const usuario = await fetch(`${PROXY}/auth/v1/user`, {
            headers: { apikey: CHAVE, authorization: `Bearer ${sessao.access_token}` },
          });
          const corpo = usuario.ok ? await usuario.json() : null;
          const identidade = corpo?.identities?.find((i) => i.provider === 'discord');
          const idDaIdentidade = identidade?.identity_data?.provider_id ?? identidade?.id;
          if (idDaIdentidade !== ID_DISCORD) falhar('identidade');
          else console.log('AUTH_HARNESS_OK');
        }
      }
    }
  }
} catch {
  falhar('erro');
} finally {
  await proxy?.fechar();
}

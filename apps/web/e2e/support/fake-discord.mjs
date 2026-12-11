// Discord falso do E2E de auth (D-29, 03-03). Atende duas audiências com o mesmo estado em memória:
//   1. o GoTrue (OAuth: /api/oauth2/authorize, /api/oauth2/token, /api/users/@me);
//   2. a API do blog (REST do bot: membro, cargos do servidor, usuário).
// Mais uma API de controle (/__control/*) usada pelos testes. Só `node:*`, sem dependências.
// Nunca registra tokens nem códigos em log.
import http from 'node:http';
import { randomBytes } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const ATRASO_PADRAO_MS = 15_000;

function json(res, status, corpo) {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(corpo));
}

function lerCorpo(req) {
  return new Promise((resolve) => {
    const partes = [];
    req.on('data', (parte) => partes.push(parte));
    req.on('end', () => resolve(Buffer.concat(partes).toString()));
  });
}

function lerJson(texto) {
  try {
    return texto ? JSON.parse(texto) : {};
  } catch {
    return {};
  }
}

function dormir(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function criarDiscordFalso({
  port = 9876,
  host = '127.0.0.1',
  botToken = 'bot-token-e2e',
  guildId = '300000000000000001',
} = {}) {
  const estado = {
    usuarios: new Map(),
    codigos: new Map(), // code -> id do usuário (uso único)
    tokens: new Map(), // access_token -> id do usuário
    cargos: [],
    proximo: null, // { id } | { cancelar: true } | null
  };

  const zerar = () => {
    estado.usuarios.clear();
    estado.codigos.clear();
    estado.tokens.clear();
    estado.cargos = [];
    estado.proximo = null;
  };

  const usuarioPublico = (usuario) => ({
    id: usuario.id,
    username: usuario.username,
    global_name: usuario.globalName ?? null,
    avatar: usuario.avatar ?? null,
    discriminator: '0',
  });

  const autorizadoComoBot = (req) => req.headers.authorization === `Bot ${botToken}`;

  async function controle(req, res, caminho) {
    if (req.method === 'GET' && caminho === '/__control/saude') {
      json(res, 200, { ok: true });
      return;
    }
    const corpo = lerJson(await lerCorpo(req));
    if (req.method === 'POST' && caminho === '/__control/reset') {
      zerar();
      json(res, 200, { ok: true });
      return;
    }
    if (req.method === 'POST' && caminho === '/__control/usuarios') {
      if (!corpo.id || !corpo.username) {
        json(res, 400, { erro: 'id e username são obrigatórios' });
        return;
      }
      estado.usuarios.set(String(corpo.id), {
        id: String(corpo.id),
        username: corpo.username,
        globalName: corpo.globalName,
        avatar: corpo.avatar,
        email: corpo.email,
        membro: corpo.membro,
        modo: corpo.modo ?? 'ok',
        atrasoMs: corpo.atrasoMs ?? ATRASO_PADRAO_MS,
      });
      json(res, 200, { ok: true });
      return;
    }
    if (req.method === 'POST' && caminho === '/__control/proximo-login') {
      estado.proximo = corpo.cancelar ? { cancelar: true } : { id: String(corpo.id) };
      json(res, 200, { ok: true });
      return;
    }
    if (req.method === 'PUT' && caminho === '/__control/cargos') {
      estado.cargos = Array.isArray(corpo) ? corpo : [];
      json(res, 200, { ok: true });
      return;
    }
    json(res, 404, { erro: 'rota de controle desconhecida' });
  }

  function authorize(res, consulta) {
    const redirectUri = consulta.get('redirect_uri');
    const state = consulta.get('state');
    if (!redirectUri) {
      json(res, 400, { erro: 'redirect_uri ausente' });
      return;
    }
    const proximo = estado.proximo;
    if (!proximo) {
      json(res, 400, { erro: 'nenhum login marcado' });
      return;
    }
    estado.proximo = null;
    const destino = new URL(redirectUri);
    if (proximo.cancelar) {
      destino.searchParams.set('error', 'access_denied');
    } else {
      const code = randomBytes(16).toString('hex');
      estado.codigos.set(code, proximo.id);
      destino.searchParams.set('code', code);
    }
    if (state) destino.searchParams.set('state', state);
    res.writeHead(302, { location: destino.toString() });
    res.end();
  }

  async function token(req, res) {
    const corpo = new URLSearchParams(await lerCorpo(req));
    const code = corpo.get('code');
    const id = code ? estado.codigos.get(code) : undefined;
    if (!id || !estado.usuarios.has(id)) {
      json(res, 400, { error: 'invalid_grant' });
      return;
    }
    estado.codigos.delete(code);
    const accessToken = randomBytes(24).toString('hex');
    estado.tokens.set(accessToken, id);
    json(res, 200, {
      access_token: accessToken,
      token_type: 'Bearer',
      expires_in: 604800,
      refresh_token: randomBytes(24).toString('hex'),
      scope: 'identify email',
    });
  }

  function usersMe(req, res) {
    const bearer = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1];
    const id = bearer ? estado.tokens.get(bearer) : undefined;
    const usuario = id ? estado.usuarios.get(id) : undefined;
    if (!usuario) {
      json(res, 401, { message: '401: Unauthorized', code: 0 });
      return;
    }
    const perfil = usuarioPublico(usuario);
    if (usuario.email) {
      perfil.email = usuario.email;
      perfil.verified = true;
    }
    json(res, 200, perfil);
  }

  async function membro(res, id) {
    const usuario = estado.usuarios.get(id);
    if (usuario?.modo === 'fora') {
      json(res, 500, { message: 'Internal Server Error', code: 0 });
      return;
    }
    if (!usuario?.membro) {
      json(res, 404, { message: 'Unknown Member', code: 10007 });
      return;
    }
    if (usuario.modo === 'lento') await dormir(usuario.atrasoMs);
    json(res, 200, {
      user: usuarioPublico(usuario),
      nick: usuario.membro.nick ?? null,
      avatar: usuario.membro.avatar ?? null,
      roles: usuario.membro.cargos ?? [],
    });
  }

  async function rest(req, res, caminho) {
    if (!autorizadoComoBot(req)) {
      json(res, 401, { message: '401: Unauthorized', code: 0 });
      return;
    }
    const mMembro = /^\/api\/v10\/guilds\/([^/]+)\/members\/([^/]+)$/.exec(caminho);
    if (mMembro) {
      if (mMembro[1] !== guildId) {
        json(res, 404, { message: 'Unknown Guild', code: 10004 });
        return;
      }
      await membro(res, mMembro[2]);
      return;
    }
    const mCargos = /^\/api\/v10\/guilds\/([^/]+)\/roles$/.exec(caminho);
    if (mCargos) {
      const todos = [
        {
          id: guildId,
          name: '@everyone',
          colors: { primary_color: 0, secondary_color: null, tertiary_color: null },
          position: 0,
          managed: false,
        },
        ...estado.cargos,
      ];
      json(res, 200, todos);
      return;
    }
    const mUsuario = /^\/api\/v10\/users\/([^/]+)$/.exec(caminho);
    if (mUsuario) {
      const usuario = estado.usuarios.get(mUsuario[1]);
      if (!usuario) {
        json(res, 404, { message: 'Unknown User', code: 10013 });
        return;
      }
      json(res, 200, usuarioPublico(usuario));
      return;
    }
    json(res, 404, { message: '404: Not Found', code: 0 });
  }

  const servidor = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://discord.falso');
    const caminho = url.pathname;
    const tratar = async () => {
      if (caminho.startsWith('/__control/')) return controle(req, res, caminho);
      if (req.method === 'GET' && caminho === '/api/oauth2/authorize')
        return authorize(res, url.searchParams);
      if (req.method === 'POST' && caminho === '/api/oauth2/token') return token(req, res);
      if (req.method === 'GET' && caminho === '/api/users/@me') return usersMe(req, res);
      if (caminho.startsWith('/api/v10/')) return rest(req, res, caminho);
      return json(res, 404, { message: '404: Not Found', code: 0 });
    };
    tratar().catch(() => {
      if (!res.headersSent) json(res, 500, { message: 'Internal Server Error', code: 0 });
      else res.end();
    });
  });

  await new Promise((resolve, reject) => {
    servidor.once('error', reject);
    servidor.listen(port, host, resolve);
  });
  const { port: portaReal } = servidor.address();

  return {
    url: `http://${host}:${portaReal}`,
    fechar: () =>
      new Promise((resolve) => {
        servidor.closeAllConnections?.();
        servidor.close(() => resolve());
      }),
  };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const falso = await criarDiscordFalso({
    port: Number(process.env.PORT ?? 9876),
    host: process.env.HOST ?? '127.0.0.1',
    botToken: process.env.DISCORD_BOT_TOKEN ?? 'bot-token-e2e',
  });
  console.log(`Discord falso em ${falso.url}`);
  const encerrar = () => falso.fechar().then(() => process.exit(0));
  process.on('SIGTERM', encerrar);
  process.on('SIGINT', encerrar);
}

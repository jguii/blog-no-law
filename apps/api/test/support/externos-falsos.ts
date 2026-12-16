import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';

// Servidores falsos do Supabase Auth e do Discord para os testes com banco real.
// Ficam em porta 0 e registram os cabeçalhos recebidos (para provar `apikey` e `Authorization: Bot`).

export interface UsuarioDiscordFalso {
  id: string;
  username: string;
  global_name?: string | null;
  avatar?: string | null;
}

export type RespostaSupabase =
  | { tipo: 'ok'; body: unknown }
  | { tipo: 'status'; status: number }
  | { tipo: 'lento'; ms: number };

export type ModoDiscord =
  | {
      modo: 'ok';
      roles: string[];
      nick?: string | null;
      avatar?: string | null;
      user: UsuarioDiscordFalso;
    }
  | { modo: 'fora'; user?: UsuarioDiscordFalso }
  | { modo: 'falha'; status: number }
  | { modo: 'lento'; ms: number; user?: UsuarioDiscordFalso };

export interface CargoFalso {
  id: string;
  name: string;
  color?: number;
  colors?: { primary_color: number };
  position: number;
  managed?: boolean;
}

// Estado da rota `GET /guilds/{guild}/roles`: lista de cargos ou um status de falha.
export interface ServidorFalso {
  cargos: CargoFalso[];
  falha: number | null;
}

export interface Chamada {
  url: string;
  headers: IncomingMessage['headers'];
}

export interface ExternosFalsos {
  supabaseUrl: string;
  // Valor para DISCORD_API_BASE (o cliente acrescenta /v10).
  discordApiBase: string;
  usuariosSupabase: Map<string, RespostaSupabase>;
  membrosDiscord: Map<string, ModoDiscord>;
  servidorDiscord: ServidorFalso;
  chamadasSupabase: Chamada[];
  chamadasDiscord: Chamada[];
  limpar(): void;
  fechar(): Promise<void>;
}

function json(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
}

function escutar(server: Server): Promise<number> {
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve((server.address() as AddressInfo).port));
  });
}

function encerrar(server: Server): Promise<void> {
  return new Promise((resolve) => {
    server.closeAllConnections();
    server.close(() => resolve());
  });
}

export async function iniciarExternosFalsos(guildId: string): Promise<ExternosFalsos> {
  const usuariosSupabase = new Map<string, RespostaSupabase>();
  const membrosDiscord = new Map<string, ModoDiscord>();
  const servidorDiscord: ServidorFalso = { cargos: [], falha: null };
  const chamadasSupabase: Chamada[] = [];
  const chamadasDiscord: Chamada[] = [];

  const supabase = createServer((req, res) => {
    chamadasSupabase.push({ url: req.url ?? '', headers: req.headers });
    if (req.url !== '/auth/v1/user') {
      json(res, 404, {});
      return;
    }
    const token = (req.headers.authorization ?? '').replace(/^Bearer /, '');
    const resposta = usuariosSupabase.get(token);
    if (resposta === undefined) {
      json(res, 401, { msg: 'invalid' });
    } else if (resposta.tipo === 'ok') {
      json(res, 200, resposta.body);
    } else if (resposta.tipo === 'status') {
      json(res, resposta.status, {});
    } else {
      setTimeout(() => json(res, 200, {}), resposta.ms);
    }
  });

  const discord = createServer((req, res) => {
    chamadasDiscord.push({ url: req.url ?? '', headers: req.headers });
    if (req.url === `/api/v10/guilds/${guildId}/roles`) {
      if (servidorDiscord.falha === null) json(res, 200, servidorDiscord.cargos);
      else json(res, servidorDiscord.falha, { message: 'falha simulada', code: 0 });
      return;
    }
    const membro = new RegExp(`^/api/v10/guilds/${guildId}/members/(\\d+)$`).exec(req.url ?? '');
    const usuario = /^\/api\/v10\/users\/(\d+)$/.exec(req.url ?? '');
    const id = membro?.[1] ?? usuario?.[1];
    if (id === undefined) {
      json(res, 404, { message: '404: Not Found', code: 0 });
      return;
    }
    const modo = membrosDiscord.get(id) ?? { modo: 'fora' as const };
    const responder = (): void => {
      if (modo.modo === 'falha') {
        json(res, modo.status, { message: 'falha simulada', code: 0 });
      } else if (usuario !== null) {
        const user = modo.modo === 'ok' ? modo.user : modo.user;
        if (user === undefined) json(res, 404, { message: 'Unknown User', code: 10013 });
        else json(res, 200, user);
      } else if (modo.modo === 'ok') {
        json(res, 200, {
          roles: modo.roles,
          nick: modo.nick ?? null,
          avatar: modo.avatar ?? null,
          user: modo.user,
        });
      } else {
        json(res, 404, { message: 'Unknown Member', code: 10007 });
      }
    };
    if (modo.modo === 'lento') setTimeout(responder, modo.ms);
    else responder();
  });

  const [portaSupabase, portaDiscord] = await Promise.all([escutar(supabase), escutar(discord)]);

  return {
    supabaseUrl: `http://127.0.0.1:${portaSupabase}`,
    discordApiBase: `http://127.0.0.1:${portaDiscord}/api`,
    usuariosSupabase,
    membrosDiscord,
    servidorDiscord,
    chamadasSupabase,
    chamadasDiscord,
    limpar() {
      usuariosSupabase.clear();
      membrosDiscord.clear();
      servidorDiscord.cargos = [];
      servidorDiscord.falha = null;
      chamadasSupabase.length = 0;
      chamadasDiscord.length = 0;
    },
    async fechar() {
      await Promise.all([encerrar(supabase), encerrar(discord)]);
    },
  };
}

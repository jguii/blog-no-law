// Cliente tipado da API de controle do Discord falso (03-03, D-29) e as constantes de teste que os
// E2E da Fase 3 compartilham. Tudo aqui é valor só de teste, sem relação com produção.

export const URL_DISCORD_FALSO = 'http://127.0.0.1:9876';
export const GUILD_ID = '300000000000000001';
export const CARGO_MEMBRO_ID = '200000000000000001';
export const BOOTSTRAP_ID = '100000000000000001';
export const TOKEN_BOT = 'bot-token-e2e';
export const CHAVE_PUBLISHABLE = 'sb_publishable_TESTKEY_abc123XYZ';
export const CONVITE_URL = 'https://discord.gg/convite-e2e';

export type UsuarioFalso = {
  id: string;
  username: string;
  globalName?: string;
  avatar?: string;
  email?: string;
  membro?: { cargos: string[]; nick?: string; avatar?: string };
  modo?: 'ok' | 'fora' | 'lento';
  atrasoMs?: number;
};

export type CargoDoServidor = {
  id: string;
  name: string;
  colors: { primary_color: number };
  position: number;
  managed: boolean;
};

let contador = 0;

// Snowflake único (prefixo `7` + contador + tempo, 18 dígitos) e `username` único em minúsculas.
export function novoUsuario(parcial: Partial<UsuarioFalso> = {}): UsuarioFalso {
  contador += 1;
  const sufixo = `${String(contador).padStart(3, '0')}${Date.now().toString().slice(-14)}`;
  const id = `7${sufixo}`.slice(0, 18).padEnd(18, '0');
  return { id, username: `u${id}`, ...parcial };
}

async function chamar(metodo: 'POST' | 'PUT', rota: string, corpo: unknown): Promise<void> {
  const resposta = await fetch(`${URL_DISCORD_FALSO}/__control/${rota}`, {
    method: metodo,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(corpo),
  });
  if (!resposta.ok) {
    throw new Error(
      `Discord falso: ${metodo} /__control/${rota} respondeu ${resposta.status}. ` +
        'O harness está no ar? Rode apps/web/e2e/support/gotrue.sh up',
    );
  }
}

export async function registrarUsuario(usuario: UsuarioFalso): Promise<void> {
  await chamar('POST', 'usuarios', usuario);
}

export async function proximoLogin(alvo: string | { cancelar: true }): Promise<void> {
  await chamar('POST', 'proximo-login', typeof alvo === 'string' ? { id: alvo } : alvo);
}

export async function definirCargosDoServidor(cargos: CargoDoServidor[]): Promise<void> {
  await chamar('PUT', 'cargos', cargos);
}

export async function resetDiscordFalso(): Promise<void> {
  await chamar('POST', 'reset', {});
}

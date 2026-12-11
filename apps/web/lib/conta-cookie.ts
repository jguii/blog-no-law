import { perfilResumoSchema } from '@blog/shared/auth';

// Conta da última sessão confirmada (D-30): só serve para o header mostrar a pessoa com a API dormindo.
// Nunca concede permissão. Valor em base64url de um JSON `{ nome, avatarUrl, handle }`.
export const CONTA_COOKIE = 'nl_conta';

export const CONTA_COOKIE_MAX_AGE_S = 30 * 24 * 60 * 60;
const TAMANHO_MAXIMO = 2048;
const CDN_HOST = 'cdn.discordapp.com';

export type ContaGuardada = { nome: string; avatarUrl: string; handle: string };

function daCdnDoDiscord(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && u.hostname === CDN_HOST;
  } catch {
    return false;
  }
}

export function codificarConta(conta: ContaGuardada): string {
  return Buffer.from(JSON.stringify(conta), 'utf8').toString('base64url');
}

// Nunca lança: valor ausente, adulterado, grande demais ou fora do schema vira `null`.
export function decodificarConta(valor: string | null | undefined): ContaGuardada | null {
  if (typeof valor !== 'string' || valor.length === 0 || valor.length > TAMANHO_MAXIMO) return null;
  try {
    const bruto: unknown = JSON.parse(Buffer.from(valor, 'base64url').toString('utf8'));
    const r = perfilResumoSchema.safeParse(bruto);
    if (!r.success || !daCdnDoDiscord(r.data.avatarUrl)) return null;
    const { nome, avatarUrl, handle } = r.data;
    return { nome, avatarUrl, handle };
  } catch {
    return null;
  }
}

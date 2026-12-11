import { z } from './zod.js';

// Contrato único de handle, nome exibido e avatar (SDD). O banco repete as regras de formato em
// CHECKs (profiles.handle, profiles.discord_id), e o teste de integração garante que continuam
// iguais a este arquivo.
// Regra de evolução: campo novo entra SEMPRE como opcional (ver status.ts).

// Mesma expressão do CHECK de profiles.handle e profile_handles.handle.
export const HANDLE_PATTERN = '^[a-z0-9_.]{2,32}$';
const HANDLE_REGEX = new RegExp(HANDLE_PATTERN);

export const handleSchema = z.string().regex(HANDLE_REGEX);

// Snowflake do Discord: sempre texto (passa de 2^53, não cabe em number).
export const discordIdSchema = z.string().regex(/^\d{17,20}$/);

export type Handle = z.infer<typeof handleSchema>;
export type DiscordId = z.infer<typeof discordIdSchema>;

const NOME_EXIBIDO_MAX = 100;
const AVATAR_HASH = /^(a_)?[0-9a-f]{32}$/;
const CDN = 'https://cdn.discordapp.com';

function fallbackDoDiscordId(discordId: string): string {
  return `u${discordId}`;
}

// Handle inicial: o username do Discord em minúsculas quando cabe no padrão; senão `u<discordId>`.
export function normalizarHandle(username: string | null | undefined, discordId: string): string {
  const candidato = (username ?? '').toLowerCase();
  return HANDLE_REGEX.test(candidato) ? candidato : fallbackDoDiscordId(discordId);
}

export interface NomeExibidoEntrada {
  nick?: string | null;
  globalName?: string | null;
  username?: string | null;
  discordId: string;
}

// D-17: apelido no servidor, senão nome global, senão username, senão `u<discordId>`.
// Corta por caracteres (não por unidades UTF-16), como o CHECK char_length do banco.
export function nomeExibido({ nick, globalName, username, discordId }: NomeExibidoEntrada): string {
  for (const candidato of [nick, globalName, username]) {
    const texto = (candidato ?? '').trim();
    if (texto === '') continue;
    return Array.from(texto).slice(0, NOME_EXIBIDO_MAX).join('').trim();
  }
  return fallbackDoDiscordId(discordId);
}

export interface AvatarEntrada {
  discordId: string;
  guildId: string;
  avatarServidor?: string | null;
  avatarGlobal?: string | null;
}

function hashValido(hash: string | null | undefined): hash is string {
  return typeof hash === 'string' && AVATAR_HASH.test(hash);
}

// Avatar: do servidor, senão o global, senão o padrão do Discord. A URL sai sempre com size=256;
// o componente do web ajusta o tamanho. Hash fora do formato é ignorado (nunca entra na URL).
export function avatarUrl({
  discordId,
  guildId,
  avatarServidor,
  avatarGlobal,
}: AvatarEntrada): string {
  if (hashValido(avatarServidor)) {
    return `${CDN}/guilds/${guildId}/users/${discordId}/avatars/${avatarServidor}.png?size=256`;
  }
  if (hashValido(avatarGlobal)) {
    return `${CDN}/avatars/${discordId}/${avatarGlobal}.png?size=256`;
  }
  return `${CDN}/embed/avatars/${(BigInt(discordId) >> 22n) % 6n}.png`;
}

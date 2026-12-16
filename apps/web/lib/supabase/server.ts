// Cliente Supabase do servidor do Next (BFF): a sessão vive só em cookies `httpOnly` e nada daqui vai
// para o navegador. O pacote `server-only` não existe no projeto; este arquivo só é importado por rotas
// e páginas do servidor.
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

export type AuthConfig = { url: string; chave: string; siteUrl: URL };

// SITE_URL do login: https, ou http só para 127.0.0.1/localhost (E2E). `resolveSiteUrl` cai para a
// produção e por isso não serve aqui: sem configuração o login precisa falhar de forma explícita.
function lerSiteUrl(bruto: string | undefined): URL | null {
  if (!bruto) return null;
  try {
    const url = new URL(bruto);
    if (url.protocol === 'https:') return url;
    if (
      url.protocol === 'http:' &&
      (url.hostname === '127.0.0.1' || url.hostname === 'localhost')
    ) {
      return url;
    }
  } catch {
    // valor que não é URL
  }
  return null;
}

// `null` quando falta SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY ou um SITE_URL válido (previews da Vercel).
export function authConfig(): AuthConfig | null {
  const url = process.env.SUPABASE_URL;
  const chave = process.env.SUPABASE_PUBLISHABLE_KEY;
  const siteUrl = lerSiteUrl(process.env.SITE_URL);
  if (!url || !chave || !siteUrl) return null;
  return { url, chave, siteUrl };
}

// 400 dias em segundos: é o mesmo valor que o `@supabase/ssr` força nos cookies de sessão. Fica declarado
// para a vida do cookie estar no código e no teste (D-25 e critério 1 do ROADMAP: a sessão continua ao
// fechar e reabrir o navegador). A vida real da sessão é a do refresh token.
export const SESSAO_COOKIE_MAX_AGE_S = 400 * 24 * 60 * 60;

/**
 * Opções dos cookies de sessão `sb-*`: só servidor, `SameSite=Lax`, `secure` pelo esquema do SITE_URL.
 * Outro cookie que reaproveitar estas opções sobrescreve `maxAge` depois do spread (nl_next 600 s etc.).
 */
export function cookieOptionsFor(siteUrl: URL) {
  return {
    httpOnly: true,
    secure: siteUrl.protocol === 'https:',
    sameSite: 'lax' as const,
    path: '/',
    maxAge: SESSAO_COOKIE_MAX_AGE_S,
  };
}

export async function supabaseServer(config: AuthConfig) {
  const store = await cookies();
  return createServerClient(config.url, config.chave, {
    cookieOptions: cookieOptionsFor(config.siteUrl),
    cookies: {
      getAll: () => store.getAll(),
      setAll: (lista) => {
        // Cada cookie sai com as `options` que o helper manda (a remoção já vem com maxAge 0).
        // Server Components não podem escrever cookie: o erro de escrita é ignorado.
        try {
          for (const { name, value, options } of lista) store.set(name, value, options);
        } catch {
          // chamado de um Server Component
        }
      },
    },
  });
}

// `getClaims()` verifica a assinatura (e renova se preciso). Só depois dele o token de acesso é lido,
// para repassar à API, que valida o JWT de novo. Nunca autoriza com o resultado de `getSession()`.
export async function sessaoVerificada(
  config: AuthConfig | null = authConfig(),
): Promise<{ sub: string; token: string } | null> {
  if (!config) return null;
  try {
    const sb = await supabaseServer(config);
    const { data, error } = await sb.auth.getClaims();
    const sub = data?.claims?.sub;
    if (error || !sub) return null;
    const { data: sessao } = await sb.auth.getSession();
    const token = sessao.session?.access_token;
    return token ? { sub, token } : null;
  } catch {
    return null;
  }
}

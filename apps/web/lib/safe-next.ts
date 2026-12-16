// Caminho do próprio site, na forma que o navegador também lê como caminho (WR-12): começa com uma `/` só,
// sem `\` (vira `/`), sem controles (o parser de URL remove tab, CR e LF, então `/\t/evil.com` vira
// `//evil.com`) e sem controle codificado (`%0d%0a`, `%00`: vira cabeçalho se alguém decodificar depois).
// Não decide sobre `/auth` nem `/entrar`: o destino de erro `/entrar?erro=…` também é um caminho interno.
export function ehCaminhoInterno(raw: unknown): raw is string {
  return (
    typeof raw === 'string' &&
    raw.startsWith('/') &&
    !raw.startsWith('//') &&
    !raw.includes('\\') &&
    !/[\u0000-\u001f\u007f]/.test(raw) &&
    !/%(?:[01][0-9a-f]|7f)/i.test(raw)
  );
}

// Destino de volta do login (D-23): só caminhos do próprio site. Qualquer outra coisa vira a capa.
export function caminhoSeguro(raw: string | null | undefined): string {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > 512) return '/';
  if (!ehCaminhoInterno(raw)) return '/';
  // `:` antes da primeira `/` depois do início (esquema disfarçado).
  const primeiraBarra = raw.indexOf('/', 1);
  const cabeca = primeiraBarra === -1 ? raw : raw.slice(0, primeiraBarra);
  if (cabeca.includes(':')) return '/';
  if (raw === '/auth' || raw.startsWith('/auth/') || raw.startsWith('/auth?')) return '/';
  if (raw.startsWith('/entrar')) return '/';
  return raw;
}

/**
 * Regra das ações de escrita (Fases 4 e 7, D-31): com sessão a ação segue (`null`); sem sessão devolve o
 * convite `/entrar?next=<caminho atual>`. O caminho passa por `caminhoSeguro`, a única validação de caminho.
 */
export function conviteParaEntrar(
  logado: boolean,
  caminhoAtual: string | null | undefined,
): string | null {
  if (logado) return null;
  return `/entrar?next=${encodeURIComponent(caminhoSeguro(caminhoAtual))}`;
}

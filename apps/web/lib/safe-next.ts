// Destino de volta do login (D-23): só caminhos do próprio site. Qualquer outra coisa vira a capa.
export function caminhoSeguro(raw: string | null | undefined): string {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > 512) return '/';
  if (!raw.startsWith('/') || raw.startsWith('//')) return '/';
  if (raw.includes('\\')) return '/';
  if (/[\u0000-\u001f\u007f]/.test(raw)) return '/';
  // Controle codificado (`%0d%0a`, `%00`): vira cabeçalho se alguém decodificar depois.
  if (/%(?:[01][0-9a-f]|7f)/i.test(raw)) return '/';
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

// Destino de volta do login (D-23): só caminhos do próprio site. Qualquer outra coisa vira a capa.
export function caminhoSeguro(raw: string | null | undefined): string {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > 512) return '/';
  if (!raw.startsWith('/') || raw.startsWith('//')) return '/';
  if (raw.includes('\\')) return '/';
  if (/[\u0000-\u001f\u007f]/.test(raw)) return '/';
  // `:` antes da primeira `/` depois do início (esquema disfarçado).
  const primeiraBarra = raw.indexOf('/', 1);
  const cabeca = primeiraBarra === -1 ? raw : raw.slice(0, primeiraBarra);
  if (cabeca.includes(':')) return '/';
  if (raw === '/auth' || raw.startsWith('/auth/') || raw.startsWith('/auth?')) return '/';
  if (raw.startsWith('/entrar')) return '/';
  return raw;
}

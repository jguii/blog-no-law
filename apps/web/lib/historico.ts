import { historicoQuerySchema, type EntradaHistorico } from '@blog/shared/papeis';

// Frases e datas da aba Histórico (UI-SPEC S9, D-11). Módulo puro, sem imports de servidor: a página e os
// testes usam as mesmas frases.

// ── Datas, sempre no fuso do clã (P13): o servidor da Vercel roda em UTC ────────────────────────────────

const FORMATO_DATA = new Intl.DateTimeFormat('pt-BR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'America/Sao_Paulo',
});

// "4 dez. 2026, 15:42": o `Intl` põe um " às " entre a data e a hora; a UI-SPEC pede a vírgula.
export function dataDoHistorico(iso: string): string {
  const p: Record<string, string> = {};
  for (const parte of FORMATO_DATA.formatToParts(new Date(iso))) p[parte.type] = parte.value;
  return `${p.day} ${p.month} ${p.year}, ${p.hour}:${p.minute}`;
}

// ── Frases (D-11): quem fez o quê, em português de gente ────────────────────────────────────────────────

const AUTOR_BOOTSTRAP = 'Configuração inicial';
const AUTOR_DISCORD = 'Conferência com o Discord';

const NOME_DO_PAPEL = { admin: 'admin', moderator: 'moderador' } as const;

function nomeDoAutor(autor: EntradaHistorico['autor']): string {
  if (autor.tipo === 'pessoa') return autor.nome;
  return autor.tipo === 'bootstrap' ? AUTOR_BOOTSTRAP : AUTOR_DISCORD;
}

export function fraseDoHistorico(entrada: EntradaHistorico): string {
  const autor = nomeDoAutor(entrada.autor);
  const pessoa = entrada.alvo.nome;

  // Mudança automática de membro: o autor é sempre a conferência com o Discord (resposta A4).
  if (entrada.tipo === 'membership') {
    return entrada.para === 'member'
      ? `${pessoa} passou a ser membro (${AUTOR_DISCORD}).`
      : `${pessoa} deixou de ser membro (${AUTOR_DISCORD}).`;
  }

  if (entrada.tipo === 'publish_block') {
    return entrada.para === 'bloqueada'
      ? `${autor} bloqueou a publicação de ${pessoa}.`
      : `${autor} desbloqueou a publicação de ${pessoa}.`;
  }

  // Papel. Quem mexe no próprio papel saindo de admin "deixou de ser admin".
  const proprio = entrada.autor.tipo === 'pessoa' && entrada.autor.handle === entrada.alvo.handle;
  if (entrada.de === 'admin' && entrada.para !== 'admin' && proprio) {
    return `${autor} deixou de ser admin.`;
  }
  if (entrada.para === 'admin') return `${autor} tornou ${pessoa} admin.`;
  if (entrada.para === 'moderator') {
    return entrada.de === 'admin'
      ? `${autor} trocou ${pessoa} de admin para moderador.`
      : `${autor} tornou ${pessoa} moderador.`;
  }
  if (entrada.para === 'none' && (entrada.de === 'admin' || entrada.de === 'moderator')) {
    return `${autor} tirou o papel de ${NOME_DO_PAPEL[entrada.de]} de ${pessoa}.`;
  }
  return `${autor} mudou o papel de ${pessoa}.`;
}

// ── Página (`?pagina=`): "Ver mais antigas" é um link de verdade, sem JavaScript ────────────────────────

const ROTA_HISTORICO = '/admin/papeis/historico';
// Teto da página lida da URL: a API recebe um deslocamento de no máximo 5 milhões de linhas.
const MAX_PAGINA = 100_000;

export function lerPaginaHistorico(params: Record<string, string | string[] | undefined>): number {
  const bruto = Array.isArray(params.pagina) ? params.pagina[0] : params.pagina;
  const pagina = historicoQuerySchema.shape.pagina.safeParse(bruto);
  return pagina.success ? Math.min(pagina.data, MAX_PAGINA) : 1;
}

export function hrefHistorico(pagina: number): string {
  return pagina > 1 ? `${ROTA_HISTORICO}?pagina=${pagina}` : ROTA_HISTORICO;
}

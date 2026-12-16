import {
  filtroPapelSchema,
  pessoasQuerySchema,
  type FiltroPapel,
  type Pessoa,
  type Publicacao,
} from '@blog/shared/papeis';
import type { Papel } from '@blog/shared/auth';
import type { ResultadoSincronizacao } from '@blog/shared/insignias';

// Frases do painel de papéis (UI-SPEC "Painel de papéis", "Diálogo Gerenciar" e "Destructive confirmation").
// Módulo puro: sem imports de servidor, para a tela, as Server Actions e os testes usarem as mesmas frases.

export type AcaoPainel = { tipo: 'papel'; para: Papel } | { tipo: 'publicacao'; bloquear: boolean };

export type Confirmacao = {
  titulo: string;
  texto: string;
  botao: string;
  estilo: 'primary' | 'destructive';
};

type PapelExtra = Exclude<Papel, 'none'>;

// ── Datas, sempre no fuso do clã (P13): o servidor da Vercel roda em UTC ────────────────────────────────

const FUSO = 'America/Sao_Paulo';

const PARTES_DATA = new Intl.DateTimeFormat('pt-BR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: FUSO,
});

function partes(iso: string): Record<string, string> {
  const achadas: Record<string, string> = {};
  for (const parte of PARTES_DATA.formatToParts(new Date(iso))) achadas[parte.type] = parte.value;
  return achadas;
}

// "4 dez. 2026"
export function formatarData(iso: string): string {
  const p = partes(iso);
  return `${p.day} ${p.month} ${p.year}`;
}

// "4 dez. 2026, 15:42"
export function formatarDataHora(iso: string): string {
  const p = partes(iso);
  return `${p.day} ${p.month} ${p.year}, ${p.hour}:${p.minute}`;
}

// ── Rótulos da lista ────────────────────────────────────────────────────────────────────────────────────

export function rotuloPapel(pessoa: Pick<Pessoa, 'papel' | 'membro'>): string {
  if (pessoa.papel === 'admin') return 'Admin';
  if (pessoa.papel === 'moderator') return 'Moderador';
  return pessoa.membro ? 'Membro' : 'Usuário comum';
}

// O nome do papel no meio da frase ("o papel de moderador").
export function nomeDoPapel(papel: PapelExtra): string {
  return papel === 'admin' ? 'admin' : 'moderador';
}

export function rotuloCargoDoCla(pessoa: Pick<Pessoa, 'conferido' | 'membro'>): string {
  if (!pessoa.conferido) return 'Ainda não conferido';
  return pessoa.membro ? 'Tem' : 'Não tem';
}

export function rotuloPublicacao(publicacao: Publicacao): string {
  if (publicacao === 'liberada') return 'Liberada';
  return publicacao === 'bloqueada' ? 'Bloqueada' : 'Sem permissão';
}

export const TEXTO_ULTIMA_FALHOU = 'A última tentativa falhou';

export function textoUltimaConferencia(iso: string | null): string {
  return iso === null ? 'Nunca' : formatarDataHora(iso);
}

export function textoContagem(totalFiltrado: number, total: number): string {
  if (totalFiltrado !== total) return `${totalFiltrado} de ${total} pessoas`;
  return total === 1 ? '1 pessoa' : `${total} pessoas`;
}

// ── Filtros da lista (D-12): ficam na URL, `?q=&papel=&pagina=`, e funcionam sem JavaScript ─────────────

export type FiltrosDaLista = { q: string; papel: FiltroPapel; pagina: number };

type ParametrosDaUrl = Record<string, string | string[] | undefined>;

const ROTA_PESSOAS = '/admin/papeis';
const MAX_BUSCA = 64;
// Teto da página lida da URL: a API recebe um deslocamento de no máximo 5 milhões de linhas, nunca um número absurdo.
const MAX_PAGINA = 100_000;

function primeiro(valor: string | string[] | undefined): string | undefined {
  return Array.isArray(valor) ? valor[0] : valor;
}

// Lê os parâmetros da URL com os schemas do contrato (T-03-72): o que não vale volta ao padrão em vez de virar
// 400 na API ou uma lista vazia sem explicação. A busca é cortada em 64, o mesmo teto do contrato.
export function lerFiltros(params: ParametrosDaUrl): FiltrosDaLista {
  const q = (primeiro(params.q) ?? '').trim().slice(0, MAX_BUSCA);
  const papel = filtroPapelSchema.safeParse(primeiro(params.papel));
  const pagina = pessoasQuerySchema.shape.pagina.safeParse(primeiro(params.pagina));
  return {
    q,
    papel: papel.success ? papel.data : 'todos',
    pagina: pagina.success ? Math.min(pagina.data, MAX_PAGINA) : 1,
  };
}

// A query string de uma página da lista, só com o que difere do padrão (`?q=zeta&papel=comum&pagina=2`).
export function queryPessoas(filtros: FiltrosDaLista, pagina: number = filtros.pagina): string {
  const busca = new URLSearchParams();
  if (filtros.q !== '') busca.set('q', filtros.q);
  if (filtros.papel !== 'todos') busca.set('papel', filtros.papel);
  if (pagina > 1) busca.set('pagina', String(pagina));
  const texto = busca.toString();
  return texto === '' ? '' : `?${texto}`;
}

// O endereço de uma página da lista no painel, mantendo a busca e o papel.
export function hrefPessoas(filtros: FiltrosDaLista, pagina: number = filtros.pagina): string {
  return `${ROTA_PESSOAS}${queryPessoas(filtros, pagina)}`;
}

// ── Diálogo Gerenciar ───────────────────────────────────────────────────────────────────────────────────

export function linhaDoCargo(
  pessoa: Pick<Pessoa, 'conferido' | 'membro' | 'ultimaConferencia'>,
): string {
  if (!pessoa.conferido) return 'Cargo do clã ainda não conferido';
  const cargo = pessoa.membro ? 'Tem o cargo do clã' : 'Não tem o cargo do clã';
  return pessoa.ultimaConferencia
    ? `${cargo} · conferido em ${formatarData(pessoa.ultimaConferencia)}`
    : cargo;
}

export function estadoDaPublicacao(pessoa: Pick<Pessoa, 'papel' | 'publicacao'>): string {
  if (pessoa.papel !== 'none') return `Liberada pelo papel de ${nomeDoPapel(pessoa.papel)}`;
  if (pessoa.publicacao === 'bloqueada') return 'Bloqueada pelo admin';
  if (pessoa.publicacao === 'sem_permissao') return 'Sem permissão: não tem o cargo do clã';
  return 'Liberada pelo cargo do clã';
}

// Bloqueio indisponível (D-08): para bloquear moderador ou admin, o admin primeiro tira o papel.
export function textoBloqueioIndisponivel(papel: PapelExtra): string {
  return `Para bloquear a publicação, primeiro tire o papel de ${nomeDoPapel(papel)}.`;
}

// Nota de último admin (D-10).
export function textoUnicoAdmin(nome: string, souEu: boolean): string {
  return souEu
    ? 'Você é o único admin. Torne outra pessoa admin antes de deixar o papel.'
    : `${nome} é o único admin. Torne outra pessoa admin antes de tirar este papel.`;
}

// ── Confirmações, resultados e erros ────────────────────────────────────────────────────────────────────

export function confirmacaoDe(
  acao: AcaoPainel,
  pessoa: Pick<Pessoa, 'nome' | 'papel' | 'membro'>,
  { souEu }: { souEu: boolean },
): Confirmacao {
  const { nome } = pessoa;

  if (acao.tipo === 'publicacao') {
    if (acao.bloquear) {
      return {
        titulo: `Bloquear a publicação de ${nome}?`,
        texto: `${nome} continua entrando e lendo o blog, mas não publica até você desbloquear, mesmo com o cargo do clã. A mudança fica no histórico.`,
        botao: 'Sim, bloquear',
        estilo: 'destructive',
      };
    }
    return {
      titulo: `Desbloquear a publicação de ${nome}?`,
      texto: `${nome} volta a publicar se tiver o cargo do clã.`,
      botao: 'Sim, desbloquear',
      estilo: 'primary',
    };
  }

  // Rebaixar a si mesmo (D-10): o painel deixa de existir para a pessoa assim que ela confirmar.
  if (pessoa.papel === 'admin' && souEu && acao.para !== 'admin') {
    return {
      titulo: 'Deixar de ser admin?',
      texto:
        'Você perde o acesso a este painel assim que confirmar. Só outro admin consegue devolver o papel.',
      botao: 'Sim, deixar de ser admin',
      estilo: 'destructive',
    };
  }

  if (acao.para === 'admin') {
    return {
      titulo: `Tornar ${nome} admin?`,
      texto: 'Admin muda o papel de qualquer pessoa, inclusive o seu, e escolhe as insígnias.',
      botao: 'Sim, tornar admin',
      estilo: 'primary',
    };
  }

  if (acao.para === 'moderator') {
    if (pessoa.papel === 'admin') {
      return {
        titulo: `Trocar ${nome} de admin para moderador?`,
        texto: `${nome} perde o acesso a este painel e continua podendo publicar.`,
        botao: 'Sim, trocar para moderador',
        estilo: 'destructive',
      };
    }
    return {
      titulo: `Tornar ${nome} moderador?`,
      texto: `${nome} vai poder publicar mesmo sem o cargo do clã e recebe as ferramentas de moderação quando elas chegarem.`,
      botao: 'Sim, tornar moderador',
      estilo: 'primary',
    };
  }

  // Tirar o papel: a pessoa volta a seguir só o cargo do Discord.
  const papel = pessoa.papel === 'admin' ? 'admin' : 'moderador';
  return {
    titulo: `Tirar o papel de ${papel} de ${nome}?`,
    texto: pessoa.membro
      ? `${nome} volta a ser membro e continua publicando pelo cargo do clã.`
      : `${nome} não tem o cargo do clã e volta a ser usuário comum: lê o blog, mas não publica.`,
    botao: 'Sim, tirar o papel',
    estilo: 'destructive',
  };
}

// As 6 frases de resultado (mensagem `role="status"` acima da lista). `antes` é a pessoa antes da mudança.
export function mensagemResultado(acao: AcaoPainel, antes: Pick<Pessoa, 'nome' | 'papel'>): string {
  const { nome } = antes;
  if (acao.tipo === 'publicacao') {
    return acao.bloquear
      ? `A publicação de ${nome} foi bloqueada.`
      : `A publicação de ${nome} foi desbloqueada.`;
  }
  if (acao.para === 'admin') return `${nome} agora é admin.`;
  if (acao.para === 'moderator') {
    return antes.papel === 'admin'
      ? `${nome} agora é moderador, não mais admin.`
      : `${nome} agora é moderador.`;
  }
  const anterior = antes.papel === 'admin' ? 'admin' : 'moderador';
  return `${nome} não tem mais o papel de ${anterior}.`;
}

// A falha genérica da confirmação: também vale para salvar as insígnias e para a ressincronização que
// estoura o prazo (a rodada pode seguir na API; a linha de última conferência mostra o resultado real).
export const ERRO_GENERICO =
  'Não deu para salvar a mudança. Tente de novo; se continuar, a API pode estar acordando (leva até um minuto).';

// Erro da confirmação (`role="alert"`). O 401 não passa por aqui: vai para `/entrar`.
export function mensagemErro(
  status: number | undefined,
  codigo: string | undefined,
  nome: string,
): string {
  if (status === 409 && codigo === 'ultimo_admin') {
    return `Não deu: ${nome} é o único admin agora. Torne outra pessoa admin antes.`;
  }
  return ERRO_GENERICO;
}

// Defesa em profundidade das Server Actions (T-03-48): além da checagem nativa do Next, só a origem do
// SITE_URL muda papel. A API continua sendo quem autoriza.
export function origemPermitida(origem: string | null, siteUrl: URL): boolean {
  return origem !== null && origem === siteUrl.origin;
}

// ── Ressincronizar e insígnias (03-15) ──────────────────────────────────────────────────────────────────

export const MENSAGEM_INSIGNIAS_SALVAS = 'Insígnias salvas. Os perfis já mostram a escolha nova.';

export type EntradaSincronizacao =
  { ok: true; resultado: ResultadoSincronizacao } | { ok: false; status?: number; codigo?: string };

// `alerta`: a frase vai para um `role="alert"` (falha); as outras, para o `role="status"`.
export type MensagemSincronizacao = { texto: string; alerta: boolean };

function contagem(n: number, singular: string, plural: string): string {
  return `${n} ${n === 1 ? singular : plural}`;
}

// A frase do resultado do "Ressincronizar" (D-02, D-04). Falha do Discord nunca é "tudo certo": a rodada
// que não conferiu ninguém é um alerta, e a parcial diz quantas pessoas ficaram como estavam.
export function mensagemSincronizacao(entrada: EntradaSincronizacao): MensagemSincronizacao {
  if (entrada.ok) {
    const { status, total, conferidos, falhas, cargos } = entrada.resultado;
    if (status === 'falhou') {
      return {
        texto:
          'O Discord não respondeu. Ninguém ganhou nem perdeu permissão. Tente de novo em alguns minutos.',
        alerta: true,
      };
    }
    if (status === 'parcial') {
      return {
        texto: `Conferidos ${conferidos} de ${total} perfis. O Discord não respondeu para ${falhas}; essas pessoas ficaram como estavam.`,
        alerta: false,
      };
    }
    return {
      texto: `Pronto: ${contagem(conferidos, 'perfil', 'perfis')} e ${contagem(cargos, 'cargo', 'cargos')} conferidos com o Discord.`,
      alerta: false,
    };
  }
  if (entrada.status === 409 && entrada.codigo === 'sincronizacao_recente') {
    return {
      texto: 'Uma ressincronização acabou de rodar. Espere um minuto para pedir outra.',
      alerta: false,
    };
  }
  return { texto: ERRO_GENERICO, alerta: true };
}

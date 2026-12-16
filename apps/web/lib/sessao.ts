import { meResponseSchema, type MeResponse, type SessaoResponse } from '@blog/shared/auth';
import type { CallApiResult } from '@/lib/api';
import { TIPOS_AVISO, type TipoAviso } from '@/lib/aviso';
import type { ContaGuardada } from '@/lib/conta-cookie';

// Aviso de uso único que chega junto da sessão (D-23, D-24): independe do `estado`, porque "saiu" chega
// deslogado. `convite` é o link do servidor do clã, já validado no servidor (T-03-40).
export type AvisoWeb = { tipo: TipoAviso; convite: string | null };

// O cookie só escolhe um tipo de uma lista fechada; o texto vem do código (T-03-39).
export function tipoDeAviso(valor: string | undefined | null): TipoAviso | null {
  return TIPOS_AVISO.find((tipo) => tipo === valor) ?? null;
}

const PREFIXOS_CONVITE = ['https://discord.gg/', 'https://discord.com/invite/'];

// Só convites do próprio Discord viram link (T-03-40); qualquer outra coisa vira `null`.
export function conviteDoDiscord(valor: string | undefined | null): string | null {
  if (typeof valor !== 'string') return null;
  const url = valor.trim();
  const prefixo = PREFIXOS_CONVITE.find((p) => url.startsWith(p));
  if (!prefixo || url.length === prefixo.length || /[\s<>"'\\]/.test(url)) return null;
  try {
    return new URL(url).protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
}

// Estado da sessão que o header mostra (D-22, D-30). Só `confirmada: true` carrega papel: sem a
// confirmação da API o header mostra a pessoa, nunca uma permissão (T-03-35).
export type SessaoBase =
  | { estado: 'deslogado' }
  | { estado: 'logado'; confirmada: true; me: MeResponse }
  | {
      estado: 'logado';
      confirmada: false;
      nome: string;
      avatarUrl: string | null;
      handle: string | null;
    };

export type SessaoWeb = SessaoBase & { aviso?: AvisoWeb };

export type SessaoWebLogada = Exclude<SessaoWeb, { estado: 'deslogado' }>;

type Resultado = { success: true; data: SessaoWeb } | { success: false };
type ResultadoBase = { success: true; data: SessaoBase } | { success: false };

function textoOuNulo(valor: unknown): string | null {
  return typeof valor === 'string' ? valor : null;
}

// O web não depende do zod direto (mesma razão do `SchemaDe` em `lib/api.ts`): o schema da sessão do
// web é este objeto com `safeParse`/`parse`, e a parte da API (`me`) é validada pelo schema do shared.
function lerBase(valor: unknown): ResultadoBase {
  if (typeof valor !== 'object' || valor === null) return { success: false };
  const v = valor as Record<string, unknown>;
  if (v.estado === 'deslogado') return { success: true, data: { estado: 'deslogado' } };
  if (v.estado !== 'logado') return { success: false };
  if (v.confirmada === true) {
    const me = meResponseSchema.safeParse(v.me);
    return me.success
      ? { success: true, data: { estado: 'logado', confirmada: true, me: me.data } }
      : { success: false };
  }
  if (v.confirmada === false && typeof v.nome === 'string' && v.nome.length > 0) {
    return {
      success: true,
      data: {
        estado: 'logado',
        confirmada: false,
        nome: v.nome,
        avatarUrl: textoOuNulo(v.avatarUrl),
        handle: textoOuNulo(v.handle),
      },
    };
  }
  return { success: false };
}

function lerAviso(valor: unknown): AvisoWeb | undefined {
  if (typeof valor !== 'object' || valor === null) return undefined;
  const { tipo, convite } = valor as Record<string, unknown>;
  const lido = typeof tipo === 'string' ? tipoDeAviso(tipo) : null;
  if (!lido) return undefined;
  return { tipo: lido, convite: typeof convite === 'string' ? conviteDoDiscord(convite) : null };
}

export const sessaoWebSchema = {
  safeParse(valor: unknown): Resultado {
    const base = lerBase(valor);
    if (!base.success) return base;
    const aviso = lerAviso((valor as Record<string, unknown>).aviso);
    return { success: true, data: aviso ? { ...base.data, aviso } : base.data };
  },
  parse(valor: unknown): SessaoWeb {
    const r = sessaoWebSchema.safeParse(valor);
    if (!r.success) throw new Error('sessão do web inválida');
    return r.data;
  },
};

// Leitura de `GET /api/sessao` no navegador (D-22): uma promessa por carregamento da página, dividida por todos
// os componentes de conta. Só o sucesso fica guardado. Erro de rede, resposta que não é 2xx, corpo que não é
// JSON ou fora do contrato devolve `null` ("não deu para ler", e não "deslogado": D-30) e a próxima leitura
// tenta de novo (WR-11).
export function criarCarregadorSessao(fetchImpl: typeof fetch): () => Promise<SessaoWeb | null> {
  let promessa: Promise<SessaoWeb | null> | null = null;
  return () => {
    promessa ??= (async () => {
      try {
        const resposta = await fetchImpl('/api/sessao', { cache: 'no-store' });
        if (!resposta.ok) throw new Error('sessao');
        const lido = sessaoWebSchema.safeParse((await resposta.json()) as unknown);
        if (!lido.success) throw new Error('sessao');
        return lido.data;
      } catch {
        promessa = null;
        return null;
      }
    })();
    return promessa;
  };
}

export type ResolverSessaoEntrada = {
  // Resultado de `sessaoVerificada()`: `null` quando não há sessão válida.
  sessao: { sub: string; token: string } | null;
  buscarMe: (token: string) => Promise<CallApiResult<MeResponse>>;
  conferir: (token: string) => Promise<CallApiResult<SessaoResponse>>;
  // Conta do cookie `nl_conta`, já decodificada (só serve ao D-30).
  conta: ContaGuardada | null;
};

function naoConfirmada(conta: ContaGuardada | null): SessaoWeb {
  return {
    estado: 'logado',
    confirmada: false,
    nome: conta?.nome ?? 'Sua conta',
    avatarUrl: conta?.avatarUrl ?? null,
    handle: conta?.handle ?? null,
  };
}

// Decide o estado do header. Papel só sai de um `GET /me` confirmado (ou do `POST /me/sessao` que cria o
// perfil quando a API diz `sem_perfil`); API lenta, fora do ar ou com erro de servidor com sessão válida
// vira "logado não confirmado" com o nome e o avatar do `nl_conta` (D-30). 401 da API é deslogado.
export async function resolverSessao({
  sessao,
  buscarMe,
  conferir,
  conta,
}: ResolverSessaoEntrada): Promise<SessaoWeb> {
  if (!sessao) return { estado: 'deslogado' };
  const me = await buscarMe(sessao.token);
  if (me.ok) return { estado: 'logado', confirmada: true, me: me.dados };
  if (me.motivo === 'http' && me.status === 401) return { estado: 'deslogado' };
  if (me.motivo === 'http' && me.status === 404 && me.codigo === 'sem_perfil') {
    const criado = await conferir(sessao.token);
    if (criado.ok) {
      const confirmado = meResponseSchema.safeParse(criado.dados);
      if (confirmado.success) {
        return { estado: 'logado', confirmada: true, me: confirmado.data };
      }
    }
  }
  return naoConfirmada(conta);
}

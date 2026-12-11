import { erroApiSchema, sessaoResponseSchema, type SessaoResponse } from '@blog/shared/auth';
import { statusResponseSchema, type StatusResponse } from '@blog/shared/status';

export type StatusFailureReason = 'config' | 'timeout' | 'network' | 'http' | 'invalid';

export type StatusResult =
  { ok: true; data: StatusResponse } | { ok: false; reason: StatusFailureReason };

export interface GetStatusDeps {
  fetchImpl?: typeof fetch;
  baseUrl?: string;
  timeoutMs?: number;
}

function isTimeout(error: unknown): boolean {
  return error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError');
}

// Busca o /status da API no servidor do Next (BFF). Nunca lança: qualquer falha vira
// `{ ok: false, reason }` para a página degradar (D-03) em vez de responder 500.
// A URL da API vem de API_URL (sem o prefixo de variável pública), então não vai para o bundle do navegador.
export async function getStatus(
  detail: 'basic' | 'full' = 'basic',
  deps: GetStatusDeps = {},
): Promise<StatusResult> {
  const fetchImpl = deps.fetchImpl ?? fetch;
  const baseUrl = 'baseUrl' in deps ? deps.baseUrl : process.env.API_URL;
  const timeoutMs = deps.timeoutMs ?? 5000;

  if (!baseUrl) {
    return { ok: false, reason: 'config' };
  }

  // O sinal é repassado ao fetch, mas a corrida abaixo garante o prazo mesmo se a
  // implementação de fetch ignorar o sinal (D-03: a página nunca espera a Render acordar).
  const signal = AbortSignal.timeout(timeoutMs);
  const deadline = new Promise<never>((_, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
  });
  deadline.catch(() => undefined); // evita rejeição não tratada quando o prazo vence depois da resposta

  let response: Response;
  try {
    response = await Promise.race([
      fetchImpl(`${baseUrl}/status?detail=${detail}`, {
        signal,
        cache: 'no-store',
        headers: { accept: 'application/json' },
      }),
      deadline,
    ]);
  } catch (error) {
    return { ok: false, reason: isTimeout(error) ? 'timeout' : 'network' };
  }

  if (!response.ok) {
    return { ok: false, reason: 'http' };
  }

  let body: unknown;
  try {
    body = await Promise.race([response.json(), deadline]);
  } catch (error) {
    return { ok: false, reason: isTimeout(error) ? 'timeout' : 'invalid' };
  }

  const parsed = statusResponseSchema.safeParse(body);
  if (!parsed.success) {
    return { ok: false, reason: 'invalid' };
  }
  return { ok: true, data: parsed.data };
}

// O web não depende do zod direto: basta o formato do `safeParse` dos schemas de `@blog/shared`.
export interface SchemaDe<T> {
  safeParse(valor: unknown): { success: true; data: T } | { success: false };
}

export type CallApiMotivo = 'config' | 'prazo' | 'rede' | 'http' | 'invalido';

export type CallApiResult<T> =
  | { ok: true; status: number; dados: T }
  | { ok: false; motivo: CallApiMotivo; status?: number; codigo?: string };

export interface CallApiOptions<T> {
  metodo?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  token?: string;
  corpo?: unknown;
  schema: SchemaDe<T>;
  prazoMs?: number;
  fetchImpl?: typeof fetch;
  baseUrl?: string;
}

// Chamada do servidor do Next à API com o token da sessão (BFF). Mesma corrida de prazo do `getStatus`;
// nunca lança: qualquer falha vira `{ ok: false, motivo }`. Em respostas de erro lê o `codigo` estável.
export async function callApi<T>(
  caminho: string,
  opcoes: CallApiOptions<T>,
): Promise<CallApiResult<T>> {
  const fetchImpl = opcoes.fetchImpl ?? fetch;
  const baseUrl = 'baseUrl' in opcoes ? opcoes.baseUrl : process.env.API_URL;
  if (!baseUrl) return { ok: false, motivo: 'config' };

  const signal = AbortSignal.timeout(opcoes.prazoMs ?? 5000);
  const deadline = new Promise<never>((_, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
  });
  deadline.catch(() => undefined);

  const headers: Record<string, string> = { accept: 'application/json' };
  if (opcoes.token) headers.authorization = `Bearer ${opcoes.token}`;
  const temCorpo = opcoes.corpo !== undefined;
  if (temCorpo) headers['content-type'] = 'application/json';

  let response: Response;
  try {
    response = await Promise.race([
      fetchImpl(`${baseUrl}${caminho}`, {
        method: opcoes.metodo ?? 'GET',
        signal,
        cache: 'no-store',
        headers,
        body: temCorpo ? JSON.stringify(opcoes.corpo) : undefined,
      }),
      deadline,
    ]);
  } catch (error) {
    return { ok: false, motivo: isTimeout(error) ? 'prazo' : 'rede' };
  }

  let body: unknown;
  try {
    body = await Promise.race([response.json(), deadline]);
  } catch (error) {
    if (isTimeout(error)) return { ok: false, motivo: 'prazo' };
    body = undefined;
  }

  if (!response.ok) {
    const erro = erroApiSchema.safeParse(body);
    return {
      ok: false,
      motivo: 'http',
      status: response.status,
      ...(erro.success ? { codigo: erro.data.codigo } : {}),
    };
  }
  const parsed = opcoes.schema.safeParse(body);
  if (!parsed.success) return { ok: false, motivo: 'invalido', status: response.status };
  return { ok: true, status: response.status, dados: parsed.data };
}

// POST /me/sessao: cria ou atualiza o perfil e confere o cargo no Discord (03-06).
export function conferirSessaoNaApi(
  token: string,
  prazoMs: number,
): Promise<CallApiResult<SessaoResponse>> {
  return callApi('/me/sessao', {
    metodo: 'POST',
    token,
    schema: sessaoResponseSchema,
    prazoMs,
  });
}

import type { SessaoResponse } from '@blog/shared/auth';
import type { CallApiResult } from './api';

// Aviso de uso único do login (D-04, D-24): o callback grava o cookie e o 03-11 mostra e apaga.
export const AVISO_COOKIE = 'nl_aviso';

export const TIPOS_AVISO = [
  'membro',
  'papel-admin',
  'papel-moderador',
  'nao-membro',
  'discord-fora',
  'saiu',
  'rebaixou',
] as const;

export type TipoAviso = (typeof TIPOS_AVISO)[number];

// Qual aviso a resposta de `POST /me/sessao` pede. `discord-fora` vence `nao-membro` (a conferência nunca
// deu certo, então não dá para afirmar que a pessoa é comum); quem continua comum recebe `nao-membro` em
// todo login (resposta A3 da UI-SPEC); membro e papel só avisam no primeiro login.
export function avisoDoLogin(r: SessaoResponse): TipoAviso | null {
  if (r.conferencia === 'nunca') return 'discord-fora';
  if (r.primeiroLogin) {
    if (r.papel === 'admin') return 'papel-admin';
    if (r.papel === 'moderator') return 'papel-moderador';
    if (r.membro) return 'membro';
  }
  if (!r.membro && r.papel === 'none') return 'nao-membro';
  return null;
}

export type DesfechoLogin =
  { tipo: 'ok' } | { tipo: 'erro'; erro: 'falha' | 'limite'; sair: true } | { tipo: 'conferindo' };

// Destino do login a partir da resposta da API (callback e `/api/sessao/conferir`): recusa (401, 403, 409)
// e limite (429) encerram a sessão local; API lenta, fora ou sem configuração segue para a espera.
export function desfechoDoLogin(resultado: CallApiResult<SessaoResponse>): DesfechoLogin {
  if (resultado.ok) return { tipo: 'ok' };
  if (resultado.motivo === 'http') {
    const { status } = resultado;
    if (status === 401 || status === 403 || status === 409) {
      return { tipo: 'erro', erro: 'falha', sair: true };
    }
    if (status === 429) return { tipo: 'erro', erro: 'limite', sair: true };
  }
  if (resultado.motivo === 'invalido') return { tipo: 'erro', erro: 'falha', sair: true };
  return { tipo: 'conferindo' };
}

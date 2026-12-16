import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { Papel } from '@blog/shared/auth';
import { podePublicar } from '@blog/shared/auth';
import { avatarUrl } from '@blog/shared/perfil';
import {
  POR_PAGINA,
  type EntradaHistorico,
  type HistoricoResponse,
  type Pessoa,
  type PessoasQuery,
  type PessoasResponse,
  type Publicacao,
  type ResultadoMudanca,
} from '@blog/shared/papeis';
import { APP_ENV, type AppEnv } from '../config/env.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

interface LinhaPerfil {
  id: string;
  discordId: string;
  handle: string;
  displayName: string;
  avatarGuildHash: string | null;
  avatarUserHash: string | null;
  role: string;
  clanMember: boolean;
  publishBlocked: boolean;
  lastCheckedAt: Date | null;
  lastCheckFailedAt: Date | null;
}

@Injectable()
export class PapeisService {
  constructor(
    @Inject(APP_ENV) private readonly env: AppEnv,
    @Optional() private readonly prisma?: PrismaService,
  ) {}

  private banco(): PrismaService {
    if (this.prisma === undefined) throw new ServiceUnavailableException();
    return this.prisma;
  }

  private paraPessoa(p: LinhaPerfil): Pessoa {
    const role = p.role as Papel;
    const pode = podePublicar({ role, clanMember: p.clanMember, publishBlocked: p.publishBlocked });
    let publicacao: Publicacao = pode ? 'liberada' : 'sem_permissao';
    if (p.publishBlocked && role === 'none') publicacao = 'bloqueada';
    return {
      id: p.id,
      handle: p.handle,
      nome: p.displayName,
      avatarUrl: avatarUrl({
        discordId: p.discordId,
        guildId: this.env.DISCORD_GUILD_ID ?? '',
        avatarServidor: p.avatarGuildHash,
        avatarGlobal: p.avatarUserHash,
      }),
      papel: role,
      membro: p.clanMember,
      conferido: p.lastCheckedAt !== null,
      publicacao,
      ultimaConferencia: p.lastCheckedAt?.toISOString() ?? null,
      ultimaFalhou:
        p.lastCheckFailedAt !== null &&
        (p.lastCheckedAt === null || p.lastCheckFailedAt > p.lastCheckedAt),
    };
  }

  // D-12: lista paginada com busca e filtro. Tudo parametrizado; os curingas do ILIKE do termo
  // são escapados para `%` e `_` valerem como texto comum (T-03-25).
  async listarPessoas(consulta: PessoasQuery): Promise<PessoasResponse> {
    const prisma = this.banco();
    const filtros: Prisma.Sql[] = [];
    if (consulta.q !== undefined && consulta.q !== '') {
      const padrao = `%${consulta.q.replace(/[\\%_]/g, (c: string) => `\\${c}`)}%`;
      filtros.push(
        Prisma.sql`(display_name ILIKE ${padrao} ESCAPE '\\' OR handle ILIKE ${padrao} ESCAPE '\\')`,
      );
    }
    const porPapel: Record<string, Prisma.Sql | undefined> = {
      admin: Prisma.sql`role = 'admin'`,
      moderator: Prisma.sql`role = 'moderator'`,
      membro: Prisma.sql`role = 'none' AND clan_member`,
      comum: Prisma.sql`role = 'none' AND NOT clan_member`,
      bloqueada: Prisma.sql`role = 'none' AND publish_blocked`,
    };
    const filtroPapel = porPapel[consulta.papel];
    if (filtroPapel !== undefined) filtros.push(filtroPapel);
    const where =
      filtros.length === 0 ? Prisma.empty : Prisma.sql`WHERE ${Prisma.join(filtros, ' AND ')}`;
    const deslocamento = (consulta.pagina - 1) * POR_PAGINA;

    const [linhas, contagens, sync] = await Promise.all([
      prisma.$queryRaw<LinhaPerfil[]>`
        SELECT id, discord_id AS "discordId", handle, display_name AS "displayName",
               avatar_guild_hash AS "avatarGuildHash", avatar_user_hash AS "avatarUserHash",
               role, clan_member AS "clanMember", publish_blocked AS "publishBlocked",
               last_checked_at AS "lastCheckedAt", last_check_failed_at AS "lastCheckFailedAt"
          FROM profiles ${where}
         ORDER BY CASE role WHEN 'admin' THEN 0 WHEN 'moderator' THEN 1
                            ELSE CASE WHEN clan_member THEN 2 ELSE 3 END END,
                  lower(display_name), id
         LIMIT ${POR_PAGINA} OFFSET ${deslocamento}`,
      prisma.$queryRaw<{ total: bigint; filtrado: bigint }[]>`
        SELECT (SELECT count(*) FROM profiles) AS total,
               (SELECT count(*) FROM profiles ${where}) AS filtrado`,
      prisma.$queryRaw<{ ultima: Date | null }[]>`
        SELECT last_full_sync_at AS ultima FROM sync_state WHERE id = 1`,
    ]);
    const total = Number(contagens[0]?.total ?? 0);
    const totalFiltrado = Number(contagens[0]?.filtrado ?? 0);
    return {
      itens: linhas.map((p) => this.paraPessoa(p)),
      total,
      totalFiltrado,
      pagina: consulta.pagina,
      paginas: Math.max(1, Math.ceil(totalFiltrado / POR_PAGINA)),
      ultimaConferenciaGeral: sync[0]?.ultima?.toISOString() ?? null,
    };
  }

  // D-10/D-11: alvo travado, lock do último admin, UPDATE e histórico na mesma transação. O trigger
  // do banco é a segunda trava: se ele disparar (23514), a resposta é a mesma.
  async mudarPapel(atorId: string, alvoId: string, papel: Papel): Promise<ResultadoMudanca> {
    try {
      return await this.banco().$transaction(async (tx) => {
        // Ordem das travas em toda a API: linha do perfil primeiro, lock dos admins depois (é a ordem
        // do login com bootstrap e a do trigger do banco). Inverter isso dá deadlock (WR-08).
        const alvo = await this.travarAlvo(tx, alvoId);
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('identidade:admins'))`;
        await this.exigirAtorAdmin(tx, atorId);
        const rebaixouASiMesmo = atorId === alvoId && papel !== 'admin' && alvo.role === 'admin';
        if (alvo.role === papel) {
          return { pessoa: this.paraPessoa(alvo), rebaixouASiMesmo: false };
        }
        if (alvo.role === 'admin') {
          const admins = await tx.profile.count({ where: { role: 'admin' } });
          if (admins <= 1) throw new ConflictException({ codigo: 'ultimo_admin' });
        }
        const atualizado = await tx.profile.update({
          where: { id: alvoId },
          data: { role: papel },
        });
        await this.registrar(tx, atorId, alvoId, 'role', alvo.role, papel);
        return { pessoa: this.paraPessoa(atualizado), rebaixouASiMesmo };
      });
    } catch (error) {
      if (violouUltimoAdmin(error)) throw new ConflictException({ codigo: 'ultimo_admin' });
      throw error;
    }
  }

  // D-08: só quem não é moderador nem admin pode ter a publicação bloqueada.
  async definirBloqueio(
    atorId: string,
    alvoId: string,
    bloqueada: boolean,
  ): Promise<ResultadoMudanca> {
    return this.banco().$transaction(async (tx) => {
      const alvo = await this.travarAlvo(tx, alvoId);
      // Mesmo lock de quem rebaixa admins: a conferência do ator vale até o commit.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('identidade:admins'))`;
      await this.exigirAtorAdmin(tx, atorId);
      if (alvo.role !== 'none') throw new ConflictException({ codigo: 'bloqueio_indisponivel' });
      if (alvo.publishBlocked === bloqueada) {
        return { pessoa: this.paraPessoa(alvo), rebaixouASiMesmo: false };
      }
      const atualizado = await tx.profile.update({
        where: { id: alvoId },
        data: { publishBlocked: bloqueada },
      });
      await this.registrar(
        tx,
        atorId,
        alvoId,
        'publish_block',
        bloqueada ? 'liberada' : 'bloqueada',
        bloqueada ? 'bloqueada' : 'liberada',
      );
      return { pessoa: this.paraPessoa(atualizado), rebaixouASiMesmo: false };
    });
  }

  // D-11: mais recentes primeiro; 51 linhas para saber se há próxima página.
  async historico(pagina: number): Promise<HistoricoResponse> {
    const linhas = await this.banco().$queryRaw<LinhaHistorico[]>`
      SELECT rc.id, rc.occurred_at AS "quando", rc.actor_kind AS "actorKind", rc.kind,
             rc.from_value AS "de", rc.to_value AS "para",
             a.display_name AS "autorNome", a.handle AS "autorHandle",
             t.display_name AS "alvoNome", t.handle AS "alvoHandle", t.discord_id AS "discordId",
             t.avatar_guild_hash AS "avatarGuildHash", t.avatar_user_hash AS "avatarUserHash"
        FROM role_changes rc
        JOIN profiles t ON t.id = rc.target_profile_id
        LEFT JOIN profiles a ON a.id = rc.actor_profile_id
       ORDER BY rc.occurred_at DESC, rc.id DESC
       LIMIT ${POR_PAGINA + 1} OFFSET ${(pagina - 1) * POR_PAGINA}`;
    const itens: EntradaHistorico[] = linhas.slice(0, POR_PAGINA).map((l) => ({
      id: l.id,
      quando: l.quando.toISOString(),
      autor:
        l.actorKind === 'admin' && l.autorHandle !== null && l.autorNome !== null
          ? { tipo: 'pessoa', nome: l.autorNome, handle: l.autorHandle }
          : l.actorKind === 'bootstrap'
            ? { tipo: 'bootstrap' }
            : { tipo: 'discord_sync' },
      alvo: {
        nome: l.alvoNome,
        handle: l.alvoHandle,
        avatarUrl: avatarUrl({
          discordId: l.discordId,
          guildId: this.env.DISCORD_GUILD_ID ?? '',
          avatarServidor: l.avatarGuildHash,
          avatarGlobal: l.avatarUserHash,
        }),
      },
      tipo: l.kind as EntradaHistorico['tipo'],
      de: l.de,
      para: l.para,
    }));
    return { itens, pagina, temMais: linhas.length > POR_PAGINA };
  }

  // O RolesGuard leu o papel do ator numa requisição anterior à transação. Sob o lock dos admins,
  // confere de novo: quem foi rebaixado nesse intervalo não age em nome de admin (SEC-01).
  private async exigirAtorAdmin(tx: Prisma.TransactionClient, atorId: string): Promise<void> {
    const ator = await tx.profile.findUnique({ where: { id: atorId }, select: { role: true } });
    if (ator?.role !== 'admin') throw new ForbiddenException();
  }

  // `FOR NO KEY UPDATE` e não `FOR UPDATE`: o histórico referencia o ator por chave estrangeira, o que
  // pede `FOR KEY SHARE` na linha dele, e `FOR UPDATE` bloquearia isso quando o ator é alvo de outra
  // transação (dois admins se rebaixando), fechando um ciclo com o lock dos admins. As escritas
  // continuam serializadas, pois `FOR NO KEY UPDATE` conflita com ele mesmo e com o UPDATE.
  private async travarAlvo(tx: Prisma.TransactionClient, alvoId: string): Promise<LinhaPerfil> {
    const achados = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM profiles WHERE id = ${alvoId}::uuid FOR NO KEY UPDATE`;
    if (achados.length === 0) throw new NotFoundException({ codigo: 'nao_encontrado' });
    return tx.profile.findUniqueOrThrow({ where: { id: alvoId } });
  }

  private registrar(
    tx: Prisma.TransactionClient,
    atorId: string,
    alvoId: string,
    kind: 'role' | 'publish_block',
    de: string,
    para: string,
  ) {
    return tx.roleChange.create({
      data: {
        actorKind: 'admin',
        actorProfileId: atorId,
        targetProfileId: alvoId,
        kind,
        fromValue: de,
        toValue: para,
      },
    });
  }
}

interface LinhaHistorico {
  id: string;
  quando: Date;
  actorKind: string;
  kind: string;
  de: string | null;
  para: string;
  autorNome: string | null;
  autorHandle: string | null;
  alvoNome: string;
  alvoHandle: string;
  discordId: string;
  avatarGuildHash: string | null;
  avatarUserHash: string | null;
}

// O trigger profiles_guarda_ultimo_admin levanta 23514 com a mensagem `ultimo_admin`.
function violouUltimoAdmin(error: unknown): boolean {
  if (error === null || typeof error !== 'object') return false;
  const texto = JSON.stringify(error, Object.getOwnPropertyNames(error)) ?? '';
  return /ultimo_admin|23514/.test(texto);
}

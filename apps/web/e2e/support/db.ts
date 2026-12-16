import { Pool } from 'pg';

// Acesso direto ao banco `blog_e2e` como dono (03-03): só para preparar e conferir o estado de
// identidade nos E2E. A credencial é a do Postgres descartável de teste, sem relação com produção.
const URL_ADMIN =
  process.env.E2E_ADMIN_DATABASE_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54329/blog_e2e';

// O pool nasce no primeiro uso e renasce depois de `fecharBanco()`: vários specs de identidade rodam no
// mesmo worker, e cada um fecha o pool no seu `afterAll`.
let instancia: Pool | null = null;
function pool(): Pool {
  instancia ??= new Pool({ connectionString: URL_ADMIN, max: 2 });
  return instancia;
}

export type PerfilLinha = {
  id: string;
  auth_user_id: string;
  discord_id: string;
  handle: string;
  display_name: string;
  role: 'none' | 'moderator' | 'admin';
  clan_member: boolean;
  publish_blocked: boolean;
  discord_role_ids: string[];
  last_checked_at: Date | null;
  last_check_failed_at: Date | null;
};

// Deixa as cinco tabelas de identidade vazias (com a linha `sync_state` id 1 de volta, marcas nulas).
// Numa transação: o `ALTER TABLE ... DISABLE TRIGGER` é transacional, então se algo falhar os triggers
// continuam ligados. O reset precisa desligá-los porque o histórico é só de inserção e o último admin
// é protegido por trigger.
export async function resetIdentidade(): Promise<void> {
  const cliente = await pool().connect();
  try {
    await cliente.query('BEGIN');
    await cliente.query('ALTER TABLE profiles DISABLE TRIGGER USER');
    await cliente.query('ALTER TABLE role_changes DISABLE TRIGGER USER');
    await cliente.query('TRUNCATE role_changes, profile_handles, profiles, discord_roles');
    await cliente.query(
      `UPDATE sync_state SET last_full_sync_at = NULL, last_full_sync_started_at = NULL,
         last_full_sync_ended_at = NULL, last_roles_sync_at = NULL`,
    );
    await cliente.query('ALTER TABLE profiles ENABLE TRIGGER USER');
    await cliente.query('ALTER TABLE role_changes ENABLE TRIGGER USER');
    await cliente.query('COMMIT');
  } catch (erro) {
    await cliente.query('ROLLBACK');
    throw erro;
  } finally {
    cliente.release();
  }
}

// Promove (criando o perfil se preciso) o dono do ID do Discord a admin, sem passar pela API.
export async function tornarAdmin(discordId: string): Promise<void> {
  await pool().query(
    `INSERT INTO profiles (auth_user_id, discord_id, handle, display_name, role)
     VALUES (gen_random_uuid(), $1, $2, $3, 'admin')
     ON CONFLICT (discord_id) DO UPDATE SET role = 'admin'`,
    [discordId, `u${discordId}`, `Admin ${discordId}`],
  );
}

// Muda o papel direto no banco (como dono), sem passar pela API: o trigger do último admin continua valendo.
// Serve para montar o estado do cenário e para simular uma corrida (outro admin mudando por fora).
export async function definirPapel(
  discordId: string,
  papel: 'none' | 'moderator' | 'admin',
): Promise<void> {
  await pool().query('UPDATE profiles SET role = $2 WHERE discord_id = $1', [discordId, papel]);
}

export type PessoaCriada = { discordId: string; handle: string; nome: string };

// Cada chamada pega uma faixa nova de IDs do Discord (17 a 20 dígitos, únicos): vale para várias chamadas no mesmo teste.
let proximaFaixa = 700_000_000_000_000_000n;

export type OpcoesPessoas = {
  // Minúsculas, dígitos, `_` e `.` (o `handle` vira `<prefixo>001`, até 32 caracteres no total).
  prefixo?: string;
  // Nome exibido de todas as pessoas criadas; sem ele, "<Prefixo> 01", "<Prefixo> 02"…
  nome?: string;
  membro?: boolean;
  bloqueada?: boolean;
  // Já conferida pelo bot (padrão) ou "Ainda não conferido".
  conferida?: boolean;
  // A última tentativa de conferência falhou (depois da última que deu certo).
  ultimaFalhou?: boolean;
};

// Insere `n` perfis direto no banco (papel `none`), sem login: para lotar a lista de pessoas do painel (03-24).
export async function criarPessoas(n: number, opcoes: OpcoesPessoas = {}): Promise<PessoaCriada[]> {
  const { prefixo = 'pessoa', nome, membro = false, bloqueada = false } = opcoes;
  const { conferida = true, ultimaFalhou = false } = opcoes;
  if (!/^[a-z0-9_.]{1,29}$/.test(prefixo)) throw new Error(`prefixo inválido: ${prefixo}`);
  if (n < 1 || n > 999) throw new Error('n deve ficar entre 1 e 999');
  const base = proximaFaixa;
  proximaFaixa += 1000n;
  const { rows } = await pool().query<{ discord_id: string; handle: string; display_name: string }>(
    `INSERT INTO profiles (auth_user_id, discord_id, handle, display_name, clan_member, publish_blocked,
                           last_checked_at, last_check_failed_at)
     SELECT gen_random_uuid(), ($1::bigint + g)::text, $2::text || lpad(g::text, 3, '0'),
            COALESCE($3::text, initcap($2::text) || ' ' || lpad(g::text, 2, '0')), $4::boolean, $5::boolean,
            CASE WHEN $6::boolean THEN now() - interval '2 hours' END,
            CASE WHEN $7::boolean THEN now() - interval '1 hour' END
       FROM generate_series(1, $8::int) g
     RETURNING discord_id, handle, display_name`,
    [base.toString(), prefixo, nome ?? null, membro, bloqueada, conferida, ultimaFalhou, n],
  );
  return rows.map((r) => ({ discordId: r.discord_id, handle: r.handle, nome: r.display_name }));
}

export async function perfilPorDiscordId(discordId: string): Promise<PerfilLinha | null> {
  const { rows } = await pool().query<PerfilLinha>('SELECT * FROM profiles WHERE discord_id = $1', [
    discordId,
  ]);
  return rows[0] ?? null;
}

// Histórico de mudanças do perfil (mais antigo primeiro).
export async function historicoDe(discordId: string) {
  const { rows } = await pool().query<{
    kind: string;
    actor_kind: string;
    from_value: string | null;
    to_value: string;
    occurred_at: Date;
  }>(
    `SELECT rc.kind, rc.actor_kind, rc.from_value, rc.to_value, rc.occurred_at
       FROM role_changes rc JOIN profiles p ON p.id = rc.target_profile_id
      WHERE p.discord_id = $1 ORDER BY rc.occurred_at, rc.id`,
    [discordId],
  );
  return rows;
}

// Apaga todo o histórico de papéis (só para o cenário "histórico vazio"): o histórico é só de inserção por
// trigger, então, como em `resetIdentidade`, os triggers são desligados dentro da transação.
export async function limparHistorico(): Promise<void> {
  const cliente = await pool().connect();
  try {
    await cliente.query('BEGIN');
    await cliente.query('ALTER TABLE role_changes DISABLE TRIGGER USER');
    await cliente.query('DELETE FROM role_changes');
    await cliente.query('ALTER TABLE role_changes ENABLE TRIGGER USER');
    await cliente.query('COMMIT');
  } catch (erro) {
    await cliente.query('ROLLBACK');
    throw erro;
  } finally {
    cliente.release();
  }
}

// Insere `n` linhas de histórico (`membership`, autor `discord_sync`) para o perfil, todas mais antigas que o
// momento atual e uma por minuto: para lotar a aba Histórico e testar o "Ver mais antigas" (03-15). Como dono do
// banco: o histórico é só de inserção, e inserir é o que ele permite.
export async function criarHistorico(discordId: string, n: number): Promise<void> {
  await pool().query(
    `INSERT INTO role_changes (occurred_at, actor_kind, target_profile_id, kind, from_value, to_value)
     SELECT now() - make_interval(mins => g), 'discord_sync', p.id, 'membership', 'none', 'member'
       FROM profiles p CROSS JOIN generate_series(1, $2::int) g
      WHERE p.discord_id = $1`,
    [discordId, n],
  );
}

export type CargoNoBanco = {
  id: string;
  nome: string;
  cor: number;
  posicao: number;
  visivel: boolean;
  gerenciado?: boolean;
};

// Grava o cache dos cargos do servidor (`discord_roles`) como a rodada de sincronização faria: o E2E
// roda com DISCORD_SYNC_ENABLED=false, então a tabela só se enche por aqui.
export async function gravarCargosNoBanco(cargos: CargoNoBanco[]): Promise<void> {
  for (const c of cargos) {
    await pool().query(
      `INSERT INTO discord_roles (id, name, color_primary, position, managed, show_badge)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, color_primary = EXCLUDED.color_primary,
         position = EXCLUDED.position, managed = EXCLUDED.managed, show_badge = EXCLUDED.show_badge`,
      [c.id, c.nome, c.cor, c.posicao, c.gerenciado ?? false, c.visivel],
    );
  }
}

export async function fecharBanco(): Promise<void> {
  const aberto = instancia;
  instancia = null;
  await aberto?.end();
}

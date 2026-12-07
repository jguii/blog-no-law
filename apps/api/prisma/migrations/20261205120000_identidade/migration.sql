-- Contexto Identidade (fase 3): perfis, handles aposentados, cargos do Discord, histórico de papéis
-- e estado da conferência geral. Roda com a credencial `postgres` (migrations), como a baseline.
--
-- Regras que o próprio banco garante (o código da API só as usa):
--   * toda tabela nasce com RLS, sem nenhum acesso para anon, authenticated e service_role (T-03-05);
--   * `app_api` recebe só os grants mínimos, com uma policy por comando concedido;
--   * `role_changes` é só de inserção, até para o dono das tabelas (D-11, T-03-06);
--   * sempre sobra pelo menos um admin, inclusive sob concorrência (D-10, T-03-07);
--   * `profiles.discord_id` e `profiles.auth_user_id` não mudam depois de criados (T-03-08);
--   * nenhuma tabela guarda e-mail (D-27). Snowflakes do Discord são `text`.

-- Perfil do membro. `auth_user_id` aponta para auth.users do Supabase sem FK: o schema `auth` não
-- é nosso e o perfil nasce no primeiro login, dentro da API (não por trigger no auth.users).
CREATE TABLE profiles (
  id                    uuid        NOT NULL DEFAULT gen_random_uuid(),
  auth_user_id          uuid        NOT NULL,
  discord_id            text        NOT NULL,
  handle                text        NOT NULL,
  display_name          text        NOT NULL,
  avatar_guild_hash     text,
  avatar_user_hash      text,
  role                  text        NOT NULL DEFAULT 'none',
  clan_member           boolean     NOT NULL DEFAULT false,
  publish_blocked       boolean     NOT NULL DEFAULT false,
  discord_role_ids      text[]      NOT NULL DEFAULT ARRAY[]::text[],
  last_checked_at       timestamptz,
  last_check_failed_at  timestamptz,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT profiles_pkey PRIMARY KEY (id),
  CONSTRAINT profiles_discord_id_check   CHECK (discord_id ~ '^[0-9]{17,20}$'),
  CONSTRAINT profiles_handle_check       CHECK (handle ~ '^[a-z0-9_.]{2,32}$'),
  CONSTRAINT profiles_display_name_check CHECK (char_length(display_name) BETWEEN 1 AND 100),
  CONSTRAINT profiles_role_check         CHECK (role IN ('none', 'moderator', 'admin'))
);
CREATE UNIQUE INDEX profiles_auth_user_id_key ON profiles (auth_user_id);
CREATE UNIQUE INDEX profiles_discord_id_key ON profiles (discord_id);
CREATE UNIQUE INDEX profiles_handle_key ON profiles (handle);
CREATE INDEX profiles_role_idx ON profiles (role);

-- Handles antigos: viram links públicos que redirecionam para o perfil atual (D-20).
CREATE TABLE profile_handles (
  handle      text        NOT NULL,
  profile_id  uuid        NOT NULL,
  retired_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT profile_handles_pkey PRIMARY KEY (handle),
  CONSTRAINT profile_handles_handle_check CHECK (handle ~ '^[a-z0-9_.]{2,32}$'),
  CONSTRAINT profile_handles_profile_id_fkey FOREIGN KEY (profile_id)
    REFERENCES profiles (id) ON DELETE RESTRICT ON UPDATE RESTRICT
);

-- Cache dos cargos do servidor do Discord. Cargo novo nasce oculto (D-15).
CREATE TABLE discord_roles (
  id             text        NOT NULL,
  name           text        NOT NULL,
  color_primary  integer     NOT NULL DEFAULT 0,
  position       integer     NOT NULL,
  managed        boolean     NOT NULL DEFAULT false,
  show_badge     boolean     NOT NULL DEFAULT false,
  updated_at     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT discord_roles_pkey PRIMARY KEY (id),
  CONSTRAINT discord_roles_id_check CHECK (id ~ '^[0-9]{17,20}$')
);

-- Histórico de mudanças de papel, bloqueio e pertencimento. Só de inserção (D-11).
CREATE TABLE role_changes (
  id                 uuid        NOT NULL DEFAULT gen_random_uuid(),
  occurred_at        timestamptz NOT NULL DEFAULT now(),
  actor_profile_id   uuid,
  actor_kind         text        NOT NULL,
  target_profile_id  uuid        NOT NULL,
  kind               text        NOT NULL,
  from_value         text,
  to_value           text        NOT NULL,
  CONSTRAINT role_changes_pkey PRIMARY KEY (id),
  CONSTRAINT role_changes_actor_kind_check CHECK (actor_kind IN ('admin', 'bootstrap', 'discord_sync')),
  CONSTRAINT role_changes_kind_check CHECK (kind IN ('role', 'publish_block', 'membership')),
  CONSTRAINT role_changes_admin_exige_ator_check CHECK (actor_kind <> 'admin' OR actor_profile_id IS NOT NULL),
  CONSTRAINT role_changes_actor_profile_id_fkey FOREIGN KEY (actor_profile_id)
    REFERENCES profiles (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT role_changes_target_profile_id_fkey FOREIGN KEY (target_profile_id)
    REFERENCES profiles (id) ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE INDEX role_changes_occurred_at_idx ON role_changes (occurred_at DESC);
CREATE INDEX role_changes_target_profile_id_idx ON role_changes (target_profile_id);

-- Linha única com as marcas da conferência geral. A trava contra execuções simultâneas é um UPDATE
-- atômico nestas colunas (03-08), não um advisory lock de sessão (o pool pode trocar de conexão).
CREATE TABLE sync_state (
  id                         smallint    NOT NULL DEFAULT 1,
  last_full_sync_at          timestamptz,
  last_full_sync_started_at  timestamptz,
  last_full_sync_ended_at    timestamptz,
  last_roles_sync_at         timestamptz,
  CONSTRAINT sync_state_pkey PRIMARY KEY (id),
  CONSTRAINT sync_state_id_check CHECK (id = 1)
);
INSERT INTO sync_state (id) VALUES (1);

-- RLS + REVOKE + grants mínimos ao app_api, uma policy por comando concedido.
-- O `REVOKE ALL` cobre os papéis do Supabase; o app_api não herda nada de PUBLIC em tabelas.
ALTER TABLE profiles        ENABLE ROW LEVEL SECURITY;
ALTER TABLE profile_handles ENABLE ROW LEVEL SECURITY;
ALTER TABLE discord_roles   ENABLE ROW LEVEL SECURITY;
ALTER TABLE role_changes    ENABLE ROW LEVEL SECURITY;
ALTER TABLE sync_state      ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON profiles, profile_handles, discord_roles, role_changes, sync_state
  FROM anon, authenticated, service_role;

-- profiles: sem UPDATE em auth_user_id e discord_id (a identidade do membro não muda) e sem DELETE.
GRANT SELECT, INSERT ON profiles TO app_api;
GRANT UPDATE (handle, display_name, avatar_guild_hash, avatar_user_hash, role, clan_member,
              publish_blocked, discord_role_ids, last_checked_at, last_check_failed_at, updated_at)
  ON profiles TO app_api;
CREATE POLICY profiles_app_api_select ON profiles FOR SELECT TO app_api USING (true);
CREATE POLICY profiles_app_api_insert ON profiles FOR INSERT TO app_api WITH CHECK (true);
CREATE POLICY profiles_app_api_update ON profiles FOR UPDATE TO app_api USING (true) WITH CHECK (true);

GRANT SELECT, INSERT ON profile_handles TO app_api;
GRANT UPDATE (profile_id, retired_at) ON profile_handles TO app_api;
CREATE POLICY profile_handles_app_api_select ON profile_handles FOR SELECT TO app_api USING (true);
CREATE POLICY profile_handles_app_api_insert ON profile_handles FOR INSERT TO app_api WITH CHECK (true);
CREATE POLICY profile_handles_app_api_update ON profile_handles FOR UPDATE TO app_api USING (true) WITH CHECK (true);

GRANT SELECT, INSERT, DELETE ON discord_roles TO app_api;
GRANT UPDATE (name, color_primary, position, managed, show_badge, updated_at) ON discord_roles TO app_api;
CREATE POLICY discord_roles_app_api_select ON discord_roles FOR SELECT TO app_api USING (true);
CREATE POLICY discord_roles_app_api_insert ON discord_roles FOR INSERT TO app_api WITH CHECK (true);
CREATE POLICY discord_roles_app_api_update ON discord_roles FOR UPDATE TO app_api USING (true) WITH CHECK (true);
CREATE POLICY discord_roles_app_api_delete ON discord_roles FOR DELETE TO app_api USING (true);

-- role_changes: só SELECT e INSERT. UPDATE, DELETE e TRUNCATE nunca são concedidos (e os triggers
-- abaixo recusam até para o dono).
GRANT SELECT, INSERT ON role_changes TO app_api;
CREATE POLICY role_changes_app_api_select ON role_changes FOR SELECT TO app_api USING (true);
CREATE POLICY role_changes_app_api_insert ON role_changes FOR INSERT TO app_api WITH CHECK (true);

GRANT SELECT ON sync_state TO app_api;
GRANT UPDATE (last_full_sync_at, last_full_sync_started_at, last_full_sync_ended_at, last_roles_sync_at)
  ON sync_state TO app_api;
CREATE POLICY sync_state_app_api_select ON sync_state FOR SELECT TO app_api USING (true);
CREATE POLICY sync_state_app_api_update ON sync_state FOR UPDATE TO app_api USING (true) WITH CHECK (true);

-- Último admin (AUTH-05, D-10). O lock transacional serializa quem rebaixa ou apaga admins: a segunda
-- transação só segue depois do COMMIT da primeira e, em READ COMMITTED, o SELECT abaixo enxerga o
-- resultado já confirmado. O serviço do 03-07 toma o mesmo lock (`identidade:admins`).
-- As funções nascem sem EXECUTE para ninguém além do dono (migration revoke_function_execute); o
-- Postgres confere o EXECUTE na criação do trigger, não no disparo, então não há GRANT EXECUTE.
CREATE FUNCTION profiles_guarda_ultimo_admin() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.role = 'admin' AND (TG_OP = 'DELETE' OR NEW.role <> 'admin') THEN
    PERFORM pg_advisory_xact_lock(hashtext('identidade:admins'));
    IF NOT EXISTS (SELECT 1 FROM profiles WHERE role = 'admin' AND id <> OLD.id) THEN
      RAISE EXCEPTION 'ultimo_admin' USING ERRCODE = '23514';
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER profiles_guarda_ultimo_admin
  BEFORE UPDATE OF role OR DELETE ON profiles
  FOR EACH ROW EXECUTE FUNCTION profiles_guarda_ultimo_admin();

-- Histórico só de inserção (D-11): vale também para o dono das tabelas.
CREATE FUNCTION role_changes_somente_insercao() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'role_changes_somente_insercao';
END;
$$;

CREATE TRIGGER role_changes_somente_insercao_linha
  BEFORE UPDATE OR DELETE ON role_changes
  FOR EACH ROW EXECUTE FUNCTION role_changes_somente_insercao();

CREATE TRIGGER role_changes_somente_insercao_truncate
  BEFORE TRUNCATE ON role_changes
  FOR EACH STATEMENT EXECUTE FUNCTION role_changes_somente_insercao();

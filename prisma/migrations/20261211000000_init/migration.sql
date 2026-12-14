-- Séjoura · M1 : identité, accès, journal d'audit chaîné.
-- Exécuté avec le rôle de migration. Le schéma courant (search_path) est `sejoura`.

CREATE SCHEMA IF NOT EXISTS sejoura;
SET search_path = sejoura, pg_temp;

CREATE TYPE role AS ENUM ('DIRECTOR', 'RECEPTION', 'HOUSEKEEPING');
CREATE TYPE membership_status AS ENUM ('ACTIVE', 'REVOKED');
CREATE TYPE account_status AS ENUM ('ACTIVE', 'SUSPENDED');
CREATE TYPE organization_status AS ENUM ('ACTIVE', 'SUSPENDED');
CREATE TYPE actor_kind AS ENUM ('MEMBER', 'PLATFORM_ADMIN', 'SYSTEM', 'ANONYMOUS');
CREATE TYPE audit_outcome AS ENUM ('SUCCESS', 'DENIED', 'FAILED');
CREATE TYPE audit_category AS ENUM ('AUTH', 'SECURITY', 'ADMIN', 'MEMBER', 'ROOM', 'RESERVATION', 'STAY', 'PAYMENT', 'REVENUE', 'EVENT');

CREATE TABLE organization (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  slug text NOT NULL UNIQUE,
  timezone text NOT NULL DEFAULT 'Africa/Porto-Novo',
  status organization_status NOT NULL DEFAULT 'ACTIVE',
  suspended_at timestamptz,
  suspended_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT organization_suspension_reason CHECK (status = 'ACTIVE' OR suspended_reason IS NOT NULL)
);

CREATE TABLE user_account (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  email text NOT NULL,
  full_name text NOT NULL CHECK (char_length(full_name) BETWEEN 1 AND 120),
  status account_status NOT NULL DEFAULT 'ACTIVE',
  suspended_at timestamptz,
  suspended_reason text,
  last_login_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT account_suspension_reason CHECK (status = 'ACTIVE' OR suspended_reason IS NOT NULL)
);

CREATE TABLE platform_admin (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES user_account (user_id),
  status account_status NOT NULL DEFAULT 'ACTIVE',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE membership (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organization (id) ON DELETE RESTRICT,
  user_id uuid NOT NULL REFERENCES user_account (user_id),
  role role NOT NULL,
  status membership_status NOT NULL DEFAULT 'ACTIVE',
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, user_id)
);
CREATE INDEX membership_user_status_idx ON membership (user_id, status);

-- Un compte est administrateur de plateforme OU membre d'hôtel, jamais les deux (SEC-A10).
CREATE FUNCTION forbid_dual_role() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_TABLE_NAME = 'membership' THEN
    IF EXISTS (SELECT 1 FROM platform_admin WHERE user_id = NEW.user_id) THEN
      RAISE EXCEPTION 'dual_role: ce compte est administrateur de la plateforme' USING ERRCODE = 'P0001';
    END IF;
  ELSE
    IF EXISTS (SELECT 1 FROM membership WHERE user_id = NEW.user_id) THEN
      RAISE EXCEPTION 'dual_role: ce compte est déjà membre d''un établissement' USING ERRCODE = 'P0001';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER membership_forbid_dual_role BEFORE INSERT ON membership FOR EACH ROW EXECUTE FUNCTION forbid_dual_role();
CREATE TRIGGER platform_admin_forbid_dual_role BEFORE INSERT ON platform_admin FOR EACH ROW EXECUTE FUNCTION forbid_dual_role();

CREATE TABLE audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seq bigint NOT NULL,
  organization_id uuid REFERENCES organization (id) ON DELETE RESTRICT,
  actor_kind actor_kind NOT NULL,
  actor_user_id uuid,
  actor_role text,
  category audit_category NOT NULL,
  action text NOT NULL,
  outcome audit_outcome NOT NULL,
  entity_type text,
  entity_id uuid,
  reason text,
  target_organization_id uuid,
  ip_hash text,
  user_agent text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  prev_hash text NOT NULL,
  hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
-- Une chaîne par établissement, une chaîne pour la plateforme (organization_id NULL).
CREATE UNIQUE INDEX audit_log_chain_seq_uq ON audit_log (COALESCE(organization_id, '00000000-0000-0000-0000-000000000000'::uuid), seq);
CREATE INDEX audit_log_org_created_idx ON audit_log (organization_id, created_at DESC);
CREATE INDEX audit_log_actor_created_idx ON audit_log (actor_user_id, created_at DESC);
CREATE INDEX audit_log_action_created_idx ON audit_log (category, action, created_at DESC);
CREATE INDEX audit_log_outcome_created_idx ON audit_log (outcome, created_at DESC);

-- Aucune modification ni suppression, pour aucun rôle (le trigger s'applique aussi au propriétaire).
CREATE FUNCTION audit_log_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'audit_log_immutable: le journal d''audit est en ajout seul' USING ERRCODE = 'P0001';
END $$;
CREATE TRIGGER audit_log_no_update_delete BEFORE UPDATE OR DELETE ON audit_log FOR EACH ROW EXECUTE FUNCTION audit_log_immutable();
CREATE TRIGGER audit_log_no_truncate BEFORE TRUNCATE ON audit_log FOR EACH STATEMENT EXECUTE FUNCTION audit_log_immutable();

-- Contenu canonique d'une ligne, utilisé pour le hachage et sa vérification.
CREATE FUNCTION audit_row_hash(
  p_prev text, p_seq bigint, p_org uuid, p_actor_kind actor_kind, p_actor_user uuid, p_actor_role text,
  p_category audit_category, p_action text, p_outcome audit_outcome, p_entity_type text, p_entity_id uuid,
  p_reason text, p_target_org uuid, p_ip_hash text, p_user_agent text, p_metadata jsonb, p_created_at timestamptz
) RETURNS text LANGUAGE sql IMMUTABLE SET search_path = sejoura, pg_temp AS $$
  SELECT encode(sha256(convert_to(concat_ws('|',
    p_prev, p_seq::text, COALESCE(p_org::text, '-'), p_actor_kind::text, COALESCE(p_actor_user::text, '-'),
    COALESCE(p_actor_role, '-'), p_category::text, p_action, p_outcome::text, COALESCE(p_entity_type, '-'),
    COALESCE(p_entity_id::text, '-'), COALESCE(p_reason, '-'), COALESCE(p_target_org::text, '-'),
    COALESCE(p_ip_hash, '-'), COALESCE(p_user_agent, '-'), p_metadata::text,
    to_char(p_created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US')
  ), 'UTF8')), 'hex')
$$;

-- Seul point d'écriture du journal (l'application n'a pas INSERT sur la table).
CREATE FUNCTION audit_append(
  p_org uuid, p_actor_kind actor_kind, p_actor_user uuid, p_actor_role text, p_category audit_category,
  p_action text, p_outcome audit_outcome, p_entity_type text, p_entity_id uuid, p_reason text,
  p_target_org uuid, p_ip_hash text, p_user_agent text, p_metadata jsonb
) RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path = sejoura, pg_temp AS $$
DECLARE
  v_seq bigint;
  v_prev text;
  v_now timestamptz := clock_timestamp();
  v_zero uuid := '00000000-0000-0000-0000-000000000000';
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(COALESCE(p_org, v_zero)::text, 7));
  SELECT seq, hash INTO v_seq, v_prev FROM audit_log
    WHERE COALESCE(organization_id, v_zero) = COALESCE(p_org, v_zero) ORDER BY seq DESC LIMIT 1;
  IF v_seq IS NULL THEN v_seq := 0; v_prev := repeat('0', 64); END IF;
  v_seq := v_seq + 1;
  INSERT INTO audit_log (seq, organization_id, actor_kind, actor_user_id, actor_role, category, action, outcome,
    entity_type, entity_id, reason, target_organization_id, ip_hash, user_agent, metadata, prev_hash, hash, created_at)
  VALUES (v_seq, p_org, p_actor_kind, p_actor_user, p_actor_role, p_category, p_action, p_outcome,
    p_entity_type, p_entity_id, p_reason, p_target_org, p_ip_hash, p_user_agent, COALESCE(p_metadata, '{}'::jsonb), v_prev,
    audit_row_hash(v_prev, v_seq, p_org, p_actor_kind, p_actor_user, p_actor_role, p_category, p_action, p_outcome,
      p_entity_type, p_entity_id, p_reason, p_target_org, p_ip_hash, p_user_agent, COALESCE(p_metadata, '{}'::jsonb), v_now),
    v_now);
  RETURN v_seq;
END $$;

-- Renvoie le numéro de la première ligne en défaut d'une chaîne, ou NULL si elle est intègre.
CREATE FUNCTION audit_verify(p_org uuid) RETURNS bigint LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = sejoura, pg_temp AS $$
DECLARE
  r audit_log%ROWTYPE;
  v_prev text := repeat('0', 64);
  v_expected bigint := 1;
  v_zero uuid := '00000000-0000-0000-0000-000000000000';
BEGIN
  FOR r IN SELECT * FROM audit_log WHERE COALESCE(organization_id, v_zero) = COALESCE(p_org, v_zero) ORDER BY seq LOOP
    IF r.seq <> v_expected OR r.prev_hash <> v_prev OR r.hash <> audit_row_hash(
      r.prev_hash, r.seq, r.organization_id, r.actor_kind, r.actor_user_id, r.actor_role, r.category, r.action,
      r.outcome, r.entity_type, r.entity_id, r.reason, r.target_organization_id, r.ip_hash, r.user_agent, r.metadata, r.created_at
    ) THEN
      RETURN r.seq;
    END IF;
    v_prev := r.hash;
    v_expected := v_expected + 1;
  END LOOP;
  RETURN NULL;
END $$;

CREATE TABLE rate_limit_counter (
  key text NOT NULL,
  window_start timestamptz NOT NULL,
  count integer NOT NULL DEFAULT 0,
  PRIMARY KEY (key, window_start)
);

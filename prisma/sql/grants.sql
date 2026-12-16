-- Droits du rôle d'application. Exécuté par scripts/db-grants.ts avec le rôle de migration.
-- __APP_PASSWORD__ est remplacé par SEJOURA_APP_DB_PASSWORD (jamais écrit dans le dépôt).
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'sejoura_app') THEN
    CREATE ROLE sejoura_app LOGIN PASSWORD '__APP_PASSWORD__';
  ELSE
    ALTER ROLE sejoura_app WITH LOGIN PASSWORD '__APP_PASSWORD__';
  END IF;
END $$;

-- Le schéma par défaut est fixé sur le rôle : valable aussi derrière un pooler de connexions.
ALTER ROLE sejoura_app SET search_path = sejoura, pg_temp;

-- Aucun accès via la Data API de Supabase (SEC-09).
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON SCHEMA sejoura FROM anon';
    EXECUTE 'REVOKE ALL ON ALL TABLES IN SCHEMA sejoura FROM anon';
    EXECUTE 'REVOKE ALL ON ALL FUNCTIONS IN SCHEMA sejoura FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON SCHEMA sejoura FROM authenticated';
    EXECUTE 'REVOKE ALL ON ALL TABLES IN SCHEMA sejoura FROM authenticated';
    EXECUTE 'REVOKE ALL ON ALL FUNCTIONS IN SCHEMA sejoura FROM authenticated';
  END IF;
END $$;

REVOKE ALL ON SCHEMA sejoura FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA sejoura FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA sejoura FROM PUBLIC;

GRANT USAGE ON SCHEMA sejoura TO sejoura_app;
GRANT SELECT, INSERT, UPDATE ON sejoura.organization, sejoura.user_account, sejoura.membership TO sejoura_app;
GRANT SELECT, INSERT, UPDATE ON sejoura.room TO sejoura_app; -- jamais de DELETE : une chambre ne se supprime pas
GRANT SELECT ON sejoura.platform_admin TO sejoura_app;
GRANT SELECT ON sejoura.audit_log TO sejoura_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON sejoura.rate_limit_counter TO sejoura_app;
GRANT EXECUTE ON FUNCTION sejoura.audit_append(uuid, sejoura.actor_kind, uuid, text, sejoura.audit_category, text, sejoura.audit_outcome, text, uuid, text, uuid, text, text, jsonb) TO sejoura_app;
GRANT EXECUTE ON FUNCTION sejoura.audit_verify(uuid) TO sejoura_app;

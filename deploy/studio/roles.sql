-- Run once on the dedicated Canvas database as its migration administrator.
-- The authenticator password must be provisioned separately via a secure
-- administrator session; no password is stored in this file.
BEGIN;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'canvas_anonymous') THEN
    CREATE ROLE canvas_anonymous NOLOGIN NOINHERIT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'canvas_api') THEN
    CREATE ROLE canvas_api NOLOGIN NOINHERIT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'canvas_authenticator') THEN
    CREATE ROLE canvas_authenticator LOGIN NOINHERIT;
  END IF;
END $$;
ALTER ROLE canvas_anonymous NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
ALTER ROLE canvas_api NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
ALTER ROLE canvas_authenticator NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS NOINHERIT;
GRANT canvas_anonymous, canvas_api TO canvas_authenticator;
GRANT CONNECT ON DATABASE canvas TO canvas_authenticator;
GRANT USAGE ON SCHEMA public TO canvas_api;
-- Table and function grants are intentionally not blanket-applied.
-- Review the builder's required operations, RLS and function privileges first.
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM canvas_anonymous;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM canvas_anonymous;
COMMIT;

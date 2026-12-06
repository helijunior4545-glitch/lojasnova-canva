-- Candidate for private, disposable staging only. Apply after roles.sql and migrations.
-- This is a shared server role, NOT a tenant boundary. No publication/asset-write approval.
BEGIN;
DO $$
BEGIN
  IF current_database() <> 'canvas' OR current_user <> 'supabase_admin' THEN
    RAISE EXCEPTION 'Unexpected staging database identity';
  END IF;
END $$;
-- The dedicated staging schema must not be accessible through inherited PUBLIC usage.
-- The migration owner retains access; any additional legitimate role needs explicit review.
REVOKE USAGE, CREATE ON SCHEMA public FROM PUBLIC;
REVOKE ALL ON SCHEMA public FROM canvas_anonymous, canvas_authenticator;
GRANT USAGE ON SCHEMA public TO canvas_api;
-- Login, default workspace, project creation and ordinary content saves.
GRANT SELECT, INSERT, UPDATE ON public."User", public."Workspace", public."Project", public."Build" TO canvas_api;
-- Authorization, plan and dashboard reads, including embedded relations.
GRANT SELECT ON public."WorkspaceMember", public."AuthorizationToken", public."UserProduct",
  public."DashboardProject", public."WorkspaceProjectAuthorization", public."LatestStaticBuildPerProject",
  public."Asset", public."AssetFolder", public."File", public."AssetFileMetadata",
  public."ProjectDomain", public."Domain", public."Notification" TO canvas_api;
-- Remove implicit PUBLIC execution from application-defined mutating RPCs.
-- Computed read relationships are not changed here; audit all routines before external exposure.
DO $$
DECLARE f record;
BEGIN
  FOR f IN SELECT p.oid::regprocedure AS signature
    FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public' AND p.prokind='f' AND p.proname IN
      ('database_cleanup','clone_project','create_production_build','create_production_build_expected',
       'restore_development_build','swap_asset_file','replace_asset_file_metadata',
       'delete_asset_file_metadata_if_matches','delete_stale_asset_file_metadata')
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, canvas_anonymous, canvas_api, canvas_authenticator', f.signature);
  END LOOP;
END $$;
COMMIT;

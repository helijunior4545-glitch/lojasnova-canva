-- Disposable database only; all fixture changes roll back.
BEGIN;
DO $$
BEGIN
  IF has_schema_privilege('canvas_anonymous','public','USAGE')
     OR has_schema_privilege('canvas_authenticator','public','USAGE')
     OR has_schema_privilege('canvas_api','public','CREATE') THEN
    RAISE EXCEPTION 'Unexpected schema privilege';
  END IF;
  IF has_table_privilege('canvas_api','public."_prisma_migrations"','UPDATE')
     OR has_table_privilege('canvas_api','public."User"','DELETE')
     OR has_table_privilege('canvas_api','public."Project"','DELETE')
     OR has_table_privilege('canvas_api','public."Build"','DELETE')
     OR has_table_privilege('canvas_api','public."Product"','INSERT') THEN
    RAISE EXCEPTION 'Unexpected administrative or destructive privilege';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public' AND p.prokind='f'
      AND p.proname IN ('database_cleanup','clone_project','create_production_build','create_production_build_expected',
       'restore_development_build','swap_asset_file','replace_asset_file_metadata',
       'delete_asset_file_metadata_if_matches','delete_stale_asset_file_metadata')
      AND (has_function_privilege('canvas_api',p.oid,'EXECUTE') OR has_function_privilege('canvas_anonymous',p.oid,'EXECUTE')))
  THEN RAISE EXCEPTION 'Unexpected mutating RPC privilege'; END IF;
END $$;
-- Workspace.id and Project.workspaceId are UUID in the deployed migration schema.
SET LOCAL ROLE canvas_api;
INSERT INTO public."User" (id,email,username,provider)
VALUES ('studio-smoke-user','studio-smoke@example.invalid','Studio Smoke','synthetic');
INSERT INTO public."Workspace" (id,name,"userId","isDefault")
VALUES ('a81a0000-0000-4000-8000-000000000001','Smoke','studio-smoke-user',true);
INSERT INTO public."Project" (id,title,domain,"userId","workspaceId",tags)
VALUES ('studio-smoke-project','Smoke','studio-smoke-project','studio-smoke-user','a81a0000-0000-4000-8000-000000000001',ARRAY[]::text[]);
INSERT INTO public."Build" (id,"projectId",pages)
VALUES ('studio-smoke-build','studio-smoke-project','{}');
UPDATE public."Build" SET version=1 WHERE id='studio-smoke-build';
UPDATE public."Project" SET title='Saved' WHERE id='studio-smoke-project';
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public."Build" WHERE id='studio-smoke-build' AND version=1)
     OR NOT EXISTS (SELECT 1 FROM public."Project" WHERE id='studio-smoke-project' AND title='Saved')
  THEN RAISE EXCEPTION 'Staging fixture could not be saved and reloaded'; END IF;
END $$;
ROLLBACK;

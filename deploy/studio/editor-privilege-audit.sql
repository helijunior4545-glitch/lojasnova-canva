-- Read-only inventory. Run as migration administrator on the dedicated staging DB.
SELECT c.relname AS relation, c.relrowsecurity AS rls_enabled,
       c.relforcerowsecurity AS rls_forced,
       has_table_privilege('canvas_api',c.oid,'SELECT') AS api_select,
       has_table_privilege('canvas_api',c.oid,'INSERT') AS api_insert,
       has_table_privilege('canvas_api',c.oid,'UPDATE') AS api_update,
       has_table_privilege('canvas_api',c.oid,'DELETE') AS api_delete,
       has_table_privilege('canvas_anonymous',c.oid,'SELECT') AS anonymous_select
FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
WHERE n.nspname='public' AND c.relkind IN ('r','p','v','m','f')
ORDER BY c.relname;
SELECT p.oid::regprocedure AS routine, p.prosecdef AS security_definer,
       has_function_privilege('canvas_api',p.oid,'EXECUTE') AS api_execute,
       has_function_privilege('canvas_anonymous',p.oid,'EXECUTE') AS anonymous_execute
FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
WHERE n.nspname='public' AND p.prokind='f'
ORDER BY p.oid::regprocedure::text;

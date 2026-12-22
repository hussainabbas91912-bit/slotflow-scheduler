-- Enable Row Level Security on every table in the public schema.
--
-- SlotFlow reads and writes the database only through Prisma, connected as the
-- database owner, which bypasses RLS. Hosts like Supabase also expose the
-- public schema through an HTTP API (PostgREST) that anyone holding the public
-- "anon"/publishable key can call. RLS with no policies makes that API return
-- nothing and refuse writes, so user data and password hashes can't leak.
--
-- On plain PostgreSQL this changes nothing for the app.
-- New tables: add `ALTER TABLE "<Name>" ENABLE ROW LEVEL SECURITY;` in their migration.
DO $$
DECLARE
  t record;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;
END
$$;

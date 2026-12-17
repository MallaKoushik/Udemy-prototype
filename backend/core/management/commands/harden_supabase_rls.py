from django.core.management.base import BaseCommand, CommandError
from django.db import connection


class Command(BaseCommand):
    help = (
        "Hardens Supabase public schema security by enabling RLS with zero public policies "
        "and revoking Data API (anon/authenticated) privileges across Django tables."
    )

    def handle(self, *args, **options):
        if connection.vendor != "postgresql":
            raise CommandError("harden_supabase_rls only runs against PostgreSQL.")

        with connection.cursor() as c:
            c.execute("SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename")
            tables = [r[0] for r in c.fetchall()]

            for tbl in tables:
                safe_tbl = tbl.replace('"', '""')
                c.execute(f'ALTER TABLE public."{safe_tbl}" ENABLE ROW LEVEL SECURITY;')

            # Revoke direct Supabase PostgREST Data API privileges if anon/authenticated roles exist
            c.execute("SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated')")
            api_roles = [r[0] for r in c.fetchall()]
            for role in api_roles:
                c.execute(f'REVOKE ALL ON ALL TABLES IN SCHEMA public FROM "{role}";')
                c.execute(f'REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM "{role}";')
                c.execute(f'REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM "{role}";')

            c.execute("SELECT COUNT(*) FROM pg_tables WHERE schemaname = 'public' AND rowsecurity = true")
            rls_count = c.fetchone()[0]

        self.stdout.write(
            self.style.SUCCESS(
                f"Supabase schema security hardened: RLS enabled on {rls_count}/{len(tables)} public tables; "
                f"revoked direct public grants from roles {api_roles}."
            )
        )

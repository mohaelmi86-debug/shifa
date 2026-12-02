# SHIFA HEALTH OS — Backend synchronization audit

Date: 2026-12-02  
Target repository: `mohaelmi86-debug/shifa`  
Working branch: `shifa/backend-sync`  
Supabase project ref: `dxngxejuxeghsdafkkjp`

## Scope and safety

This is a read-only reconciliation audit. No SQL was applied to Supabase, no migration was deployed, no Edge Function was changed, and no production data was modified. The `.env` file was not opened or read.

## Verified current state

- Supabase project is active in `eu-west-3`.
- Supabase currently reports 65 public tables, all with RLS enabled.
- Supabase migration history contains 18 entries (latest recorded migration date: 2026-11-26).
- Three Edge Functions are active: `confirm-payment`, `send-transactional-email`, and `create-payment-intent`.
- The Git branch contains only three SQL migration files under `supabase/migrations/`.
- No `supabase/config.toml` is present in the repository branch.
- The repository root contains a tracked `.env` file. Its contents were deliberately not inspected. The owner has stated that it contains no secret; this audit does not independently validate that assertion.

## Migration mismatch

The three repository migrations are dated 2026-08-10 to 2026-08-11. The remote project has 18 migration records dated through 2026-11-26. The repository history therefore does not represent the current remote migration history.

The three repository migrations create an earlier foundation/community/financial schema (31 tables in total by their CREATE TABLE statements), while the live project contains 65 public tables. The current `user_role` enum also contains values not present in the old foundation migration (including `ministry`, `insurance`, `ngo`, `university`, `ambassador`, `public_health`, `researcher`, `developer`, and `vendor`).

## Risks found in the historical SQL

1. The foundation migration contains seven `DROP TYPE IF EXISTS ... CASCADE` statements. Replaying it against a populated database could remove dependent objects.
2. The community and financial migrations also drop enum types with `CASCADE`.
3. The historical migrations contain inserts for demo/sample data, including an Auth user insert in the foundation migration and financial/community sample records.
4. The old SQL includes early RLS policies and SECURITY DEFINER functions that predate later hardening migrations. They must not be treated as the current security policy baseline.
5. The old migrations are not suitable as a clean production replay sequence.

## Required reconciliation approach

1. Preserve the existing production project and its data.
2. Do not run `db reset`, `db push`, or replay these three historical migrations against production.
3. Recover a schema-only baseline from the live project in a local isolated workspace using a compatible Supabase CLI and local Docker.
4. Inspect the generated SQL for secrets, personal data, embedded sample records, and environment-specific settings before committing it.
5. Reconcile the remote migration history with the repository only after reviewing the baseline and the exact CLI behavior. Do not invent missing historical migration files or mark migrations as applied by assumption.
6. Rebuild future migrations as forward-only, reviewed changes; test them against a local database with synthetic data.
7. Validate RLS and organization isolation with separate test identities before considering the backend ready.

## Current decision

**Synchronization is not yet complete.** The branch is a safe staging area, but it does not yet contain a trustworthy schema baseline. The next technically valid step is to obtain and inspect a schema-only local pull from the existing Supabase project. No production write action is authorized by this audit.

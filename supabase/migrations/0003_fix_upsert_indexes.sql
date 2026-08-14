-- =============================================================================
-- Fix: partial unique indexes can't serve as PostgREST upsert conflict
-- targets (Postgres requires the WHERE predicate to be part of the ON
-- CONFLICT clause itself for a partial index to be inferred, which
-- PostgREST's on_conflict=col1,col2 query param has no way to express).
--
-- Discovered via a live end-to-end test against production: appointment and
-- sale upserts failed with "no unique or exclusion constraint matching the
-- ON CONFLICT specification"; lead upserts worked because that path doesn't
-- use PostgREST upsert at all (find-then-insert-or-update instead).
--
-- Fix: drop the partial indexes from 0002_integrations.sql, recreate as
-- regular unique indexes. No behavior change for NULL handling — standard
-- SQL already treats every NULL as distinct from every other NULL in a
-- unique index, partial or not, so demo/seeded rows with a null external id
-- were never at risk of a false "duplicate" conflict either way.
-- =============================================================================

drop index if exists idx_leads_external_contact_id;
create unique index idx_leads_external_contact_id on leads(client_id, external_contact_id);

drop index if exists idx_appointments_external_id;
create unique index idx_appointments_external_id on appointments(client_id, external_appointment_id);

drop index if exists idx_sales_external_sale_id;
create unique index idx_sales_external_sale_id on sales(client_id, external_sale_id);

drop index if exists idx_sales_external_opportunity_id;
create unique index idx_sales_external_opportunity_id on sales(client_id, external_opportunity_id);

-- =============================================================================
-- End of 0003_fix_upsert_indexes.sql
-- =============================================================================

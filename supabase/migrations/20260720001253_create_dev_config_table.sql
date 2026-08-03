/*
# Create dev_config table for server-side Development Testing Mode control

1. Purpose
   - Provides a server-side, database-backed configuration store that the
     `evolve-prompt` edge function reads to independently determine whether
     Development Testing Mode is authorized.
   - This replaces reliance on a Supabase edge-function secret (DEV_TEST_MODE)
     that could not be set via available tooling, which caused PROMPT 29's
     bypass to fail closed with 401 Unauthorized.
   - The backend (edge function) reads this table using the service-role key,
     so the authorization decision is made entirely server-side. A forged
     client `devTestMode: true` payload is insufficient on its own.

2. New Tables
   - `dev_config`
     - `key`   (text, primary key) — configuration key name
     - `value` (text, not null)    — configuration value as string
     - `updated_at` (timestamptz, default now())

3. Seed Data
   - Inserts `dev_test_mode` = `true` so Development Testing Mode is active
     in the current Bolt preview environment. To restore production behavior,
     set this row's `value` to `false` (or delete the row) — no code changes
     are required.

4. Security
   - RLS is ENABLED on `dev_config`.
   - NO policies are created, so the table is locked down for all direct
     client (anon/authenticated) access. Only the edge function using the
     service-role key (which bypasses RLS) can read it. This guarantees the
     public frontend cannot read or toggle the development flag.
*/

CREATE TABLE IF NOT EXISTS dev_config (
  key text PRIMARY KEY,
  value text NOT NULL,
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE dev_config ENABLE ROW LEVEL SECURITY;

INSERT INTO dev_config (key, value)
VALUES ('dev_test_mode', 'true')
ON CONFLICT (key) DO UPDATE
  SET value = EXCLUDED.value,
      updated_at = now();

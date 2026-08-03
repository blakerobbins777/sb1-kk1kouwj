/*
  # Promo Codes System

  ## Summary
  Adds a complete promo code redemption system with two code types:
  - "bonus" codes: grant 10 additional free prompts (single use per user)
  - "staff" codes: grant permanent unlimited access bypass (single use per user)

  ## New Tables

  ### promo_codes
  - `code` (text, primary key) — the redeemable code string
  - `type` (text) — either "bonus" or "staff"
  - `is_active` (boolean, default true) — allows deactivating codes without deleting

  ### redeemed_promo_codes
  - `id` (uuid, primary key)
  - `user_id` (uuid) — references the user who redeemed
  - `code` (text) — the code that was redeemed
  - `redeemed_at` (timestamptz) — when it was redeemed
  - Unique constraint on (user_id, code) — prevents double redemption

  ## Modified Tables

  ### user_usage
  - Added `is_staff_bypass` (boolean, default false) — permanent flag granting unlimited prompt access

  ## Security
  - RLS enabled on both new tables
  - Authenticated users can read active promo codes (to validate input)
  - Authenticated users can only insert their own redemption records
  - Authenticated users can only read their own redemption records
  - Authenticated users can only update their own user_usage row (existing policy)

  ## Seed Data
  - Two initial promo codes are seeded: one bonus, one staff
  - These can be updated directly in Supabase dashboard
*/

-- 1. Add is_staff_bypass to user_usage
ALTER TABLE user_usage ADD COLUMN IF NOT EXISTS is_staff_bypass boolean NOT NULL DEFAULT false;

-- 2. Create promo_codes table
CREATE TABLE IF NOT EXISTS promo_codes (
  code text PRIMARY KEY,
  type text NOT NULL CHECK (type IN ('bonus', 'staff')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE promo_codes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can read active promo codes"
  ON promo_codes FOR SELECT
  TO authenticated
  USING (is_active = true);

-- 3. Create redeemed_promo_codes table
CREATE TABLE IF NOT EXISTS redeemed_promo_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  code text NOT NULL REFERENCES promo_codes(code) ON DELETE CASCADE,
  redeemed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, code)
);

ALTER TABLE redeemed_promo_codes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can insert their own redemptions"
  ON redeemed_promo_codes FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can read their own redemptions"
  ON redeemed_promo_codes FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- 4. Seed initial promo codes (safe to re-run)
INSERT INTO promo_codes (code, type, is_active) VALUES
  ('BONUS10', 'bonus', true),
  ('STAFFACCESS', 'staff', true)
ON CONFLICT (code) DO NOTHING;

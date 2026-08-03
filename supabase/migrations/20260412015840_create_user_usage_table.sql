/*
  # Create user_usage table for free prompt tracking

  ## Summary
  Tracks free prompt usage per authenticated user. Each new user starts
  with 5 free prompts. The table upserts on first login and decrements
  as prompts are engineered.

  ## New Tables
  - `user_usage`
    - `user_id` (uuid, PK, FK → auth.users): ties usage to a specific user
    - `free_prompts_remaining` (int, default 5): prompts the user can still use for free
    - `total_prompts_used` (int, default 0): cumulative lifetime usage
    - `created_at` (timestamptz): when the record was first created

  ## Security
  - RLS enabled
  - Users may only SELECT, INSERT, and UPDATE their own row
  - No DELETE policy (rows are permanent records)
*/

CREATE TABLE IF NOT EXISTS user_usage (
  user_id                 uuid        PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  free_prompts_remaining  int         NOT NULL DEFAULT 5,
  total_prompts_used      int         NOT NULL DEFAULT 0,
  created_at              timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE user_usage ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own usage"
  ON user_usage FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own usage row"
  ON user_usage FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own usage row"
  ON user_usage FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

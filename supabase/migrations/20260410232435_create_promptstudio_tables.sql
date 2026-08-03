/*
  # PromptStudio Database Schema

  ## Overview
  Creates the core data model for the PromptStudio prompt engineering platform.

  ## New Tables

  ### `prompts`
  Stores each user's saved prompts.
  - `id` (uuid, primary key)
  - `user_id` (uuid, references auth.users)
  - `title` (text) - user-defined or auto-generated title
  - `original_prompt` (text) - the raw input the user typed
  - `engineered_prompt` (text) - the Claude-optimized output
  - `mode` (text) - one of: prompt, writing, code, reverse
  - `platform` (text) - target AI platform (e.g. "ChatGPT", "Midjourney")
  - `is_starred` (boolean) - user can star/favorite prompts
  - `tags` (text[]) - optional tags for organization
  - `created_at`, `updated_at` (timestamptz)

  ### `prompt_history`
  Tracks version history for each prompt after Evolve iterations.
  - `id` (uuid, primary key)
  - `prompt_id` (uuid, references prompts)
  - `user_id` (uuid, references auth.users)
  - `version` (integer) - incremental version number
  - `original_prompt` (text)
  - `engineered_prompt` (text)
  - `mode` (text)
  - `platform` (text)
  - `created_at` (timestamptz)

  ## Security
  - RLS enabled on both tables
  - Users can only access their own data
  - Separate policies for SELECT, INSERT, UPDATE, DELETE
*/

CREATE TABLE IF NOT EXISTS prompts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL DEFAULT '',
  original_prompt text NOT NULL DEFAULT '',
  engineered_prompt text NOT NULL DEFAULT '',
  mode text NOT NULL DEFAULT 'prompt',
  platform text NOT NULL DEFAULT 'ChatGPT',
  is_starred boolean NOT NULL DEFAULT false,
  tags text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS prompt_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  prompt_id uuid NOT NULL REFERENCES prompts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  version integer NOT NULL DEFAULT 1,
  original_prompt text NOT NULL DEFAULT '',
  engineered_prompt text NOT NULL DEFAULT '',
  mode text NOT NULL DEFAULT 'prompt',
  platform text NOT NULL DEFAULT 'ChatGPT',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS prompts_user_id_idx ON prompts(user_id);
CREATE INDEX IF NOT EXISTS prompts_created_at_idx ON prompts(created_at DESC);
CREATE INDEX IF NOT EXISTS prompt_history_prompt_id_idx ON prompt_history(prompt_id);
CREATE INDEX IF NOT EXISTS prompt_history_user_id_idx ON prompt_history(user_id);

ALTER TABLE prompts ENABLE ROW LEVEL SECURITY;
ALTER TABLE prompt_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own prompts"
  ON prompts FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own prompts"
  ON prompts FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own prompts"
  ON prompts FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own prompts"
  ON prompts FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can view own prompt history"
  ON prompt_history FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own prompt history"
  ON prompt_history FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own prompt history"
  ON prompt_history FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS prompts_updated_at ON prompts;
CREATE TRIGGER prompts_updated_at
  BEFORE UPDATE ON prompts
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

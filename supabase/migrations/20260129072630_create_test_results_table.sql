/*
  # Create test_results table for EduBoost PoC

  1. New Tables
    - `test_results` - Stores raw test session results
      - `id` (uuid, primary key)
      - `created_at` (timestamp)
      - `user_id` (uuid, default to constant PoC user)
      - `test_title` (text)
      - `score` (integer, correct answers count)
      - `total_questions` (integer)
      - `percentage` (numeric, auto-calculated)

  2. Security
    - Enable RLS on `test_results` table
    - Permissive policy for PoC phase (no authentication required)
*/

CREATE TABLE IF NOT EXISTS test_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz DEFAULT now(),
  user_id uuid NOT NULL DEFAULT '00000000-0000-0000-0000-000000000000'::uuid,
  test_title text NOT NULL,
  score integer NOT NULL,
  total_questions integer NOT NULL,
  percentage numeric GENERATED ALWAYS AS ((score::numeric / total_questions::numeric) * 100) STORED
);

ALTER TABLE test_results ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow all operations for PoC"
  ON test_results
  FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);
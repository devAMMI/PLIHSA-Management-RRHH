/*
# Create operative final evaluation competencies table

1. Purpose
- The "Evaluación Final" competencies section (page 2) was only persisting for
  administrative employees (`final_evaluation_competencies`). Operative
  evaluations had no equivalent storage, so scores and comments were lost.

2. New Tables
- `operative_final_evaluation_competencies`
  - `id` (uuid, primary key)
  - `evaluation_id` (uuid, FK to `operative_evaluations`, ON DELETE CASCADE)
  - `competency_number` (integer, 1-5)
  - `competency_description` (text, nullable)
  - `numeric_score` (integer, nullable, 1-10)
  - `manager_comments` (text, nullable)
  - `employee_comments` (text, nullable)
  - `created_at` (timestamptz)
  - UNIQUE (evaluation_id, competency_number) so saving is an upsert.

3. Security
- RLS enabled; four separate policies for authenticated (select/insert/update/delete)
  matching the pattern used by `operative_evaluation_goals` and
  `final_evaluation_competencies`.
- Grants: SELECT/INSERT/UPDATE/DELETE to authenticated and service_role.

4. Data safety
- New table only; no existing data is modified or removed.
*/

CREATE TABLE IF NOT EXISTS operative_final_evaluation_competencies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  evaluation_id uuid NOT NULL REFERENCES operative_evaluations(id) ON DELETE CASCADE,
  competency_number integer NOT NULL CHECK (competency_number BETWEEN 1 AND 5),
  competency_description text,
  numeric_score integer CHECK (numeric_score BETWEEN 1 AND 10),
  manager_comments text,
  employee_comments text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (evaluation_id, competency_number)
);

ALTER TABLE operative_final_evaluation_competencies ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON operative_final_evaluation_competencies TO authenticated, service_role;

DROP POLICY IF EXISTS "authenticated_select_operative_final_competencies" ON operative_final_evaluation_competencies;
CREATE POLICY "authenticated_select_operative_final_competencies"
ON operative_final_evaluation_competencies FOR SELECT
TO authenticated
USING (true);

DROP POLICY IF EXISTS "authenticated_insert_operative_final_competencies" ON operative_final_evaluation_competencies;
CREATE POLICY "authenticated_insert_operative_final_competencies"
ON operative_final_evaluation_competencies FOR INSERT
TO authenticated
WITH CHECK (true);

DROP POLICY IF EXISTS "authenticated_update_operative_final_competencies" ON operative_final_evaluation_competencies;
CREATE POLICY "authenticated_update_operative_final_competencies"
ON operative_final_evaluation_competencies FOR UPDATE
TO authenticated
USING (true)
WITH CHECK (true);

DROP POLICY IF EXISTS "authenticated_delete_operative_final_competencies" ON operative_final_evaluation_competencies;
CREATE POLICY "authenticated_delete_operative_final_competencies"
ON operative_final_evaluation_competencies FOR DELETE
TO authenticated
USING (true);

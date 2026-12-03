/*
# Restrict deletion of final administrative evaluations to admin roles

1. Purpose
- Previously any authenticated user could delete rows from
  `final_administrative_evaluations` (the DELETE policy was `USING (true)`).
- The app now exposes a "Eliminar" action for drafts, so the database policy
  must enforce that only privileged roles can delete.

2. Modified tables / policies
- `final_administrative_evaluations`: replaces the permissive
  `delete_final_admin_evals` policy with one that requires the acting user
  (via `system_users`) to have role `superadmin`, `admin` or `rrhh`.

3. Security changes
- RLS stays enabled; only the DELETE policy changes. SELECT/INSERT/UPDATE
  policies are untouched.
- The matching table `operative_evaluations` already had an equivalent
  role-checked DELETE policy and is not modified.

4. Notes
- Child rows in `final_evaluation_competencies` are removed automatically by
  the existing `ON DELETE CASCADE` foreign key when an evaluation is deleted.
*/

DROP POLICY IF EXISTS "delete_final_admin_evals" ON final_administrative_evaluations;

CREATE POLICY "delete_final_admin_evals"
ON final_administrative_evaluations
FOR DELETE
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM system_users
    WHERE system_users.user_id = auth.uid()
      AND system_users.role IN ('superadmin', 'admin', 'rrhh')
  )
);
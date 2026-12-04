/*
  # Tabla de metas para evaluaciones finales de empleados operativos

  1. Nueva tabla
    - `operative_evaluation_goals`: guarda las 5 metas calificadas de la evaluación final de empleados operativos.
      - `id`: identificador único de cada fila.
      - `evaluation_id`: evaluación operativa a la que pertenece la meta (se borra junto con ella).
      - `goal_number`: número de la meta (1 a 5).
      - `goal_description`: descripción de la meta.
      - `numeric_score`: puntaje asignado (1-10).
      - `measurement_results`: medición y resultados obtenidos.
      - `manager_comments`: comentarios del jefe inmediato.
      - `employee_comments`: comentarios del colaborador.
  2. Seguridad
    - RLS habilitado.
    - Políticas para usuarios autenticados (SELECT/INSERT/UPDATE/DELETE), iguales a las de la tabla administrativa.
    - Permisos CRUD otorgados a `authenticated` y `service_role`.
*/

CREATE TABLE IF NOT EXISTS public.operative_evaluation_goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  evaluation_id uuid NOT NULL REFERENCES public.operative_evaluations(id) ON DELETE CASCADE,
  goal_number int NOT NULL CHECK (goal_number BETWEEN 1 AND 5),
  goal_description text,
  numeric_score numeric,
  measurement_results text,
  manager_comments text,
  employee_comments text,
  created_at timestamptz DEFAULT now(),
  CONSTRAINT operative_evaluation_goals_evaluation_id_goal_number_key UNIQUE (evaluation_id, goal_number)
);

ALTER TABLE public.operative_evaluation_goals ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.operative_evaluation_goals TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.operative_evaluation_goals TO service_role;

DROP POLICY IF EXISTS "select_operative_goals" ON public.operative_evaluation_goals;
CREATE POLICY "select_operative_goals"
  ON public.operative_evaluation_goals FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "insert_operative_goals" ON public.operative_evaluation_goals;
CREATE POLICY "insert_operative_goals"
  ON public.operative_evaluation_goals FOR INSERT
  TO authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "update_operative_goals" ON public.operative_evaluation_goals;
CREATE POLICY "update_operative_goals"
  ON public.operative_evaluation_goals FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "delete_operative_goals" ON public.operative_evaluation_goals;
CREATE POLICY "delete_operative_goals"
  ON public.operative_evaluation_goals FOR DELETE
  TO authenticated
  USING (true);
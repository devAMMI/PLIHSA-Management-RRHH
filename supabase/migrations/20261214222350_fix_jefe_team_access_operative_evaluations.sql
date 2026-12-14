/*
# Permitir a jefes ver y actualizar evaluaciones operativas de su equipo

1. Problema
- La política de UPDATE de `operative_evaluations` solo permite actualizar si el
  campo `manager_id` de la evaluación coincide con el usuario. Cuando una evaluación
  se creó con `manager_id` vacío (NULL), el jefe del empleado no puede verla ni
  actualizarla, y al guardar de nuevo la base rechaza con el error
  "new row violates row-level security policy for table operative_evaluations".

2. Cambios
- La política SELECT "Managers can view their team operative evaluations" ahora
  también permite ver evaluaciones cuyo EMPLEADO tenga como manager directo al
  usuario (a través de employees.manager_id), aunque el campo manager_id de la
  evaluación esté vacío.
- La política UPDATE "RRHH and admins can update operative evaluations" ahora
  también permite actualizar a jefes/managers cuando el empleado evaluado es su
  subordinado directo, además del rol con rol permitido.

3. Corrección de datos
- Se rellena `manager_id` en las evaluaciones operativas donde quedó NULL,
  tomando el manager directo del empleado evaluado.

4. Seguridad
- Solo se amplían las políticas de SELECT y UPDATE de `operative_evaluations`
  hacia jefes con subordinado directo. No se cambian permisos de otras tablas.
*/

-- Corrección de datos: rellenar manager_id faltante con el manager del empleado
UPDATE operative_evaluations oe
SET manager_id = e.manager_id
FROM employees e
WHERE e.id = oe.employee_id
  AND oe.manager_id IS NULL
  AND e.manager_id IS NOT NULL;

-- SELECT: jefes pueden ver evaluaciones de sus subordinados directos
DROP POLICY IF EXISTS "Managers can view their team operative evaluations" ON operative_evaluations;
CREATE POLICY "Managers can view their team operative evaluations"
  ON operative_evaluations FOR SELECT
  TO authenticated
  USING (
    manager_id IN (
      SELECT su.employee_id FROM system_users su WHERE su.user_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1
      FROM employees e
      JOIN system_users su ON su.employee_id = e.manager_id
      WHERE e.id = operative_evaluations.employee_id
        AND su.user_id = auth.uid()
    )
  );

-- UPDATE: jefes/managers pueden actualizar evaluaciones de sus subordinados directos
DROP POLICY IF EXISTS "RRHH and admins can update operative evaluations" ON operative_evaluations;
CREATE POLICY "RRHH and admins can update operative evaluations"
  ON operative_evaluations FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM system_users
      WHERE system_users.user_id = auth.uid()
        AND system_users.role IN ('superadmin', 'admin', 'rrhh', 'manager', 'jefe')
    )
    OR EXISTS (
      SELECT 1
      FROM employees e
      JOIN system_users su ON su.employee_id = e.manager_id
      WHERE e.id = operative_evaluations.employee_id
        AND su.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM system_users
      WHERE system_users.user_id = auth.uid()
        AND system_users.role IN ('superadmin', 'admin', 'rrhh', 'manager', 'jefe')
    )
    OR EXISTS (
      SELECT 1
      FROM employees e
      JOIN system_users su ON su.employee_id = e.manager_id
      WHERE e.id = operative_evaluations.employee_id
        AND su.user_id = auth.uid()
    )
  );

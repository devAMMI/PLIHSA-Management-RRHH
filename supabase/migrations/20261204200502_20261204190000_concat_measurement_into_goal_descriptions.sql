/*
# Concatenar "Medición y resultados" dentro de "Descripción de la meta"

1. Propósito
- El usuario solicitó que el campo "Descripción de la meta" incluya (concatenado)
  el contenido del campo "Medición y resultados" en todos los registros de metas.
- Se hace como actualización de datos directamente en la base de datos, sin
  alterar la estructura de ninguna tabla.

2. Tablas modificadas (solo datos, no esquema)
- `individual_goals` (definición de metas, administrativos): 202 registros.
- `operative_individual_goals` (definición de metas, operativos): 282 registros.
- `final_evaluation_individual_goals` (metas de evaluación final, administrativos): 5 registros.
- `operative_evaluation_goals` (metas de evaluación final, operativos): 5 registros.

3. Comportamiento de la actualización
- Para cada registro con "Medición y resultados" con contenido, se agrega ese
  texto al final de "Descripción de la meta", separado por un salto de línea.
- Es idempotente: si la medición ya está contenida dentro de la descripción
  (por ejemplo, si la migración se ejecuta de nuevo), no se duplica.
- No se elimina ni se pierde ningún texto existente: la descripción actual se
  conserva y la medición se agrega después.

4. Seguridad
- No cambia RLS, políticas ni permisos; solo ejecuta UPDATE sobre datos.
*/

UPDATE individual_goals
SET goal_description = goal_description || E'\n' || measurement_and_expected_results
WHERE coalesce(measurement_and_expected_results, '') <> ''
  AND position(measurement_and_expected_results in goal_description) = 0;

UPDATE operative_individual_goals
SET goal_description = goal_description || E'\n' || measurement_and_expected_results
WHERE coalesce(measurement_and_expected_results, '') <> ''
  AND position(measurement_and_expected_results in goal_description) = 0;

UPDATE final_evaluation_individual_goals
SET goal_description = goal_description || E'\n' || measurement_results
WHERE coalesce(measurement_results, '') <> ''
  AND position(measurement_results in goal_description) = 0;

UPDATE operative_evaluation_goals
SET goal_description = goal_description || E'\n' || measurement_results
WHERE coalesce(measurement_results, '') <> ''
  AND position(measurement_results in goal_description) = 0;

/*
# Limpiar el campo "Medición y resultados" en las tablas de metas

1. Propósito
- El contenido de "Medición y resultados" ya fue concatenado dentro de
  "Descripción de la meta" en la migración anterior, por lo que el usuario
  pidió limpiar (vaciar) el campo original para no duplicar información.

2. Tablas modificadas (solo datos, no esquema)
- `individual_goals`: se vacía `measurement_and_expected_results`.
- `operative_individual_goals`: se vacía `measurement_and_expected_results`.
- `final_evaluation_individual_goals`: se vacía `measurement_results`.
- `operative_evaluation_goals`: se vacía `measurement_results`.

3. Notas
- No se borra ningún registro; solo se limpia la columna de medición.
- La descripción de cada meta conserva el texto ya concatenado.

4. Seguridad
- No cambia RLS, políticas ni permisos.
*/

UPDATE individual_goals SET measurement_and_expected_results = '';
UPDATE operative_individual_goals SET measurement_and_expected_results = '';
UPDATE final_evaluation_individual_goals SET measurement_results = '';
UPDATE operative_evaluation_goals SET measurement_results = '';

# Project memory

## Product intent & audience

- Node.js + Vite + React starter, evolved into an HR/employee evaluation system for the company PLIHSA.
- Auth with role-based access control; `superadmin` is the highest privilege tier; admin-type roles include admin, superadmin, RRHH.
- Core domain: employee evaluations with multi-phase flow ("Evaluación Final" is Fase 3), with "Operativo"/"Administrativo" evaluation types.
- Multi-company system: employees belong to companies (PLIHSA, AMMI, MillFoods).

## Brand personality & voice

- User communicates in Spanish; respond in Spanish by default.
- Direct, concise responses with Markdown for key data and step-by-step instructions.

## Visual design & UX direction

- UI stack: JSX + Tailwind CSS + Lucide React icons; avoid extra UI/icon packages unless explicitly requested.
- Layout: lateral menu; evaluation screens use a left panel for employee search/selection and a central document form; sections color-coded (e.g., "Operativo" in orange).
- Company selector in header, top-right, next to the user's name.
- Delete button: admin-type roles see "Eliminar" on evaluation cards for both "Borrador" and "Finalizada" states; confirmation message indicates the current status.
- PDF report: blue/gray palette, header with PLIHSA logo + doc code PL-RH-P-002-F02 (with version and review date); scores as "Puntaje de la meta N: X" with highlighted number; dates in day/month/year.
- PDF pagination (current model): continuous flow — no forced page breaks between sections and no break-lock rules; rows (goals, competencies, comments, resumen) split mid-cell exactly at the bottom margin and continue on the next page, drawing cleanly cut boxes. Page margins strictly respected.
- PDF heights: dynamic from content (compact minimums for headers/short rows); no fixed/min-heights that leave empty space at page bottoms.
- PDF fonts: Unicode-capable; embedded DejaVu Sans (Noto Sans lacked `≥` glyph), loaded before drawing, used for measuring and wrapping.
- Competency block headers in Evaluación Final (form and PDF) show `Competencia Conductual/Habilidad No. X: [nombre definido]`, falling back to number-only when no definition exists.

## Decisions, constraints & rationale

- Auth: role-based; `superadmin` highest tier.
- Backend: Supabase (Auth + DB + storage for uploaded signed PDFs). User creation: register in Supabase Auth, then insert into users table with role.
- Superadmin accounts: `kenneth@plihsa.com`; `jorge.castillo@plihsa.com`, same privileges.
- Evaluación Final workflow (Operativo): "Nueva Definición" → scores/comments → "Guardar Borrador" → generate PDF → upload signed PDF (Pendiente de Firma) → "Finalizado". Status filters on main screen.
- PDF generation: native text-based PDF (user-requested), selectable/searchable; PLIHSA logo as image; wired to "Guardar y PDF"; DB record is source of truth; signed PDF stored in Supabase storage as evidence.
- PDF rebuilt section-by-section from a stripped-down header-only base, following a reference template ("la plantilla"); each new section added without altering previously built ones.
- PDF sections done: header, goals, competencies, Resumen Final (60/40 weighted promedios), Plan de Desarrollo, signatures. Suma/Promedio via shared function; shared/common height for blue label + gray value rows so they stay aligned on wrap.
- DB tables for Evaluación Final: `final_administrative_evaluations`, `final_evaluation_competencies`, goal-score tables per employee type: `final_evaluation_individual_goals` (administrativo) and a mirrored operative table.
- Competency definitions live in `competency_behaviors` (administrativos) and `operative_safety_standards` (operativos), linked to the employee's definition; form and PDF both load from these.
- Persistence fixes (applied): competencies save/load per employee_type (mirrored table for operativos); goal scores save/load to per-type goals table; load-order race fixed (`handleSelectEmployee` → `loadDefinitionForEmployee` must respect saved data).
- Deletion of finalized evaluations: allowed for admin-type roles; DB policies already permitted it for both evaluation types — only the listing UI hid the button for "Finalizada"; deletion is logged in audit history.
- "Medición y resultados" DB field cleaned (emptied across the 4 goal tables, 494 records); content merged into "Descripción de la meta" beforehand.
- Test employee: "Datos Prueba" (EMP-000), active, tipo "operativo", PLIHSA.
- Evaluación Final employee filter: only active-session-company employees matching employee_type; common issue is a different active company in header.
- Pre-existing TS errors in other screens (goal definitions, attachments) unrelated to PDF generator.

## Open questions & assumptions

- Full role list and exact users-table schema not inferred beyond admin/superadmin/RRHH.
- Other evaluation phases and non-Operativo workflows not documented.
- Whether employees can belong to multiple companies unconfirmed.
- Whether "Medición y resultados" field should be removed from the form/UI going forward (only DB cleaned so far).
- Awaiting user feedback on: continuous-flow pagination (mid-cell row splits, filled pages to bottom margin), deletion of finalized evaluations, `≥` glyph rendering, and competency headers — after that, PDF sections are complete pending user validation.
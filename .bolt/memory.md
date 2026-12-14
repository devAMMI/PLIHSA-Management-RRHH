# Project memory

## Product intent & audience

- Node.js + Vite + React starter, evolved into an HR/employee evaluation system for the company PLIHSA.
- Auth with role-based access control; `superadmin` is the highest privilege tier; admin-type roles include admin, superadmin, RRHH; "jefe" role exists (sees subordinates and own evaluations, not admin-tier).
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
- PDF pagination: continuous flow — no forced page breaks between sections; rows split mid-cell exactly at the bottom margin and continue cleanly on the next page; margins strictly respected.
- PDF heights: dynamic from content (compact minimums); no fixed/min-heights leaving empty space. Section titles dynamic, page-break if they don't fit.
- PDF fonts: embedded DejaVu Sans (Unicode, has `≥`), loaded before drawing; measure text in the same style it will be drawn (bold labels measured bold) so boxes fit.
- Blue label + gray value rows share common height to stay aligned on wrap.
- Competency block headers (form and PDF) show `Competencia Conductual/Habilidad No. X: [nombre definido]`, number-only fallback when undefined.

## Decisions, constraints & rationale

- Auth: role-based; `superadmin` highest tier.
- Backend: Supabase (Auth + DB + storage for uploaded signed PDFs). User creation: register in Supabase Auth, then insert into users table with role.
- Superadmin accounts: `kenneth@plihsa.com`; `jorge.castillo@plihsa.com`.
- Evaluación Final workflow (Operativo): "Nueva Definición" → scores/comments → "Guardar Borrador" → generate PDF → upload signed PDF (Pendiente de Firma) → "Finalizado". Status filters on main screen.
- PDF generation: native text-based PDF (user-requested), selectable/searchable; PLIHSA logo as image; wired to "Guardar y PDF"; DB record is source of truth; signed PDF stored in Supabase storage as evidence.
- PDF rebuilt section-by-section from a stripped-down header-only base, following a reference template ("la plantilla"); each new section added without altering previously built ones.
- PDF sections complete: header, goals, competencies, Resumen Final (60/40 weighted promedios), Plan de Desarrollo (2–3 development needs), signatures.
- DB tables for Evaluación Final: `final_administrative_evaluations`, `final_evaluation_competencies`, goal-score tables per employee type: `final_evaluation_individual_goals` (administrativo) and mirrored operative table. Operative definition form also writes to `operative_evaluations`.
- Competency definitions live in `competency_behaviors` (administrativos) and `operative_safety_standards` (operativos), linked to the employee's definition; form and PDF both load from these.
- Deletion of finalized evaluations: allowed for admin-type roles; DB policies already permitted it for both evaluation types — only the listing UI hid the button for "Finalizada"; deletion is logged in audit history.
- "Medición y resultados" DB field cleaned (emptied across the 4 goal tables, 494 records); content merged into "Descripción de la meta" beforehand.
- Test employee: "Datos Prueba" (EMP-000), active, tipo "operativo", PLIHSA.
- Evaluación Final employee filter: only active-session-company employees matching employee_type; common issue is a different active company in header.
- RLS on `operative_evaluations` (applied fix): policies now let a jefe view/update evaluations of direct subordinates even when the evaluation's "jefe inmediato" field is empty; previously an evaluation saved without jefe became invisible/un-updatable to its jefe, causing "row violates row-level security" on save. Also backfilled empty jefe fields across operative evaluations from each employee's actual boss.
- Diagnosing RLS errors: policies allow the role but still block — check session-context simulation, existing row ownership (jefe field), and upsert-vs-insert path.
- Pre-existing TS errors in other screens (goal definitions, attachments) unrelated to PDF generator.

## Open questions & assumptions

- Full role list and exact users-table schema not inferred beyond admin/superadmin/RRHH/jefe; how jefe–subordinate relation is stored not fully documented.
- Other evaluation phases and non-Operativo workflows not documented.
- Whether employees can belong to multiple companies unconfirmed.
- Whether "Medición y resultados" field should be removed from the form/UI going forward (only DB cleaned so far).
- Whether saving an evaluation without assigning a jefe should be prevented in the UI to avoid recurrence.
- Awaiting user validation of the continuous-flow PDF; all PDF sections complete; user can publish with Publish → Update once satisfied.
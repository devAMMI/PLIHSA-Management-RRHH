# Project memory

## Product intent & audience

- Node.js + Vite + React starter, evolved into an HR/employee evaluation system for the company PLIHSA.
- Auth with role-based access control; `superadmin` is the highest privilege tier.
- Core domain: employee evaluations with multi-phase flow ("Evaluación Final" is Fase 3), with "Operativo"/"Administrativo" evaluation types.
- Multi-company system: employees belong to companies (PLIHSA, AMMI, MillFoods).

## Brand personality & voice

- User communicates in Spanish; respond in Spanish by default.
- Direct, concise responses with Markdown for key data and step-by-step instructions.

## Visual design & UX direction

- UI stack: JSX + Tailwind CSS + Lucide React icons; avoid extra UI/icon packages unless explicitly requested.
- Layout: lateral menu; evaluation screens use a left panel for employee search/selection and a central document form; sections color-coded (e.g., "Operativo" in orange).
- Company selector in header, top-right, next to the user's name.
- PDF report: blue/gray palette, header with PLIHSA logo + doc code PL-RH-P-002-F02 (with version and review date); scores as "Puntaje de la meta N: X" with highlighted number; dates in day/month/year.
- PDF layout rules: automatic measurement to avoid orphaned titles, split rows, overlapping content; page breaks only when content no longer fits; text blocks must fit fully inside bordered boxes (inner content box with own margins and auto height from content).
- PDF fonts: must be Unicode-capable; use an embedded Unicode font, loaded before drawing, and use it for both measuring and wrapping so line widths are accurate.

## Decisions, constraints & rationale

- Auth: role-based; `superadmin` highest tier.
- Backend: Supabase (Auth + DB + storage for uploaded signed PDFs). User creation: register in Supabase Auth, then insert into users table with role.
- Superadmin accounts: `kenneth@plihsa.com`; `jorge.castillo@plihsa.com` (password `Zerreitug@15`), same privileges.
- Evaluación Final workflow (Operativo): "Nueva Definición" → scores/comments → "Guardar Borrador" → generate PDF → upload signed PDF (Pendiente de Firma) → "Finalizado". Status filters on main screen.
- PDF generation: native text-based PDF (user-requested), selectable/searchable; PLIHSA logo as image; wired to "Guardar y PDF"; DB record is source of truth; signed PDF stored in Supabase storage as evidence.
- PDF rebuilt section-by-section from a stripped-down header-only base, following a reference template ("la plantilla"); each new section added without altering previously built ones.
- Header (done): logo + title, doc code/version/review date, employee data, antigüedad/jefe/fecha, rating scale box (exact user-provided wording). Inner white content box, margins, auto height.
- Goals section (done): "EVALUACION METAS INDIVIDUALES (Valor 60%)" — centered title in blue band; per-goal three-column block; Suma and Promedio rows.
- Competencies section (done): new page, "EVALUACION COMPETENCIAS CONDUCTUALES Y HABILIDADES TECNICAS (Valor 40%)", same three-column structure, Jefe Inmediato / Colaborador comment boxes, Suma and Promedio rows (shared function reused with goals).
- Resumen Final (done): two summary boxes (colaborador/Jefe); promedio metas × 60%, promedio competencias × 40%, promedio total, scale criterion auto-computed. Blocks measured before drawing; jump page whole if not fitting.
- Plan de Desarrollo section (done): three plan blocks (necesidad, cómo abordarlo, periodo/seguimiento); whole-block page jumps.
- Page-break rule: measure title and each block; never split mid-block. Suma/Promedio via shared function. Shared/common height for blue label + gray value rows so they stay aligned on wrap.
- Remaining PDF section: signatures.
- Unicode font (final fix, applied): the initially embedded Noto Sans was a subset lacking the `≥` glyph — replaced with DejaVu Sans, which includes it; generator updated and unused NotoSans files removed. DB always stored `≥` correctly; it was purely a font rendering issue. Pending user confirmation (regenerate Meta 4 PDF).
- Test employee: "Datos Prueba" (EMP-000), active, tipo "operativo", PLIHSA.
- Evaluación Final employee filter: only active-session-company employees matching employee_type; common issue is a different active company in header.
- Pre-existing TS errors in other screens (goal definitions, attachments) unrelated to PDF generator.
- DB tables for Evaluación Final: `final_administrative_evaluations`, `final_evaluation_competencies`, and goal-score tables per employee type: `final_evaluation_individual_goals` (administrativo) and a mirrored operative table.
- Goal-score persistence fix (applied): form saves/loads goal scores to the per-type goals table; load-order race fixed (`handleSelectEmployee` → `loadDefinitionForEmployee` must respect saved data).

## Open questions & assumptions

- Roles beyond `superadmin` unknown; exact schema of the users table not inferred.
- Other evaluation phases and non-Operativo workflows not documented.
- Whether employees can belong to multiple companies unconfirmed.
- Awaiting user confirmation that `≥` now renders in the PDF after switching to DejaVu Sans, then proceed to the signatures section.
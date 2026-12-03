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

## Decisions, constraints & rationale

- Auth: role-based; `superadmin` highest tier.
- Backend: Supabase (Auth + DB + storage for uploaded signed PDFs). User creation: register in Supabase Auth, then insert into users table with role.
- Superadmin accounts: `kenneth@plihsa.com`; `jorge.castillo@plihsa.com` (password `Zerreitug@15`), same privileges.
- Evaluación Final workflow (Operativo): "Nueva Definición" → scores/comments → "Guardar Borrador" → generate PDF → upload signed PDF (Pendiente de Firma) → "Finalizado". Status filters on main screen.
- PDF generation: native text-based PDF (user-requested), selectable/searchable, replicating old html2canvas+jsPDF capture; PLIHSA logo as image; wired to "Guardar y PDF"; DB record is source of truth; signed PDF stored in Supabase storage as evidence.
- Goals data auto-populates from Fase 1 goal definitions.
- PDF is rebuilt section-by-section from a stripped-down header-only base, following a reference capture/template ("la plantilla"), same format each section; each new section added without altering previously built ones.
- Header (done): logo + title, doc code/version/review date, employee data, antigüedad/jefe/fecha, rating scale box (exact user-provided wording: Excede Expectativas 10 / Cumple 8-9 / Desempeño a Mejorar 6-7 / Debajo 1-5, with full descriptions). Inner white content box, margins, content-measured width, auto height.
- Goals section (done): "EVALUACION METAS INDIVIDUALES (Valor 60%)" below the scale — centered title in blue band; per goal a three-column block (blue labels, score with criterion and comments, column with Meta No., Medición y Resultados, Descripción de la meta); ends with Suma and Promedio rows.
- Competencies section (done): opens on a new page of the same document after goals: "EVALUACION COMPETENCIAS CONDUCTUALES Y HABILIDADES TECNICAS (Valor 40%)". Same template structure: per competency a three-column block (blue labels Calificación Escala Numérica / Calificación según el criterio; score with criterion; right side "Competencia Conductual/Habilidad No. N" with Explicación below), then Jefe Inmediato / Colaborador comment boxes, ending with Suma and Promedio rows. Data pulled from the form (competencies + comments).
- Page-break rule: measure title and each block before drawing; if a block doesn't fit fully, jump to next page — blocks never split mid-block. Suma/Promedio rows computed via a shared function reused by goals and competencies sections.
- Remaining sections still to rebuild: summaries, weighted total (goals 60% + competencies 40%), development plan (3 blocks), signatures.
- Test employee: "Datos Prueba" (EMP-000), active, tipo "operativo", PLIHSA.
- Evaluación Final employee filter: only active-session-company employees matching employee_type; common issue is a different active company in header.
- Pre-existing TS errors in other screens (goal definitions, attachments) unrelated to PDF generator.

## Open questions & assumptions

- Roles beyond `superadmin` unknown; exact schema of the users table not inferred.
- Other evaluation phases and non-Operativo workflows not documented.
- Whether employees can belong to multiple companies unconfirmed.
- Awaiting user review of the new competencies page (fit, spacing, texts) before continuing with summaries/weighted total/signatures.
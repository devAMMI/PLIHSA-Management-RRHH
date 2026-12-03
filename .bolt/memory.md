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
- Current PDF target structure: header/employee data/rating scale box, then competencies, summaries, weighted total (goals 60% + competencies 40%), development plan (3 blocks), signatures.
- **Current state: PDF generator stripped down to only the header section per user request ("borra todo solo genera el encabezado como la captura")** — only: logo + title, doc code/version/review date, employee data, antigüedad/jefe/fecha, and rating scale box. All goals, competencies, summaries, development plan, and signatures removed; data sent to PDF simplified so no other path adds content.
- Rating scale box (current exact wording, user-provided): Excede Expectativas (10): "Consistentemente desempeña y cumple los requerimientos más allá de los estándares, entregando resultados de alta calidad y excelencia." / Cumple Expectativas (8-9): "Consistentemente desempeña y cumple los requerimientos, entregando calidad en los resultados." / Desempeño a Mejorar (6-7): "No es consistente en el desempeño y cumplimiento de los requerimientos o entrega de resultados, pero demuestra deseo de mejorar su desempeño para cumplir los requerimientos y entregar resultados de calidad." / Debajo de Expectativas (1-5): "Falla consistentemente en el desempeño y cumplimiento de los requerimientos y no entrega resultados de calidad".
- Latest fix: rating scale box reworked with an inner white content box, top/bottom margins, content-measured text width, and auto height from all lines so the four descriptions fit fully inside the border. Project compiles.
- Test employee: "Datos Prueba" (EMP-000), active, tipo "operativo", PLIHSA.
- Evaluación Final employee filter: only active-session-company employees matching employee_type; common issue is a different active company in header.
- Pre-existing TS errors in other screens (goal definitions, attachments) unrelated to PDF generator.

## Open questions & assumptions

- Roles beyond `superadmin` unknown; exact schema of the users table not inferred.
- Other evaluation phases and non-Operativo workflows not documented.
- Whether employees can belong to multiple companies unconfirmed.
- Awaiting user review of header-only PDF (with fixed rating scale box) before deciding whether to rebuild remaining sections (goals, competencies, summaries, signatures) on this base.
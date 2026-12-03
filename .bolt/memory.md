# Project memory

## Product intent & audience

- Node.js + Vite + React starter project, evolved into an HR/employee evaluation system for the company PLIHSA.
- Includes authentication/authorization with role-based access control; `superadmin` is the highest privilege tier.
- Core domain: employee evaluations with multi-phase flow (e.g., "Evaluación Final" is Fase 3), with "Operativo" (and "Administrativo") evaluation types.
- Multi-company system: employees belong to companies (e.g., PLIHSA, AMMI, MillFoods).

## Brand personality & voice

- User communicates in Spanish; respond in Spanish by default unless the user switches.
- Assistant responses should be direct and concise, using Markdown formatting for key data and step-by-step instructions.

## Visual design & UX direction

- UI stack: JSX + Tailwind CSS + Lucide React icons; avoid extra UI/icon packages unless explicitly requested.
- App layout: lateral menu navigation; evaluation screens use a left panel for employee search/selection and a central document form; sections color-coded (e.g., "Operativo" section in orange).
- Company selector lives in the header, top-right, next to the user's name.
- PDF report style: blue/gray palette, header with PLIHSA logo + doc code PL-RH-P-002-F02; scores displayed as "Puntaje de la meta N: X" with highlighted number; dates in day/month/year format.

## Decisions, constraints & rationale

- Auth model: role-based with `superadmin` as the highest privilege tier.
- Backend: Supabase (Auth + database + storage for uploaded signed PDFs). User creation is two steps: register in Supabase Auth, then insert into the system users table with role assignment.
- Known superadmin accounts:
  - `kenneth@plihsa.com` (role: `superadmin`), total access.
  - `jorge.castillo@plihsa.com` (role: `superadmin`, password: `Zerreitug@15`), created to match Kenneth's privileges.
- Evaluación Final workflow (Operativo): "Nueva Definición" → fill scores/comments → "Guardar Borrador" (Borrador) → generate PDF → upload signed PDF (Pendiente de Firma) → "Finalizado". Status filters exist on the main screen (e.g., "Pendiente Firma", "Finalizadas").
- PDF generation: migrated from html2canvas+jsPDF image capture to a **native text-based PDF template** (user-requested). Design replicates the old capture: same colors, fields, and info. Text is real/selectable/searchable; PLIHSA logo inserted as image.
- PDF template behavior: cells auto-grow to fit content (long names/comments/descriptions no longer truncate); blocks that don't fit a page continue onto the next page. Wired into the "Guardar y PDF" button; the database record remains the source of truth — regenerating after edits updates the PDF. Uploaded signed PDF stored in Supabase storage as evidence.
- PDF structure: P1 — header, employee data, rating scale, 5 individual goals (score 1-10, criterion, boss/collaborator comments, description, measurement), sum/average. P2 — 5 competencies + technical skills with scores/comments, sum/average. P3 — summaries, weighted total (goals 60% + competencies 40%), development plan (3 blocks), signature areas with dates (boss, collaborator, HR).
- Goals data auto-populates from the goal definitions saved in Fase 1.
- Test employee: "Datos Prueba" (EMP-000), active, tipo "operativo", company PLIHSA.
- Employee selection filters: Evaluación Final form only shows employees of the active session company with matching employee_type; a common "employee not appearing" cause is a different active company in the header.

## Open questions & assumptions

- Full set of roles beyond `superadmin` is unknown.
- Exact schema of the system users table not yet inferred.
- Other evaluation phases (before Fase 3) and non-Operativo evaluation workflows not yet documented.
- Whether employees can belong to multiple companies is unconfirmed.
- User has not yet reviewed the new native-text PDF output; adjustments may follow their visual check.
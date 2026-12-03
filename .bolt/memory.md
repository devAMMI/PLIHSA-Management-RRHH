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

## Decisions, constraints & rationale

- Auth model: role-based with `superadmin` as the highest privilege tier.
- Backend: Supabase (Auth + database + storage for uploaded signed PDFs). User creation is two steps: register in Supabase Auth, then insert into the system users table with role assignment.
- Known superadmin accounts:
  - `kenneth@plihsa.com` (role: `superadmin`), total access.
  - `jorge.castillo@plihsa.com` (role: `superadmin`, password: `Zerreitug@15`), created to match Kenneth's privileges.
- Evaluación Final workflow (Operativo): "Nueva Definición" → fill scores/comments → "Guardar Borrador" (Borrador) → generate PDF → upload signed PDF (Pendiente de Firma) → "Finalizado". Status filters exist on the main screen (e.g., "Pendiente Firma", "Finalizadas").
- PDF generation: html2canvas + jsPDF; the PDF is an image-based capture of the on-screen document (text not selectable), not a text-based template. Content split into 3 pages via `data-pdf-page` markers, captured at 2x scale into letter-size vertical PDF. UI controls hidden before capture. Filename: `Evaluacion_Final_Operativo.pdf` / `Evaluacion_Final_Administrativo.pdf`. Trade-off explained to user; selectable-text PDF would require a different generation method (offered, not requested).
- The PDF is only a visual copy; source of truth is the database record. Regenerating after edits updates the PDF. The uploaded signed PDF is stored in Supabase storage as evidence attached to the evaluation.
- PDF structure: P1 — header (PLIHSA logo, doc code PL-RH-P-002-F02), employee data (auto-filled from selection), rating scale, 5 individual goals (score 1-10, auto criterion, boss/collaborator comments, description, measurement), goals sum/average. P2 — 5 competencies + technical skills with scores/comments, sum/average. P3 — summaries, weighted total (goals 60% + competencies 40%), development plan (3 blocks), signature areas with dates (boss, collaborator, HR).
- Goals data auto-populates from the goal definitions saved in Fase 1.
- Test employee: "Datos Prueba" (EMP-000), active, tipo "operativo", company PLIHSA.
- Employee selection filters: Evaluación Final form only shows employees of the active session company with matching employee_type; a common "employee not appearing" cause is a different active company in the header.

## Open questions & assumptions

- Full set of roles beyond `superadmin` is unknown.
- Exact schema of the system users table not yet inferred.
- Other evaluation phases (before Fase 3) and non-Operativo evaluation workflows not yet documented.
- Whether employees can belong to multiple companies is unconfirmed.
- Whether user will eventually request selectable-text (searchable) PDFs is pending their decision.
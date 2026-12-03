# Project memory

## Product intent & audience

- Node.js + Vite + React starter project, evolved into an HR/employee evaluation system for the company PLIHSA.
- Includes authentication/authorization with role-based access control; `superadmin` is the highest privilege tier.
- Core domain: employee evaluations with multi-phase flow (e.g., "Evaluación Final" is Fase 3), with "Operativo" (operational) evaluation types.

## Brand personality & voice

- User communicates in Spanish; respond in Spanish by default unless the user switches.
- Assistant responses should be direct and concise, using Markdown formatting for key data and step-by-step instructions.

## Visual design & UX direction

- No specific visual design inferred yet beyond `.bolt/prompt` guidance (beautiful, production-worthy, not cookie-cutter).
- UI stack: JSX + Tailwind CSS + Lucide React icons; avoid extra UI/icon packages unless explicitly requested.
- App layout inferred: lateral menu navigation; evaluation screens use a left panel for employee search/selection and a central document form; sections color-coded (e.g., "Operativo" section in orange, right side).

## Decisions, constraints & rationale

- Auth model: role-based with `superadmin` as the highest privilege tier.
- Backend: Supabase (Auth + database). User creation is a two-step process: register in Supabase Auth, then insert into the system users table with role assignment.
- Known superadmin accounts:
  - `kenneth@plihsa.com` (role: `superadmin`), total access to all system functions.
  - `jorge.castillo@plihsa.com` (role: `superadmin`, password: `Zerreitug@15`), total access, created to match Kenneth's privileges.
- Evaluation Final workflow (Operativo): create via "Nueva Definición" → fill scores/comments → "Guardar Borrador" (status: Borrador) → generate PDF from form → upload signed PDF (status: Pendiente de Firma) → mark "Finalizado".
- Evaluation status filters exist on the Evaluación Final main screen (e.g., "Pendiente Firma", "Finalizadas").
- Test employee exists: "Datos Prueba" (code EMP-000), active; used for testing evaluations.
- Framework constraint: Vite + React; no additional UI theme or icon libraries beyond Lucide React unless necessary.

## Open questions & assumptions

- Full set of roles beyond `superadmin` is unknown (e.g., admin, user, editor).
- Exact schema of the system users table (column names, role field name) not yet inferred.
- Other evaluation phases (before Fase 3) and their workflows not yet documented; whether non-Operativo evaluation types differ is unconfirmed.
- Whether superadmin credentials are seeded or manually created is partially resolved — at least some are created manually.
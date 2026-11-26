# Project memory

## Product intent & audience

- Node.js + Vite + React starter project.
- Includes an authentication/authorization system with role-based access control.
- Roles include at least `superadmin` with full system access.

## Brand personality & voice

- User communicates in Spanish; respond in Spanish by default unless the user switches.
- Assistant responses should be direct and concise, using Markdown formatting for key data.

## Visual design & UX direction

- No specific visual design inferred yet beyond `.bolt/prompt` guidance (beautiful, production-worthy, not cookie-cutter).
- UI stack: JSX + Tailwind CSS + Lucide React icons; avoid extra UI/icon packages unless explicitly requested.

## Decisions, constraints & rationale

- Auth model: role-based with `superadmin` as the highest privilege tier.
- Backend: Supabase (Auth + database). User creation is a two-step process: register in Supabase Auth, then insert into the system users table with role assignment.
- Known superadmin accounts:
  - `kenneth@plihsa.com` (role: `superadmin`), total access to all system functions.
  - `jorge.castillo@plihsa.com` (role: `superadmin`, password: `Zerreitug@15`), total access, created to match Kenneth's privileges.
- Framework constraint: Vite + React; no additional UI theme or icon libraries beyond Lucide React unless necessary.

## Open questions & assumptions

- Full set of roles beyond `superadmin` is unknown (e.g., admin, user, editor).
- Whether superadmin credentials are seeded, env-configured, or created manually via Supabase + DB inserts is partially resolved — at least some are created manually.
- Exact schema of the system users table (column names, role field name) not yet inferred.
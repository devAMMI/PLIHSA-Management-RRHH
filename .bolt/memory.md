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
- Known superadmin account: `kenneth@plihsa.com` (role: `superadmin`), has total access to all system functions.
- Framework constraint: Vite + React; no additional UI theme or icon libraries beyond Lucide React unless necessary.

## Open questions & assumptions

- Full set of roles beyond `superadmin` is unknown (e.g., admin, user, editor).
- Authentication mechanism (JWT, sessions, OAuth, etc.) not yet confirmed.
- Backend/database layer details not yet inferred.
- Whether the superadmin credentials are seeded, env-configured, or created via a setup script is unknown.
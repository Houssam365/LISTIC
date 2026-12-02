# 0007 — Authentication: university SSO (OIDC) target, bearer token meanwhile

Status: Accepted as an interim default (set on 2026-10-12 under delegated authority); needs the university IT to issue an OIDC client.

## Context
Every route is unauthenticated (audit S-01). The lab already has institutional identities; local accounts would mean storing passwords and managing resets. The browser must never hold secrets.

## Decision
- **Target:** university SSO through OpenID Connect, validated server-side. Roles come from SSO groups: `viewer`, `reviewer` (approves links, merges and enrichments), `admin`. Local accounts are only a fallback for external collaborators.
- **Interim, implemented:** `backend/auth.py` gates the state-changing sync routes with `Authorization: Bearer <LISTIC_ADMIN_TOKEN>`. While the variable is unset the routes stay open and the backend logs a warning at startup (local development only).
- Intelligence endpoints are default-deny: they do not ship before SSO and roles exist.

## Consequences
- Setting `LISTIC_ADMIN_TOKEN` makes the dashboard sync buttons answer 401, because the token must not be placed in the browser. Run syncs from a scheduled job or an API client until SSO exists.
- Read routes stay open until SSO lands, so S-01 is reduced but not closed.
- Needed from the lab: OIDC issuer, client id, redirect URIs and the group-to-role mapping.

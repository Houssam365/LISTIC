---
description: "Use when writing or modifying Python backend code or React frontend code in LISTIC. Covers repository conventions, typing, async Mongo access, logging, configuration and frontend API access."
applyTo: "backend/**/*.py, frontend/src/**"
---
# Coding instructions

## Backend (Python, FastAPI)
- Target Python 3.11 (Docker image); the local venv may be newer, so avoid features beyond 3.11 unless the Dockerfile is updated.
- Type-hint all new functions; request and response bodies are Pydantic models. New routes declare `response_model`.
- Async I/O only on request paths: Motor for MongoDB, `httpx.AsyncClient` for HTTP. No blocking calls in route handlers.
- Get the database through FastAPI dependencies in new code; do not add to the module-global `db` in `main.py`.
- Use `logging`, not `print`. Never log secrets, full prompts containing personal data, or API keys.
- Configuration comes from environment variables with documented defaults; no developer-specific paths.
- Put name normalisation in one shared helper; do not add another copy of `normalize_name`/`names_match`. Prefer identifiers over name matching; name-only matches are proposals.
- Never build Mongo queries from raw user-supplied dicts; validate types and use field whitelists.
- External calls: timeout, retry with back-off, pagination (cursor where available), user-agent, and caching or persisted snapshots. No silent truncation: return or log when a limit is hit.
- No side effects on `GET`. State-changing endpoints use `POST`/`PUT`/`DELETE` behind authentication.
- Keep new code under `backend/intelligence/` or a clearly named service module; avoid growing `main.py`.

## Frontend (React 19, Vite, Tailwind)
- Function components and hooks; reuse existing patterns in `frontend/src/components`.
- All backend access goes through `src/lib/api.js`; the base URL must come from `import.meta.env.VITE_API_URL` (fallback to the current default only for local development).
- The browser never calls third-party scholarly APIs or model vendors directly and never holds API keys.
- AI results render with source links, confidence and a badge for the statement kind (Source fact, Deterministic calculation, AI inference, Hypothesis, Human-validated). Never render an AI inference as plain fact.
- Handle loading, empty and error states; surface `insufficient_evidence` explicitly.
- Run `npm run lint` before finishing frontend changes.

## General
- Keep changes small and focused; do not refactor unrelated code.
- Update `docs/audit/` or `.github/knowledge/` when a change alters documented behaviour.

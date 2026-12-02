# LISTIC Intelligence — agent guidance

This repository is being turned from a research dashboard into an evidence-first research-intelligence platform (not a chatbot). Before AI-related work, read:

- `.github/knowledge/vision.md` and `.github/knowledge/research-intelligence.md` (principles, four statement kinds, output contract)
- `docs/audit/` (verified audit of the current code, data and risks; `limitations.md` lists open issues)
- `.github/instructions/` (`ai.md`, `architecture.md`, `security.md`, `coding.md`, `testing.md`)
- `.github/knowledge/decisions/` (ADRs)

Non-negotiables: provider abstraction (no vendor SDK in feature code), every AI output carries sources, confidence, provenance and a reasoning summary, no researcher performance scoring, agents are read-only and propose-only, no secrets in code or the browser.

New intelligence code goes in `backend/intelligence/`. Agent role specs are in `.github/agents/`. Reviewed project memory is in `.github/memory/`.

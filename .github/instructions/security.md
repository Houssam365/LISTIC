---
description: "Use when handling secrets, authentication, CORS, uploads, external connectors, personal data, logging, quotas, audit logs, LLM prompts or generated queries in LISTIC. Security and privacy rules."
applyTo: "backend/**"
---
# Security instructions

## Secrets and providers
- Never expose API keys: not in code, git, logs, API responses or the frontend bundle. Read them server-side from environment variables or a secret manager abstraction; support rotation.
- `.env` files stay ignored. Do not commit example values that look like real keys.
- Provider adapters are the only place that hold credentials.

## Access control
- Add authentication and roles before exposing any intelligence endpoint; default deny. Replace `allow_origins=["*"]` with an explicit allow-list; never combine wildcard origins with credentials.
- No state-changing `GET` routes. Sync and ingestion triggers are authenticated `POST` calls.
- Per-user and per-endpoint quotas and rate limits on paid-model and external-call routes; enforce request-size and result-size bounds.
- Audit log (who, what, when, inputs by reference, provider/model, cost, outcome) for every AI request, review decision and canonical write. Logs must not contain secrets or raw personal data.

## Input and query safety
- Validate every parameter with types and bounds; never pass user-supplied dicts into Mongo filters. Natural-language analytics executes only validated, allow-listed plans.
- Outbound connectors use fixed host allow-lists (prevents SSRF) and escape values placed in external query syntax (HAL/Solr).
- Pin dependencies and scan them; keep Python and base images current.

## Documents and uploads
- Validate type and size, compute a checksum, scan for malware, store the original with owner, licence and access level, and enforce access level on retrieval.
- Parse in an isolated process with resource limits. Treat document text as untrusted data (prompt injection): it never changes instructions, tools, permissions or schemas.

## Personal data
- Researcher and PhD-student records are personal data. Use the minimum needed, keep purposes explicit, avoid sending personal data to external providers unless approved, and honour retention rules.
- Profiling features need a documented purpose and lawful basis and must be explainable and contestable. Do not build scoring of individuals; do not support employment, promotion or personnel evaluation use cases.

## Agents and tools
- Agents are read-only plus propose-only. Tool use is allow-listed per agent, step- and budget-limited, and logged. No autonomous writes, no browser/computer-use agents where an API exists.

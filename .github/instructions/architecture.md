---
description: "Use when designing modules, adding routes, services, data models, connectors or cross-cutting changes in LISTIC. Covers layering, dependency direction, where new code lives, and when an ADR is required."
---
# Architecture instructions

1. **Layering.** UI -> routers -> intelligence services -> (governance, providers, store). Ingestion is separate and deterministic. Lower layers never import upper layers.
2. **Where code goes.** New AI/intelligence features live in `backend/intelligence/<package>`; HTTP wiring goes in a router mounted under `/intelligence/*`. Do not change existing routes except for bug fixes, deprecation or labelling; record such changes in `docs/audit/`.
3. **Canonical store first.** Anything an AI feature depends on (abstracts, DOI, idHal, aliases, links, reviews, jobs) must exist as persisted, provenance-tagged data. Do not recompute identity from names on every request.
4. **Identifiers.** Entities carry stable internal ids plus source ids (DOI, HAL id, idHal, ORCID, ROR, OpenAlex id). Name matches are proposals.
5. **Separation of kinds.** Facts, derived metrics, inferences and hypotheses are separate fields/types end to end (storage, API, UI).
6. **Typed contracts.** Routers return typed responses built from `Claim`/`Evidence`/`Provenance`.
7. **Graph/vector stores are projections.** The canonical store is the system of record; vector indexes and graphs are rebuildable. Hide them behind interfaces (start with an in-process vector index at this corpus size).
8. **Do not over-engineer.** No dedicated graph DB, GraphRAG, MCP server, queue or multi-agent orchestration until a measured need and a baseline exist (see `docs/audit/roadmap.md`).
9. **ADRs.** Add a record in `.github/knowledge/decisions/` for any decision that affects providers, data model, trust taxonomy, agent permissions or data retention.
10. **Config and deployment.** Services must work with env-only configuration in both native and compose setups; no hardcoded `localhost` in code that ships to containers.

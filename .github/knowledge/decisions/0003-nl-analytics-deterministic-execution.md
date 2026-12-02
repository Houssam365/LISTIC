# 0003 — Natural-language analytics: model plans, backend executes

Status: Accepted (from the project mission statement).

## Context
Administrators want questions like "Which projects produced no papers since 2024?" answered with charts. Letting a model run queries directly is unsafe and not reproducible.

## Decision
The model produces a **query plan** in an allow-listed DSL (collections, fields, operators and aggregations whitelisted). The backend validates the plan, shows it to the user, executes it deterministically (Mongo aggregation built by code, not by the model), and returns data plus chart specification. The explanation cites the plan and the result.

## Consequences
- Invalid or out-of-allow-list plans are rejected before execution; read-only by construction.
- Results are reproducible and comparable to dashboard totals.
- The DSL and field whitelist are versioned and covered by tests.
- Requires indexes and stable fields first (`docs/audit/database.md`).

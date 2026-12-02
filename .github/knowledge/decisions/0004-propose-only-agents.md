# 0004 — Propose-only agents with a validation gate

Status: Accepted (from the project mission statement).

## Context
Specialised agents (research, funding, report, graph, document, analytics) will call tools repeatedly. Autonomous writes to canonical data would be unreviewable and risky for personal and research data.

## Decision
Agents may read and may propose changes (merges, links, enrichments, reports). They cannot modify data. A deterministic validator checks each proposal against schema and invariants, and a human approval records a review decision before a canonical write. Every tool call, prompt, model version and cost is logged and replayable; runs are budget-limited.

## Consequences
- Agent definitions in `.github/agents/` are read-only by contract.
- The review queue and audit log are prerequisites for any agent beyond experiments.
- No browser-driving or computer-use agents where an API exists.

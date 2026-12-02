# 0002 — Four-kind trust taxonomy for all outputs

Status: Accepted (from the project mission statement).

## Context
Today the API returns plain dicts mixing source facts, heuristics (name-substring matches) and composite scores (health score, Jaccard percentages) with no labelling (`docs/audit/limitations.md` G-03, G-04).

## Decision
Every statement is exactly one of `verified_fact`, `derived_metric`, `ai_inference`, `hypothesis`, carried by the `Claim` type in `backend/intelligence/governance`. Every AI output includes sources, confidence, provenance and a reasoning summary. Kinds are never mixed in one claim. The UI renders distinct badges.

## Consequences
- New `/intelligence/*` responses are built from `Claim` objects.
- Existing routes are not changed silently; they are either wrapped, deprecated or labelled when touched.
- Derived metrics must disclose formula and inputs.
- "Insufficient evidence" is a valid, preferred response.

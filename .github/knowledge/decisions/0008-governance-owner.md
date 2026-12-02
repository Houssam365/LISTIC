# 0008 — Governance owner for ranking and profiling features

Status: Proposed. A role assignment can only be confirmed by the lab; the interim rules below apply until then.

## Context
ADR 0005 forbids new researcher scoring and requires existing rankings to be reviewed by a governance owner (audit G-02, G-03). No owner is named.

## Decision
- **Proposed owner:** the laboratory director with the scientific council, advised by the university data-protection officer for any personal-data profiling.
- **Interim rules:** no new ranking or score of individuals; existing `/api/analytics/insights` top-researcher fields and `/api/analytics/health-score` stay unchanged and are reviewed by the owner (default recommendation: present counts as descriptive, drop "top" wording, disclose the health-score formula).
- Verified on 2026-10-12: the Oracle omnibar component has no importer in `frontend/src`, so G-01 is not user-visible today. It must not be mounted; deleting it is recommended.

## Consequences
- Person-related features record a purpose and a lawful basis in their review.
- The owner's decision on G-02 and G-03 is recorded as a new ADR that supersedes this one.

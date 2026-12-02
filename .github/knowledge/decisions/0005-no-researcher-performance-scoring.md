# 0005 — No researcher performance scoring

Status: Accepted (from the project mission statement).

## Context
The existing code ranks researchers by publication count (`/api/analytics/insights`, Oracle omnibar "Expert n°1") and exposes a composite lab score (`/api/analytics/health-score`). Profiling personal data to evaluate personal aspects can produce inaccurate or unfair conclusions and is regulated (GDPR automated profiling).

## Decision
New features must not rank or score researchers by quality, potential, productivity or inferred value, and must not be designed for employment, promotion or personnel evaluation. Expertise and collaboration features present evidence (publications, projects, topics) and explanations, ordered by evidence relevance to the user's query. Existing rankings are reviewed with the governance owner and either removed, relabelled as descriptive derived metrics, or restricted.

## Consequences
- Recommendation outputs carry no personal score field.
- The audit items G-02 and G-03 remain open until the governance owner decides.
- Reviews of person-related features include a purpose and lawful-basis note.

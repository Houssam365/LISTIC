# Domain model

Current state (as implemented) is in `docs/audit/entities.md`. This file defines the **target canonical model** that intelligence features should assume. Nothing here is implemented yet unless stated.

## Entities
| Entity | Identity | Core attributes | Source of truth |
|---|---|---|---|
| Researcher | stable internal id plus aliases (name variants, idHal, ORCID) | name, category, contact (already public), themes (derived) | LISTIC source files, confirmed by HAL/ORCID |
| Publication | internal id plus DOI, HAL id, OpenAlex id | title, abstract, year, docType, venue, language, authors (with resolved ids), keywords, URL, licence | HAL first, enriched by OpenAlex/Crossref |
| Project | internal id plus acronym, programme id | title, acronym, period (parsed dates), type, members, partners, funders, keywords | LISTIC project data, CORDIS/ANR |
| Partner | internal id plus ROR | name, country, type | `Partners.json`, ROR |
| Topic | internal id | label, representation (embedding centroid, top terms), time series | derived |
| Funding | internal id | programme, call id, deadline, scope, eligibility | CORDIS, ANR, other approved portals |
| Institution | ROR | name, country | ROR |
| Document | internal id | owner, licence, access level, checksum, pages, extracted record | uploads |

Supporting records: Source snapshot (raw payload with retrieval time), Evidence, Provenance, Review decision (accept/reject/merge with user and time), Job run, Audit log entry, Evaluation label.

## Relations (knowledge graph vocabulary)
| Relation | From -> To | Notes |
|---|---|---|
| AUTHORED | Researcher -> Publication | from resolved author identifiers, not substring names |
| WORKS_ON | Researcher / Project -> Topic | derived; always with supporting publications |
| COLLABORATES_WITH | Researcher <-> Researcher | from co-authorship or shared projects; descriptive only |
| CONTRIBUTES_TO | Researcher / Publication -> Project | attribution with evidence class and review status |
| FUNDED_BY | Project / Publication -> Funding / Partner | from funder metadata |
| RELATED_TO | Topic <-> Topic, Publication <-> Publication | semantic similarity with score |
| REFERENCES | Publication -> Publication | open citations |

Each relation instance stores: evidence list, `ClaimKind`, confidence, provenance, review status (`proposed`, `accepted`, `rejected`).

## Invariants
1. Canonical writes require a recorded review decision when the value is an AI inference.
2. Identifier-based matches take precedence over name matches; name-only matches are proposals with low confidence.
3. Raw source payloads are kept so imports are replayable.
4. Derived metrics store their formula/version.
5. Person-related inferences never produce a ranking of individual quality or potential.

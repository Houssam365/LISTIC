# Integrations

## Implemented today (verified)
| Source | Endpoint | Used for | Persisted | Gaps |
|---|---|---|---|---|
| HAL | `https://api.archives-ouvertes.fr/search/` | publications sync (by author name), project text search, LISTIC facets | `publications` (sync only) | Name-based queries, no cursor paging, no retry; abstract/DOI/idHal/affiliations not requested |
| DBLP | `https://dblp.org/search/publ/api` (JSON) | per-researcher counts | no | Name-based, live per request |
| theses.fr | `https://theses.fr/api/v1/theses/recherche` | PhD cross-check | no (memory only) | Three LISTIC queries, live |
| LISTIC website | `https://www.listic.univ-smb.fr/membres/` | member cross-check | no | Regex scraping |

## Planned sources
Capabilities and constraints below come from the user-provided study (`SRC/...study...pdf`) and must be **re-verified against the provider documentation and terms before implementation**; they are not tested in this repository.

| Source | Planned contribution | Constraint noted in the study |
|---|---|---|
| OpenAlex | Works, authors, institutions, topics, citations, OA links, funders; DOI/ORCID/ROR | Free to start; persistent ids should replace name matching |
| Crossref | DOI metadata, funders, licences | Completeness varies; cursor paging |
| ORCID | Researcher-confirmed identity | Prefer consent-based OAuth over guessing |
| ROR | Institution and partner canonicalisation | Open API; rate limits |
| OpenCitations | Open citation graph | CC0 |
| OpenAIRE Graph | Publications, datasets, software, projects, provenance | Mostly CC-BY, some subsets CC0 |
| CORDIS | EU-funded projects and results | API key and service limits |
| ANR open data | French funded projects and participants | Distinguish history from open calls |
| Unpaywall / OpenAlex OA | Legal open-access location from a DOI | Stay under the documented call volume |
| EU Funding & Tenders portal | Open calls | Use only documented, approved interfaces; no reverse-engineered endpoints |

## Integration rules
1. Every connector is a deterministic ingestion job with pagination, retry/back-off, rate limiting and replayable raw snapshots.
2. Connectors write to staging; canonical records change only through entity resolution plus review.
3. Store source identifiers on every entity (DOI, HAL id, OpenAlex id, ORCID, ROR).
4. Record licence and access level per document; do not embed or summarise content the lab is not permitted to process.
5. Provider API keys are server-side only, loaded by the secret manager, never logged, never sent to the browser.
6. The browser must not call external scholarly APIs directly (today `NetworkGraph.jsx` does).
7. MCP exposure, if ever added, is read-only (`search_publications`, `get_researcher`, `run_analytics`, `find_projects`) with consent and audit.

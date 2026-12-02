# Project memory

Persistent, reviewed knowledge that future agents may read. It is **not** a scratchpad and **not** a cache of model output.

## Folders
| Folder | Holds |
|---|---|
| `entities/` | Reviewed facts about canonical entities (id mappings, alias decisions, merge/reject rulings) |
| `researchers/` | Reviewed, source-cited notes about research themes of a researcher (no personal evaluation) |
| `projects/` | Reviewed project notes: confirmed publication links, partners, funders |
| `topics/` | Accepted topic definitions, labels and merge/split decisions |
| `funding/` | Reviewed funding-source notes, call matches that were accepted or dismissed |
| `reports/` | Provenance manifests of generated reports and their approved versions |
| `evaluations/` | Evaluation runs: dataset version, provider/model, metrics, date, decision |

## Write policy
1. Agents never write here directly. They propose; a human approves; the approved note is committed.
2. Each note starts with frontmatter: `id`, `kind` (`verified_fact`, `derived_metric`, `ai_inference`, `hypothesis`), `sources`, `created`, `validated_by`, `confidence`, `supersedes` (optional).
3. Only `verified_fact` and human-validated items may be used as ground truth. `ai_inference` and `hypothesis` entries must stay labelled and are never promoted by repetition.
4. No secrets, credentials or API keys. No personal data beyond what is already public in the dashboard (name, category, public affiliation). No notes that assess an individual's performance.
5. Notes record the source and retrieval date so they can be re-checked; stale notes are superseded, not edited silently.
6. Evaluation notes must name the golden dataset version and provider/model used so runs are comparable.

Current state: empty by design; the verified baseline lives in `docs/audit/`.

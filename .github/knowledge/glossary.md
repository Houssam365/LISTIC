# Glossary

| Term | Meaning in this project |
|---|---|
| LISTIC | Laboratoire d'Informatique, Systèmes, Traitement de l'Information et de la Connaissance (Université Savoie Mont Blanc) |
| Researcher | A person record in `researchers`; `category` is one of `enseignants_chercheurs`, `chercheurs_associes`, `émérite`, `collaborateurs_benevoles`, `doctorants`, `administratif_et_technique` |
| Doctorant | PhD student; stored in `doctorants` (29) and partly mirrored in `researchers` (11) |
| Project | LISTIC project (Nationaux, Internationaux, Regionaux, Incubation) in `projects` |
| Publication | A HAL record stored in `publications`, keyed by `halId_s` |
| `_unique_id` | Opaque 32-hex id used for researchers, doctorants and projects; not reliably derivable from names |
| `listic_author_ids` | List of researcher `_unique_id` on a publication, assigned by name matching at sync time |
| HAL | French open archive; search API at `api.archives-ouvertes.fr/search/`; fields use Solr suffixes (`_s`, `_i`, `_t`) |
| idHal | HAL author identifier (not stored today) |
| DBLP | Computer-science bibliography, queried live per researcher |
| ADUM / theses.fr | PhD thesis registry used to cross-check doctorants |
| ORCID | Researcher-controlled persistent identifier (planned) |
| ROR | Research Organization Registry id for institutions (planned) |
| OpenAlex, OpenAIRE, Crossref, OpenCitations, CORDIS, ANR | Open scholarly and funding data sources (planned; see `integrations.md`) |
| HCERES | French research evaluation agency; reports to it must not be auto-generated from unverified analytics |
| Evidence | A pointer to a source record or passage supporting a claim (record id, URL, retrieval time, passage/page) |
| Provenance | How a value was obtained: source, retrieval time, original id/URL, transformation/model version |
| Claim | One statement in an output, tagged with a `ClaimKind`, evidence, confidence |
| Verified Fact | Value read directly from a source record (for example "publication X lists author Y") |
| Derived Metric | Deterministic computation over verified facts (for example a count, a Jaccard similarity); formula disclosed |
| AI Inference | Model-generated statement grounded in cited evidence; may be wrong |
| Hypothesis | Model-generated suggestion not supported by direct evidence; must be labelled with counter-evidence where available |
| Attribution | Link between a publication and a project or researcher |
| Entity resolution | Deciding that two records or names refer to the same real-world entity |
| Hybrid search | Lexical (BM25) plus embedding retrieval, optionally reranked |
| NL analytics | Natural-language question compiled by a model into an allow-listed query plan executed deterministically |
| Validation gate | Human or deterministic approval required before any proposed change is written |
| GraphRAG | Retrieval over a derived knowledge graph and community summaries, used only when it beats hybrid retrieval |

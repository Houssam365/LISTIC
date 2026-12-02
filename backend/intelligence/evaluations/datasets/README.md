# Evaluation datasets

No dataset exists yet. AI features are not complete until one does for them.

## Retrieval cases (`retrieval.v<N>.jsonl`)

One JSON object per line, written by a named lab member:

```json
{"id": "q001", "query": "what the researcher would type", "relevant": {"hal-01234567": 2, "hal-07654321": 1}, "annotator": "Full Name"}
```

- `relevant` maps HAL ids to graded gains (2 = clearly answers it, 1 = partly). An empty `relevant` marks an unanswerable query: the system must return nothing.
- Mix French and English queries, short keyword queries and full questions, and include some unanswerable ones.
- Judge candidates independently (HAL, own knowledge), not from the output of the system under test.
- Run: `python -m intelligence.evaluations.lexical_baseline --dataset <file> --version v1 --k 10` (read-only). `load_cases` rejects a missing or blank annotator and duplicate ids.

Conventions (see `.github/instructions/testing.md`):

- One JSONL file per task, named `<task>.v<N>.jsonl`; a new version never overwrites an old one.
- Every case holds an input, the expected ids or labels, and the annotator.
- Labels are produced by lab members, not by a model, and are never derived from the system under test.
- Do not store personal data beyond the public researcher names already in the database.
- Report each run as an `EvalRun` (dataset, dataset version, provider, model, prompt version, metrics).

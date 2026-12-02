# Prompt registry

No production prompts exist yet. Prompts are versioned assets, not inline strings in feature code.

## Conventions
- One file per prompt: `<area>-<purpose>.v<N>.md` (for example `analytics-query-plan.v1.md`). Never edit a released version; add `v2`.
- Frontmatter: `id`, `version`, `owner`, `model_requirements` (capabilities, not vendor names), `input_schema`, `output_schema`, `eval_set` (path of the golden dataset used to validate it), `created`.
- Body: role and task, constraints (evidence-only, abstain when insufficient, no individual scoring), output schema with `sources`, `confidence`, `provenance`, `reasoning_summary`, and 1-3 few-shot examples.
- A prompt is **released** only when its `eval_set` has a recorded run (retrieval/citation/hallucination metrics as relevant).
- Runs store: prompt id and version, model id and version, retrieval results, tool calls, schema, cost, latency.
- No secrets, no personal data beyond what the task needs, no real API keys in examples.

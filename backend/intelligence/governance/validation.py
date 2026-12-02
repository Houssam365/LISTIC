from __future__ import annotations

from .models import AIOutput, Claim, ClaimKind


class GovernanceError(ValueError):
    """An output violates the trust contract and must not be shown."""

    def __init__(self, problems: list[str]) -> None:
        super().__init__("; ".join(problems))
        self.problems = problems


def claim_problems(claim: Claim) -> list[str]:
    """Return every contract violation for one claim (empty list means valid)."""
    problems: list[str] = []
    kind = claim.kind
    prov = claim.provenance

    if not claim.text.strip():
        problems.append("text is empty")
    if not prov.sources:
        problems.append("provenance.sources is empty")

    model_generated = kind in (ClaimKind.AI_INFERENCE, ClaimKind.HYPOTHESIS)

    if kind in (ClaimKind.VERIFIED_FACT, ClaimKind.DERIVED_METRIC, ClaimKind.AI_INFERENCE) and not claim.evidence:
        problems.append(f"{kind.value} requires at least one evidence item")

    if kind == ClaimKind.DERIVED_METRIC and not claim.formula:
        problems.append("derived_metric requires a formula")

    if model_generated:
        if claim.confidence is None:
            problems.append(f"{kind.value} requires a confidence")
        if not (claim.reasoning_summary or "").strip():
            problems.append(f"{kind.value} requires a reasoning_summary")
        if not prov.model or not prov.provider:
            problems.append(f"{kind.value} requires provenance.provider and provenance.model")
        if kind == ClaimKind.AI_INFERENCE and not prov.prompt_id:
            problems.append("ai_inference requires provenance.prompt_id")
    else:
        if prov.model or prov.provider or prov.prompt_id:
            problems.append(f"{kind.value} must not be model-generated")
        if claim.validated_by:
            problems.append(f"validated_by is only meaningful for model-generated claims, not {kind.value}")

    return problems


def output_problems(output: AIOutput) -> list[str]:
    problems: list[str] = []
    if output.claims and output.insufficient_evidence is not None:
        problems.append("output has both claims and insufficient_evidence")
    if not output.claims and output.insufficient_evidence is None:
        problems.append("output has neither claims nor insufficient_evidence")
    for index, claim in enumerate(output.claims):
        problems.extend(f"claim[{index}]: {p}" for p in claim_problems(claim))
    return problems


def ensure_valid_claim(claim: Claim) -> Claim:
    problems = claim_problems(claim)
    if problems:
        raise GovernanceError(problems)
    return claim


def ensure_valid_output(output: AIOutput) -> AIOutput:
    problems = output_problems(output)
    if problems:
        raise GovernanceError(problems)
    return output

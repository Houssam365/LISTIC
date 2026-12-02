from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Optional, Protocol


@dataclass(frozen=True)
class AuditRecord:
    """One AI call or agent action. Never contains secrets or raw personal data; use references."""

    actor: str
    action: str
    outcome: str
    run_id: Optional[str] = None
    adapter: Optional[str] = None
    model: Optional[str] = None
    prompt_id: Optional[str] = None
    prompt_version: Optional[str] = None
    input_ref: Optional[str] = None
    cost_usd: Optional[float] = None
    latency_ms: Optional[float] = None
    timestamp: datetime = field(default_factory=lambda: datetime.now(timezone.utc))


class AuditSink(Protocol):
    def record(self, entry: AuditRecord) -> None: ...


class InMemoryAuditSink:
    """For tests only; production needs an append-only persistent sink."""

    def __init__(self) -> None:
        self.entries: list[AuditRecord] = []

    def record(self, entry: AuditRecord) -> None:
        self.entries.append(entry)

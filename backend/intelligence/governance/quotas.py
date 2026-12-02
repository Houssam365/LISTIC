from __future__ import annotations

import time
from collections import defaultdict, deque
from dataclasses import dataclass
from typing import Callable, Optional


class QuotaExceeded(Exception):
    def __init__(self, actor: str, reason: str) -> None:
        super().__init__(f"quota exceeded for {actor}: {reason}")
        self.actor = actor
        self.reason = reason


@dataclass(frozen=True)
class QuotaPolicy:
    max_requests: int
    window_seconds: float
    max_cost_usd: Optional[float] = None


class InMemoryQuotaTracker:
    """Sliding-window limiter, single process only; replace with a shared store in production."""

    def __init__(self, policy: QuotaPolicy, clock: Callable[[], float] = time.monotonic) -> None:
        self._policy = policy
        self._clock = clock
        self._events: dict[str, deque[tuple[float, float]]] = defaultdict(deque)

    def consume(self, actor: str, cost_usd: float = 0.0) -> None:
        """Record one request or raise QuotaExceeded without recording it."""
        now = self._clock()
        events = self._events[actor]
        while events and now - events[0][0] >= self._policy.window_seconds:
            events.popleft()
        if len(events) >= self._policy.max_requests:
            raise QuotaExceeded(actor, "request limit")
        if self._policy.max_cost_usd is not None:
            spent = sum(cost for _, cost in events)
            if spent + cost_usd > self._policy.max_cost_usd:
                raise QuotaExceeded(actor, "cost limit")
        events.append((now, cost_usd))

from __future__ import annotations

from typing import Mapping, Optional, Protocol


class SecretNotFound(KeyError):
    """A named secret is not available; never includes the value."""


class Secret:
    """Opaque credential holder; repr/str are masked so it cannot leak through logs."""

    __slots__ = ("_name", "_value")

    def __init__(self, name: str, value: str) -> None:
        self._name = name
        self._value = value

    @property
    def name(self) -> str:
        return self._name

    def reveal(self) -> str:
        """Call only at the point of use inside an adapter."""
        return self._value

    def __repr__(self) -> str:
        return f"Secret(name={self._name!r}, value=***)"

    __str__ = __repr__

    def __reduce__(self):
        raise TypeError("Secret cannot be serialised")


class SecretProvider(Protocol):
    def get(self, name: str) -> Secret: ...


class EnvSecretProvider:
    """Reads `<prefix><NAME>` from the environment; swap for a vault-backed provider in production."""

    def __init__(self, env: Optional[Mapping[str, str]] = None, prefix: str = "LISTIC_AI_SECRET_") -> None:
        import os

        self._env = env if env is not None else os.environ
        self._prefix = prefix

    def get(self, name: str) -> Secret:
        value = self._env.get(f"{self._prefix}{name.upper()}")
        if not value:
            raise SecretNotFound(name)
        return Secret(name, value)

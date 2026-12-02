class ProviderError(Exception):
    """Base class for provider-layer failures."""


class ProviderNotConfigured(ProviderError):
    """Required provider settings are missing."""


class UnknownProvider(ProviderError):
    """No adapter registered under the requested name."""


class ProviderUnavailable(ProviderError):
    """The backing service or runtime could not be reached."""

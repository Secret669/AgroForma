from collections.abc import Callable
from typing import Any

_registry: dict[tuple[str, str], Callable[..., Any]] = {}


def register(methodology: str, module: str) -> Callable[..., Any]:
    def decorator(fn: Callable[..., Any]) -> Callable[..., Any]:
        _registry[(methodology, module)] = fn
        return fn
    return decorator


def get_calculator(methodology: str, module: str) -> Callable[..., Any]:
    key = (methodology, module)
    if key not in _registry:
        raise KeyError(f"No calculator for methodology={methodology!r} module={module!r}")
    return _registry[key]


# Register built-in calculators
from app.domain.methodology.ufmd_2024_1.crop import calculate as _crop_calc  # noqa: E402
_registry[("ufmd-2024.1", "crop")] = _crop_calc

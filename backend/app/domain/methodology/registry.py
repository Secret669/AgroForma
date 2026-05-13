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
from app.domain.methodology.ufmd_2024_1.dairy import calculate as _dairy_calc  # noqa: E402
from app.domain.methodology.ufmd_2024_1.bulls import calculate as _bulls_calc  # noqa: E402
from app.domain.methodology.ufmd_2024_1.swine import calculate as _swine_calc  # noqa: E402
from app.domain.methodology.ufmd_2024_1.poultry import calculate as _poultry_calc  # noqa: E402
from app.domain.methodology.ufmd_2024_1.bees import calculate as _bees_calc  # noqa: E402

_registry[("ufmd-2024.1", "crop")] = _crop_calc
_registry[("ufmd-2024.1", "dairy")] = _dairy_calc
_registry[("ufmd-2024.1", "bulls")] = _bulls_calc
_registry[("ufmd-2024.1", "swine")] = _swine_calc
_registry[("ufmd-2024.1", "poultry")] = _poultry_calc
_registry[("ufmd-2024.1", "bees")] = _bees_calc

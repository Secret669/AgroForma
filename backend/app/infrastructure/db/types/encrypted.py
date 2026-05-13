from decimal import Decimal
from typing import Any

from sqlalchemy import LargeBinary, TypeDecorator

from app.security.encryption import decrypt, encrypt


class EncryptedDecimal(TypeDecorator[Decimal]):
    """Stores Decimal as AES-GCM encrypted bytes in DB."""
    impl = LargeBinary
    cache_ok = True

    def process_bind_param(self, value: Any, dialect: Any) -> bytes | None:
        if value is None:
            return None
        return encrypt(str(value))

    def process_result_value(self, value: Any, dialect: Any) -> Decimal | None:
        if value is None:
            return None
        return Decimal(decrypt(value))

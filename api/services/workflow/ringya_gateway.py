"""Opt-in, workflow-scoped admission for Ringya's central voice gateway."""

import hashlib
import hmac
import os
import re
from datetime import UTC, datetime

from fastapi import HTTPException

PREFIX = "emb_gateway_"
MAX_SECONDS = 600


def protected_workflow_id():
    value = os.getenv("RINGYA_GATEWAY_WORKFLOW_ID", "").strip()
    return int(value) if value else None


def secret():
    return os.getenv("RINGYA_GATEWAY_PROVIDER_SECRET", "")


def require_gateway(headers):
    key = secret()
    supplied = headers.get("X-Ringya-Provider-Secret", "")
    if (
        protected_workflow_id() is None
        or len(key) < 32
        or not isinstance(supplied, str)
        or not hmac.compare_digest(key, supplied)
    ):
        raise HTTPException(status_code=403, detail="Gateway authorization required")


def session_token(session_id):
    if not isinstance(session_id, str) or not re.fullmatch(r"[a-f0-9]{32}", session_id):
        raise HTTPException(status_code=400, detail="Invalid reservation")
    key = secret()
    if len(key) < 32:
        raise HTTPException(status_code=403, detail="Gateway authorization required")
    return (
        PREFIX
        + hmac.new(
            key.encode(), ("ringya-embed-v1:" + session_id).encode(), hashlib.sha256
        ).hexdigest()
    )


def deadline(value, now=None):
    now = now or datetime.now(UTC)
    if type(value) is not int or not 0 < value - now.timestamp() <= MAX_SECONDS:
        raise HTTPException(status_code=400, detail="Invalid reservation deadline")
    return datetime.fromtimestamp(value, UTC)

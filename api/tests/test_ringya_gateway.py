from datetime import UTC, datetime

import pytest
from fastapi import HTTPException

from api.services.workflow import ringya_gateway


def test_gateway_secret_and_workflow_required(monkeypatch):
    monkeypatch.delenv("RINGYA_GATEWAY_WORKFLOW_ID", raising=False)
    monkeypatch.setenv("RINGYA_GATEWAY_PROVIDER_SECRET", "s" * 32)
    with pytest.raises(HTTPException):
        ringya_gateway.require_gateway({"X-Ringya-Provider-Secret": "s" * 32})
    monkeypatch.setenv("RINGYA_GATEWAY_WORKFLOW_ID", "5")
    with pytest.raises(HTTPException):
        ringya_gateway.require_gateway({})
    ringya_gateway.require_gateway({"X-Ringya-Provider-Secret": "s" * 32})


def test_deadline_is_absolute_and_bounded():
    now = datetime.fromtimestamp(1797900000, UTC)
    assert ringya_gateway.deadline(1797900180, now).timestamp() == 1797900180
    for bad in (1797900000, 1797900601, "1797900180", None):
        with pytest.raises(HTTPException):
            ringya_gateway.deadline(bad, now)


def test_reservation_token_stable_scoped_and_unpredictable(monkeypatch):
    monkeypatch.setenv("RINGYA_GATEWAY_PROVIDER_SECRET", "s" * 32)
    session_id = "a" * 32
    token = ringya_gateway.session_token(session_id)
    assert token.startswith(ringya_gateway.PREFIX)
    assert token == ringya_gateway.session_token(session_id)
    assert token != ringya_gateway.session_token("b" * 32)
    with pytest.raises(HTTPException):
        ringya_gateway.session_token("not a reservation")

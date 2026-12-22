"""Isolated runtime smoke checks. Uses no production credentials or paid services.

Run inside the built API image against a disposable PostgreSQL database.
"""

import asyncio
import os
from datetime import UTC, datetime, timedelta
from types import SimpleNamespace
from unittest import IsolatedAsyncioTestCase, main
from unittest.mock import AsyncMock, patch
from urllib.parse import urlsplit

from fastapi import HTTPException, Response

_database = urlsplit(os.environ.get("DATABASE_URL", ""))
if (
    os.environ.get("RINGYA_GATEWAY_CI_ONLY") != "1"
    or _database.hostname != "ringya-ci-db"
    or _database.path != "/ringya_ci"
):
    raise RuntimeError("Runtime checks require the disposable CI database")

from api.db.embed_token_client import EmbedTokenClient
from api.db.models import (
    EmbedSessionModel,
    EmbedTokenModel,
    OrganizationModel,
    UserModel,
    WorkflowModel,
    WorkflowRunModel,
)
from api.enums import WorkflowRunMode
from api.routes import public_embed, webrtc_signaling
from api.services.pipecat import run_pipeline
from api.services.workflow import ringya_gateway

ORIGIN = "https://demo.example.test"
KEY = "ci-only-placeholder-" + "x" * 32
GATEWAY_ID = 5


class RuntimeTests(IsolatedAsyncioTestCase):
    def setUp(self):
        self.env = patch.dict(
            os.environ,
            {
                "RINGYA_GATEWAY_WORKFLOW_ID": str(GATEWAY_ID),
                "RINGYA_GATEWAY_PROVIDER_SECRET": KEY,
            },
        )
        self.env.start()
        self.addCleanup(self.env.stop)

    async def test_real_postgres_single_use_and_expiry(self):
        db = EmbedTokenClient()
        self.addAsyncCleanup(db.engine.dispose)
        # The CI workflow has already applied the real Alembic migrations.
        now = datetime.now(UTC)
        token = ringya_gateway.session_token("a" * 32)
        expired = ringya_gateway.session_token("b" * 32)
        async with db.async_session() as session:
            org = OrganizationModel(provider_id="ci-org")
            user = UserModel(provider_id="ci-user")
            session.add_all([org, user])
            await session.flush()
            workflow = WorkflowModel(
                id=GATEWAY_ID, name="CI demo", user_id=user.id, organization_id=org.id
            )
            session.add(workflow)
            await session.flush()
            embed = EmbedTokenModel(
                token="ci-embed",
                workflow_id=workflow.id,
                organization_id=org.id,
                created_by=user.id,
                allowed_domains=[ORIGIN],
            )
            run = WorkflowRunModel(
                name="CI claim",
                workflow_id=workflow.id,
                mode=WorkflowRunMode.SMALLWEBRTC.value,
            )
            unused = WorkflowRunModel(
                name="CI expired",
                workflow_id=workflow.id,
                mode=WorkflowRunMode.SMALLWEBRTC.value,
            )
            session.add_all([embed, run, unused])
            await session.flush()
            run_id = run.id
            session.add_all(
                [
                    EmbedSessionModel(
                        session_token=token,
                        embed_token_id=embed.id,
                        workflow_run_id=run_id,
                        expires_at=now + timedelta(minutes=2),
                    ),
                    EmbedSessionModel(
                        session_token=expired,
                        embed_token_id=embed.id,
                        workflow_run_id=unused.id,
                        expires_at=now - timedelta(seconds=1),
                    ),
                ]
            )
            await session.commit()

        self.assertFalse(await db.claim_ringya_gateway_session(token, GATEWAY_ID + 1))
        results = await asyncio.gather(
            *(db.claim_ringya_gateway_session(token, GATEWAY_ID) for _ in range(8))
        )
        self.assertEqual(results.count(True), 1)
        self.assertFalse(await db.claim_ringya_gateway_session(token, GATEWAY_ID))
        self.assertEqual(
            await db.ringya_gateway_session_status(token, GATEWAY_ID),
            {"ended": False, "actual_cents": None},
        )
        self.assertFalse(await db.claim_ringya_gateway_session(expired, GATEWAY_ID))
        self.assertEqual(
            await db.ringya_gateway_session_status(expired, GATEWAY_ID),
            {"ended": True, "actual_cents": 0},
        )
        async with db.async_session() as session:
            run = await session.get(WorkflowRunModel, run_id)
            run.is_completed = True
            await session.commit()
        self.assertEqual(
            await db.ringya_gateway_session_status(token, GATEWAY_ID),
            {"ended": True, "actual_cents": None},
        )

    async def test_pipeline_cancels_work_at_deadline(self):
        entered, stopped = asyncio.Event(), asyncio.Event()

        async def work(*args, **kwargs):
            entered.set()
            try:
                await asyncio.sleep(30)
            finally:
                stopped.set()

        connection = SimpleNamespace(disconnect=AsyncMock())
        with (
            patch.object(run_pipeline, "_run_pipeline_smallwebrtc_impl", work),
            patch.object(run_pipeline, "register_worker_active_call"),
            patch.object(run_pipeline, "unregister_worker_active_call"),
            patch.object(
                run_pipeline.call_concurrency, "unregister_active_call", AsyncMock()
            ),
        ):
            await asyncio.wait_for(
                run_pipeline.run_pipeline_smallwebrtc(
                    connection,
                    GATEWAY_ID,
                    1,
                    1,
                    gateway_deadline=datetime.now(UTC) + timedelta(milliseconds=200),
                ),
                timeout=3,
            )
        self.assertTrue(entered.is_set())
        self.assertTrue(stopped.is_set())
        connection.disconnect.assert_awaited_once()

    async def test_capability_scope_and_turn_expiry(self):
        request = SimpleNamespace(
            headers={"X-Ringya-Provider-Secret": KEY, "origin": ORIGIN}
        )
        token = SimpleNamespace(
            workflow_id=GATEWAY_ID,
            is_active=True,
            expires_at=None,
            settings={},
            allowed_domains=[ORIGIN],
        )
        payload = public_embed.GatewayCapabilitiesRequest(token="ci-embed")
        with patch.object(
            public_embed.db_client,
            "get_embed_token_by_token",
            AsyncMock(return_value=token),
        ):
            result = await public_embed.gateway_capabilities(request, payload)
            self.assertEqual(result["contract"], "ringya-gateway-v2")
            token.allowed_domains = ["*"]
            with self.assertRaises(HTTPException):
                await public_embed.gateway_capabilities(request, payload)
        expires = datetime.now(UTC) + timedelta(seconds=45)
        session = SimpleNamespace(expires_at=expires)
        protected = ringya_gateway.session_token("c" * 32)

        def mint(identifier, ttl):
            self.assertGreater(ttl, 0)
            self.assertLessEqual(ttl, 45)
            return {
                "username": "ci",
                "password": "ci",
                "ttl": ttl,
                "uris": ["turn:relay.example.test:3478"],
            }

        with (
            patch.object(
                public_embed,
                "resolve_embed_session",
                AsyncMock(return_value=(session, token)),
            ),
            patch.object(
                public_embed, "_turn_credentials_available", return_value=True
            ),
            patch.object(
                public_embed, "generate_turn_credentials", side_effect=mint
            ) as generated,
        ):
            await public_embed.get_public_turn_credentials(
                protected, request, Response()
            )
            generated.assert_called_once()
            no_key = SimpleNamespace(headers={"origin": ORIGIN})
            with self.assertRaises(HTTPException):
                await public_embed.get_public_turn_credentials(
                    protected, no_key, Response()
                )
            with self.assertRaises(HTTPException):
                await public_embed.get_public_turn_credentials(
                    "emb_legacy", request, Response()
                )

    async def test_legacy_and_replayed_signaling_denied(self):
        session = SimpleNamespace(
            expires_at=datetime.now(UTC) + timedelta(seconds=45),
            workflow_run_id=1,
            embed_token_id=1,
        )
        embed = SimpleNamespace(
            workflow_id=GATEWAY_ID,
            organization_id=1,
            created_by=1,
            allowed_domains=[ORIGIN],
            is_active=True,
        )
        run = SimpleNamespace(
            workflow_id=GATEWAY_ID, mode=WorkflowRunMode.SMALLWEBRTC.value
        )
        ws = SimpleNamespace(headers={"origin": ORIGIN}, close=AsyncMock())
        db = webrtc_signaling.db_client
        with (
            patch.object(
                db, "get_embed_session_by_token", AsyncMock(return_value=session)
            ),
            patch.object(db, "get_embed_token_by_id", AsyncMock(return_value=embed)),
            patch.object(db, "get_workflow_run", AsyncMock(return_value=run)),
            patch.object(
                db, "get_user_by_id", AsyncMock(return_value=SimpleNamespace(id=1))
            ),
            patch.object(
                db, "claim_ringya_gateway_session", AsyncMock(return_value=False)
            ),
            patch.object(
                webrtc_signaling.signaling_manager, "handle_websocket", AsyncMock()
            ) as handle,
        ):
            await webrtc_signaling.public_signaling_websocket(ws, "emb_legacy")
            ws.close.assert_awaited_with(code=1008, reason="Gateway session required")
            await webrtc_signaling.public_signaling_websocket(
                ws, ringya_gateway.session_token("d" * 32)
            )
            ws.close.assert_awaited_with(
                code=1008, reason="Gateway session already used or expired"
            )
            handle.assert_not_awaited()


if __name__ == "__main__":
    main()

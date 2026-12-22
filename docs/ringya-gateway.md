# Ringya protected voice embed (draft)

Opt-in API-side protection for one dedicated public demo workflow only. Set
RINGYA_GATEWAY_WORKFLOW_ID to the demo workflow ID, and
RINGYA_GATEWAY_PROVIDER_SECRET to a separate random 32+ character shared secret
with the Receptionist adapter. Do not use existing webhook or API credentials.
Do not rotate the secret until existing reservations are reconciled.

Selected workflow's public embed init requires X-Ringya-Provider-Secret,
gateway_session_id (32 hex) and gateway_deadline_epoch (absolute UTC seconds).
Other workflows retain existing behavior. Old public session tokens for the
selected workflow are denied while protection is configured. The embed token
is still required and is kept server-side. Do not configure the gateway on a
production customer workflow. Use a dedicated demo embed credential.

The same reservation derives the same session token; DB uniqueness prevents
multiple billable sessions for a reservation. Claim uses a row lock on the
workflow run, expires at the gateway deadline and permits one signaling
connection. No reconnect after a consumed gateway session. The WebSocket and
detached pipeline are time-bounded. Unknown completion or cost must never
refund a reservation. The authoritative status endpoint returns zero only
for a confirmed unclaimed expired session and otherwise retains full reserve.

The v2 capability request (POST /public/embed/gateway/capabilities) requires the dedicated embed token and site Origin in addition to the provider secret. It rejects wildcard or unrelated embed allowlists. For protected voice sessions, TURN credential minting also requires the provider secret, rejects legacy sessions and bounds credential TTL by the absolute reservation deadline. TURN allocation lifetime, traffic quotas, and credential refresh behavior still need runtime validation; credential expiry alone does not guarantee an existing relay allocation stops. Redact bearer/session token paths and secret headers in API/proxy access logs.

Before deploy: test actual concurrency against PostgreSQL, gateway init
idempotency, expired and replayed signaling, termination during active audio
and during setup, cost reconciliation, relay allocation limits, and existing non-gateway voice/chat
flows. The repo's Compose currently uses a prebuilt Dograh API image;
this change requires building and deploying the updated API image and passing
environment variables to that container. No live workflow change in this PR.

## Isolated CI

The ringya-gateway workflow builds a temporary API image without publishing or deploying it. It exercises the helper, PostgreSQL claim concurrency, mocked signaling/relay paths, and cancellation of a simulated pipeline using real API imports. These checks do not validate paid audio, production TURN allocation shutdown, or billing reconciliation. Run those separately before activating the gateway. No production credentials or networks are used in CI.

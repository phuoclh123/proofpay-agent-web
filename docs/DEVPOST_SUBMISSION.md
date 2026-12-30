# Devpost submission draft (v6 — update only after merge/publish)

Title: ProofPay Agent Web — verify before you release

A trading-bot operator buys market data from seller agents. ProofPay checks
an Ed25519-signed delivery against a pinned public key — signature, dataset
hash, strict schema, signed expiry, budget — and only then, after visitor
confirmation, releases demo trust. Tampered data fails closed; judges can
edit the signed payload themselves and watch it get BLOCKED by the real
verifier. The model never supplies facts: site actions accept only IDs and
release re-verifies from the signed file.

Implemented and tested: official Cognizant runtime + chat, two-agent
network (assistant + release_guardian), real Ed25519 signed offers, strict
expiry/schema validation, per-seller idempotent release with receipt hash,
peer consent card + guarded cross-origin fetch of Northwind's signed file
from a different origin (jsDelivr, pinned commit 33db23a) — this is a
signed-file fetch after consent, not yet an agent-to-agent call to a
partner agent network — editable tamper test.
Checker (scripted-only, local): PASS Stage 1 files + page. 21/21 unit tests.

Honest limits: signature proves issuer/integrity, not data truth; RELEASE
is a demo decision, settlement NOT_IMPLEMENTED; sample data, both sellers
same team; real-model BYOK end-to-end NOT VERIFIED; production Northwind remote publication verified 2026-12-30. No users/revenue claimed.

Reuse disclosure: ProofPay concept/logo predate the hackathon; browser
runtime is the official Cognizant agentify-website runtime, unchanged,
Apache 2.0. Video: entrant's own voice, under 2 minutes (to re-record for v6).

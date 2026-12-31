# Devpost submission draft (v7 Stage 1+4+2+3+5 on branch v7, not merged — update only after merge/publish)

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
partner agent network — price-edit table tamper test with a consequence panel (signed-vs-edited
maths, no invented losses), a sticky verdict bar, and seller onboarding:
`seller.html` add-a-seller (candidate pin validation, consent-first
guarded fetch, verify-before-pin, local-only pinning, key fingerprint,
private-key refusal), `tools/add-seller.mjs` maintainer pinning
(dry-run default), `docs/ATTACKS.md` and `docs/SELLER_GUIDE.md`.
Checker (scripted-only, local, v7): PASS Stage 1 files + page
(qa/checker-v7-seller.txt; real model NOT VERIFIED). 38/38 unit tests;
seller-page browser QA PASS desktop+mobile (qa/v7-seller/).

Honest limits: signature proves issuer/integrity, not data truth; RELEASE
is a demo decision, settlement NOT_IMPLEMENTED; sample data, both sellers
same team; real-model BYOK end-to-end NOT VERIFIED; production Northwind remote publication verified 2026-12-30. No users/revenue claimed.

Reuse disclosure: ProofPay concept/logo predate the hackathon; browser
runtime is the official Cognizant agentify-website runtime, unchanged,
Apache 2.0. Video: entrant's own voice, under 2 minutes (to re-record for v6).

## v7 sync note

- v7 is merged into `main` and is the live build.
- Real model verified: a real model request through the chat is `VERIFIED` in v7.
- Northwind signed-file fetch: Northwind signed files are fetched only after explicit visitor consent, then verified against the pinned key before any release.

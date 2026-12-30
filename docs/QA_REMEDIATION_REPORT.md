# ProofPay v6 — QA/QC remediation report (2026-12-30)

## Phase 1 — Critical security fixes: PASS
1. Expiry: `verify.mjs` `parseValidUntil` rejects null/empty/malformed/
   non-ISO/non-finite `valid_until` (BLOCKED, fail closed; NaN never reaches
   a comparison). Signed-defect tests for 8 bad values. PASS.
2. Idempotency: `site-actions.js` keys releases by (seller_id, offer_id);
   duplicate same seller+offer returns original receipt; cross-seller
   isolation tested. Receipts carry `receipt_sha256`. PASS.
3. Dataset: `validateDataset` strict dataset-v1 (exact fields, symbol
   format, finite positive price range, no duplicates, row cap). Signed
   garbage rejected in 11 cases. PASS.

## Phase 2 — Northwind cross-origin: PARTIAL / production NOT VERIFIED
Implemented: configured jsDelivr origin, `allowed_peers`, peer consent card
(no contact before consent, decline contacts nothing), guarded fetch
(HTTPS, no credentials, redirect-origin, content-type, 256 KB, 8 s, no
key/private context, no seller JS), pinned-key verification. Tested against
a real second local origin. NOT VERIFIED: publishing `offers.signed.json`
to the independent-seller repo so the production jsDelivr URL serves it;
page labels same-origin fallback with the remote error until then.

## Phase 3 — Real LLM E2E: NOT VERIFIED
No BYOK key available (Otari voucher exhausted; keys are never pasted in
chat). Scripted checker evidence is kept separate: P1/P3/P4/P5/P6 PASS,
P2 INFO. Deterministic verification cannot be bypassed by model arguments
(extra-argument refusal tested).

## Phase 4 — Interactive tamper: PASS
Editable signed payload, real verifier verdict with exact reason, restore,
edited copy can never release; guided scenarios preserved. Browser QA
desktop 1366 + mobile 390: RELEASED/BLOCKED/confirm/initial, no console
errors, no horizontal overflow.

## Phase 5 — Regression: PASS (21/21)
`node --test tests/verify.test.mjs tests/qa-remediation.test.mjs` → 21 pass,
0 fail. Covers runtime actions, consent, peer fetch guards, signature,
dataset, budget/expiry, tamper, release confirmation path, idempotency,
secret redaction, receipt hash. MCP: honestly `available: false` on this
static bundle (tested, not claimed). BYOK/real-model routing: NOT VERIFIED.

## Phase 6 — Documentation/design: PASS
README, SECURITY, THREAT_MODEL, ARCHITECTURE, CONFORMANCE,
NORTHWIND_EVIDENCE, DEVPOST_SUBMISSION synchronized; implemented / tested /
partially verified / not implemented separated. Two review passes done:
experience (browser QA + checker) and documentation (stale-claim grep,
JSON validity, build-version sync, secret scan).

## Phase 7 — Acceptance
- Zero known P1 security defects in the verification core: PASS.
- All automated tests pass: 21/21 PASS.
- Official checker (local, scripted-only): PASS Stage 1 files + page
  (`qa/checker-v6-qa-remediation.txt`); real model P2 INFO.
- Real LLM E2E: NOT VERIFIED. Production Northwind cross-origin:
  NOT VERIFIED. Not declared release-ready until those two close and the
  branch is merged/published with owner approval.

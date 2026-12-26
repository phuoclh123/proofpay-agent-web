<p align="center"><img src="assets/brand/logo.svg" alt="ProofPay logo" width="96" height="96"></p>

# ProofPay Agent Web

**Open commerce infrastructure for browser-native agents.**

*An open universe of agents. One verifiable layer of trust.*

Visual identity: Hybrid 70/30 — professional trust infrastructure with a restrained cosmic agent network and audit trust seal. Logo: an open proof seal, verified node, and P/check mark (`assets/brand/`).

As AI agents discover services and transact across the web, they need a shared way to evaluate offers, enforce purchasing requirements, and understand what was delivered. ProofPay demonstrates a browser-native procurement workflow: buyer discovers seller, policy evaluates offers, the caller runtime interprets the seller's data-only network/catalog (peer JavaScript is never imported or executed) and returns structured offers/dataset; verifier checks dataset hash and demo attestation integrity tag, audit receipt explains outcome.

Live: https://phuoclh123.github.io/proofpay-agent-web/
Manifest: https://phuoclh123.github.io/proofpay-agent-web/agent-manifest.json

## Run
Open live site or any static server. Tick consent, run success / reject / tamper scenarios. No API key required. V5.3 build `proofpay-agent-web/2026-12-25-v5.3`. Inference modes: LLM_BYOK (configurable router URL + model, session-only key, never sent to peer), DETERMINISTIC_FALLBACK without key (not LLM), LLM_DEFAULT NOT_IMPLEMENTED on static hosting. Consent is never auto-ticked; release requires a confirmation panel bound to exact seller/origin/offer/price/delivery-hash (consent binding), and release_trust is idempotent. BYOK has a test-connection button.

## Evidence
- Conformance table: `docs/CONFORMANCE.md`
- Integrate a seller: `docs/INTEGRATION.md`, example `examples/independent-seller/` (same-team example, not third-party claim)
- Manifest & Network Validator (structural checks only): `docs/CHECKER.md`
- Independent seller deployment (separate repo/origin, same team — not third-party): Northwind Data Seller, cross-origin pinned peer `https://cdn.jsdelivr.net/gh/phuoclh123/proofpay-independent-seller@5cda51742878075ec157b1e5df6c2667133379f4/northwind-seller`
- 68 automated demo transactions log (not users/revenue): `docs/AUTOMATED-TRANSACTIONS.md`, `data/automated-transactions-68.json`
- User experiment protocol + internal pilot, no invented results: `docs/USER-EXPERIMENT.md`, `docs/IMPACT-EXPERIMENT.md`
- QA/QC 2026-12-26: `docs/QA_QC_2026-12-26.md`; Devpost package: `docs/DEVPOST_SUBMISSION.md`
- Video: 70s, Le narrates in Vietnamese with burned-in English subtitles (concept 5, face circle bottom-left); file prepared, YouTube public upload pending
- Tests: `node tests/test_runtime.mjs`

## Honest scope
Deterministic policy agents, sample dataset, public-label SHA-256 demo integrity tag in browser — not a production digital signature or independent verifier identity. Not autonomous LLM agents. No real payment, users, revenue, traction, or third-party integration claimed. Reuses ProofPay manifest/policy/verifier concepts and Sentry fail-closed/redaction lessons; new browser network/runtime/validator built for this hackathon. MIT license.

Historical V5.2 docs (superseded): `docs/CONFORMANCE_MATRIX_V5_2.md`, `docs/QA_REPORT_V5_2.md` (96 assertions), `docs/INFERENCE_V5_2.md`, `docs/NORTHWIND_INTEROPERABILITY_V5_2.md`. Official checker (local copy): files meet Stage 1 criteria, 21/22 PASS; page check NOT EXECUTED in sandbox — full Stage One PASS not claimed (see `docs/STAGE_ONE_FINAL_VERDICT.md`).

MCP: JSON-RPC client (initialize/tools/list/tools/call, consent required before third-party contact) + in-browser verify_delivery/checker_report tool handler. Live third-party MCP server NOT_VERIFIED.

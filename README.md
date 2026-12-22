<p align="center"><img src="assets/brand/logo.svg" alt="ProofPay logo" width="96" height="96"></p>

# ProofPay Agent Web

**Open commerce infrastructure for browser-native agents.**

*An open universe of agents. One verifiable layer of trust.*

Visual identity: Hybrid 70/30 — professional trust infrastructure with a restrained cosmic agent network and audit trust seal. Logo: an open proof seal, verified node, and P/check mark (`assets/brand/`).

As AI agents discover services and transact across the web, they need a shared way to evaluate offers, enforce purchasing requirements, and understand what was delivered. ProofPay demonstrates a browser-native procurement workflow: buyer discovers seller, policy evaluates offers, verifier checks dataset hash/attestation, audit receipt explains outcome.

Live: https://phuoclh123.github.io/proofpay-agent-web/
Manifest: https://phuoclh123.github.io/proofpay-agent-web/agent-manifest.json

## Run
Open live site or any static server. Tick consent, run success / reject / tamper scenarios. No API key required. Optional BYOK is session-only and never sent to peers; deterministic policy runtime is the default.

## Evidence
- Conformance table: `docs/CONFORMANCE.md`
- Integrate a seller: `docs/INTEGRATION.md`, example `examples/independent-seller/` (same-team example, not third-party claim)
- Checker: `docs/CHECKER.md`
- Impact protocol, no invented results: `docs/IMPACT-EXPERIMENT.md`
- Video script: `docs/VIDEO-SCRIPT.md`
- Tests: `node tests/test_runtime.mjs`

## Honest scope
Deterministic policy agents, sample dataset, demo verifier signature in browser. Not autonomous LLM agents. No real payment, users, revenue, traction, or third-party integration claimed. Reuses ProofPay manifest/policy/verifier concepts and Sentry fail-closed/redaction lessons; new browser network/runtime/checker built for this hackathon. MIT license.

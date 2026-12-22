# ProofPay Agent Web

Trusted agent commerce in the browser for Cognizant Open Agentic Web.

Buyer agent discovers a peer seller network, asks explicit consent before contact, applies budget/schema/freshness/proof policy, verifies dataset SHA-256 and signed attestation, then emits a redacted audit receipt. Includes a conformance/trust checker for agent manifests.

## Run
Open `index.html` via any static server, tick consent, run procurement. No API key required for deterministic demo.

## Files
- `agents/agent-manifest.json` buyer manifest
- `agents/proofpay-buyer.network.json` resolved buyer network
- `agents/links.json` peer link map
- `seller/agent-manifest.json` seller peer manifest
- `seller/proofpay-seller.network.json` resolved seller network
- `runtime.js` validation, peer loading, policy, proof, attestation, redaction, checker
- `tests/test_runtime.mjs` tests: `node tests/test_runtime.mjs`

## Honest scope
Deterministic policy agents, sample dataset, demo verifier signature in browser. Not autonomous LLM agents. No users, revenue or traction claimed. Reuses ProofPay manifest/policy/verifier concepts and Sentry fail-closed/redaction lessons; new browser network/runtime/checker built for this hackathon.

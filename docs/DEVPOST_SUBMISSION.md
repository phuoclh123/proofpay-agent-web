# Devpost submission package — ProofPay Agent Web (build proofpay-agent-web/2026-12-25-v5.3)

- Brief: https://cognizant-agenticweb.devpost.com/ · Rules: https://cognizant-agenticweb.devpost.com/rules
- Product: https://phuoclh123.github.io/proofpay-agent-web/
- Manifest: https://phuoclh123.github.io/proofpay-agent-web/agent-manifest.json
- Runtime: https://phuoclh123.github.io/proofpay-agent-web/runtime.js?v=2026-12-25-v5.3
- Repo/docs: https://github.com/phuoclh123/proofpay-agent-web
- Video: PENDING YouTube public upload — file `qa/evidence-v5.3-2026-12-26/video/proofpay-cognizant-demo-v5.3-concept5.mp4` (70s, entrant narrates Vietnamese, burned-in English subtitles)
- Screenshots: `qa/evidence-v5.3-2026-12-26/screenshots/` (hero, consent, RELEASE $9, reject, tamper BLOCKED, Northwind RELEASE $7, checker, mobile)
- Deadline: 23:00 VN 11/01/2027. Keep site free/live through judging 18/01/2027.

## Title
ProofPay Agent Web — Agents should prove delivery before trust is released

## Description (paste into Devpost)
ProofPay is a trust layer for agent-to-agent commerce on the open agentic web. A buyer agent discovers a peer seller through its published manifest, asks explicit user consent before any peer contact, evaluates structured offers against budget/schema/freshness policy, verifies the delivery hash and demo integrity tag, requires a confirmation panel bound to the exact seller/origin/offer/price/delivery-hash, then executes the release_trust site action and emits a redacted audit receipt. Tampered proof or policy failure fails closed: BLOCKED, no release.

The peer network is data-only: the caller runtime interprets the seller graph/catalog; peer JavaScript is never imported or executed. The runtime includes an agent loop with tool registry, permission/policy validation, state machine, bounded execution (depth/invocations/remote calls/timeout), consent binding and idempotent release. Optional BYOK inference (visitor-chosen OpenAI-compatible router, session-only key, never sent to peer) can plan the run; without a key it runs a clearly labeled deterministic fallback, not LLM inference. There is no publisher-funded default LLM router on static hosting.

Cross-origin interoperability is demonstrated with Northwind, a separately deployed seller (separate repository/origin, same team — not third-party adoption): stale $3 and premium $12 offers are rejected, the fresh $7 offer is accepted and RELEASED after confirmation. A Manifest & Network Validator and an independent-seller example are shared for other builders. MCP JSON-RPC (initialize/tools/list/tools/call, consent-gated) is implemented; a live third-party MCP server is not yet verified.

Evidence: 119 assertions PASS (`node tests/test_runtime.mjs`); official conformance checker on a local copy reports the files meet Stage 1 criteria (21/22 checks PASS; page check not executed in our sandbox, so we do not claim full Stage One PASS). Honest scope: RELEASE is a demo trust decision, settlement/payment NOT_IMPLEMENTED; the SHA-256 integrity tag is a checksum, not a production digital signature; no users, revenue, or third-party adoption is claimed. Reuse disclosure: ProofPay manifest/policy/verifier concepts and Sentry fail-closed/redaction lessons predate this hackathon; the browser agent network, runtime, validator, BYOK/MCP integration and this site were built/significantly updated during the submission period.

## Testing instructions for judges
Open the live site, tick consent, run Verified delivery (RELEASE $9 after Confirm release), No offer in budget (REJECTED), Tampered proof (BLOCKED). For cross-origin: paste peer URL https://cdn.jsdelivr.net/gh/phuoclh123/proofpay-independent-seller@5cda51742878075ec157b1e5df6c2667133379f4/northwind-seller, budget 10, tick consent, run, Confirm release → RELEASE $7. No API key required; BYOK is optional.

## Submit steps (parent/Le browser)
1. Upload video YouTube public, title "ProofPay Agent Web — Cognizant Open Agentic Web", paste link.
2. Devpost Join → Enter submission: title/description above, product URL, video link, screenshots.
3. Verify draft preview links, then submit before deadline.

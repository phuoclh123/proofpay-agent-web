# Conformance evidence — MVP Profile 0.3

Spec: https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md

| Requirement | Evidence | Status |
|---|---|---|
| Public HTTPS site | https://phuoclh123.github.io/proofpay-agent-web/ | PASS |
| Root agent-manifest.json | `/agent-manifest.json` name/front_man/hocon, llm, peer_policy | PASS |
| Resolved data-only network JSON | `agents/proofpay-buyer.network.json`, `seller/proofpay-seller.network.json` | PASS |
| links.json peer map | `/links.json`, `agents/links.json` | PASS |
| Browser runtime validate/reject duplicate/missing/front | `runtime.js`, `tests/test_runtime.mjs` | PASS |
| Consent before peer contact, origin/purpose shown | UI consent + external peer field | PASS |
| Private context deny-by-default | manifests/networks `sly_data`, receipt `private_context_sent: []` | PASS |
| Bounded execution | runtime_limits depth/invocations/timeout in networks | PASS |
| Fail closed invalid/tamper/denied | scenarios reject/tamper, tests | PASS |
| BYOK config, key never to peer | UI session-only field, not sent in demo; peer manifest cannot override | PARTIAL: deterministic default, no live LLM call claimed |
| MCP/site action grounded capability | registered local site action `verify_delivery` schema/effect in UI/runtime | PARTIAL: no third-party MCP server |
| Cross-origin peer | external peer URL loader + independent seller example; CORS required | PARTIAL: same-team example, no third-party claim |
| Observable execution | steps, receipt, checker report, history | PASS |
| Video <2m entrant narrates | `docs/VIDEO-SCRIPT.md` | PENDING Le recording |

Not claimed: autonomous LLM, real payment, users, revenue, third-party integration.

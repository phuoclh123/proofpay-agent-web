# QA Report V5 — 2026-12-25
Build: proofpay-agent-web/2026-12-25-v5.1
Command: `node tests/test_runtime.mjs` exit 0
Output:
```
EVIDENCE seller offers cheap-stale:$4 premium-fresh:$15 proofpay-seller:$9 budgets 1/5 REJECTED 9/10 ACCEPTED consent-fetches=0
STAGE1 EVIDENCE graph-trace=catalog_agent>seller_front byok=byok-openai-compatible
V5 EVIDENCE plan=policy_agent>verifier_agent>audit_agent decision=RELEASE
ALL TESTS PASS (80 assertions) groups A-K
```
Coverage: manifest/network validation, seller execution, budgets, consent zero-fetch, origin/redirect/content-type, tamper, receipt/redaction, BYOK structured plan, plan validation (over-budget/direct-release rejected), plan-driven buyer agents, trace parent/hashes.
Not verified: official conformance checker (not run), default LLM router (none on static hosting — deterministic plan labeled honestly), real payment/settlement NOT_IMPLEMENTED, third-party adoption none (Northwind same team).

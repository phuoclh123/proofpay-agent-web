# QA report V5.2
Build: proofpay-agent-web/2026-12-25-v5.2
Command: `node tests/test_runtime.mjs` exit 0
Output:
```
EVIDENCE seller offers cheap-stale:$4 premium-fresh:$15 proofpay-seller:$9 budgets 1/5 REJECTED 9/10 ACCEPTED consent-fetches=0
STAGE1 EVIDENCE graph-trace=catalog_agent>seller_front byok=LLM_BYOK
V5 EVIDENCE plan=policy_agent>verifier_agent>audit_agent decision=RELEASE
V5.2 EVIDENCE modes=LLM_BYOK/DETERMINISTIC_FALLBACK loop-tools=3 receipt=v3
ALL TESTS PASS (96 assertions) groups A-L
```
Northwind live Node test: NOT EXECUTED successfully in sandbox (fetch abort, exit 1) — not counted as PASS. Parent browser re-verification after deploy required.

# QA evidence — 2026-12-23

Generated: `2026-12-23T02:27:04.557Z` (Asia/Ho_Chi_Minh morning run, headless Chromium)
Build: `proofpay-agent-web/2026-12-22-p0p1-v2`
Live: https://phuoclh123.github.io/proofpay-agent-web/ (HTTP 200 checked 2026-12-23; root manifest `byok.supported:false`)
Repo: https://github.com/phuoclh123/proofpay-agent-web

## Screenshots (Devpost set, `qa/devpost-2026-12-23/`)
- `01-hero-desktop.png` — 574256 bytes — sha256 `2b2a308a6c0c385b475715fa34a42d3b39ece405608e60f4573cafd429a41df1`
- `02-consent-required-desktop.png` — 413510 bytes — sha256 `5008b3f28541d9ce0734f772e51408c19792e9f30acdfe52f49c6aa9290b88a5`
- `03-success-release-desktop.png` — 469772 bytes — sha256 `96c4d341145c52c7db0dabd7d94522ebeee2f09d755078ac419db1e61c14ed31`
- `04-reject-no-offer-desktop.png` — 469724 bytes — sha256 `cf92cd0ed177f35ca16c0873a1789f68ae0ed3c49c7afae666973fb525a9ca78`
- `05-tamper-blocked-desktop.png` — 471186 bytes — sha256 `fa79481170cdb083075cfbd0a74df44fb0b9ecefade2fb00a485b592af3a66c2`
- `06-northwind-cross-origin-desktop.png` — 454058 bytes — sha256 `6d88542978dcd1100411da3a181dbd1878f5c6599f1b3c547146121a3fea1216`
- `07-checker-desktop.png` — 382124 bytes — sha256 `264efb97cb109366acea788763831ac9989f902f364c8b765e05d54b8133dbd4`
- `08-hero-mobile.png` — 148580 bytes — sha256 `83121550f2ca265306b33575b6667d1dc726de638762e24ab92597b43d2452e9`
- `09-success-mobile.png` — 120594 bytes — sha256 `7df15c4d26e5c7b126b70988b74e535227afb79fe02684bbfff48c18b4f700c4`

Source note: Local QA serve of exact repo files (live build p0p1-v2 verified separately via HTTP 200 + manifest byok.supported:false on 2026-12-23) + Northwind local cross-origin; parent device-browser should recapture Devpost set from live URL before submit if localhost origin in receipt JSON is a concern. Receipt JSON in local captures shows the local QA origin; before Devpost submit, recapture the same 9 frames from the live URL on a real browser if a clean live origin is preferred. Do not edit screenshot contents.

## QA results
- Desktop 1440x1000: overflowX=False, consent initially unchecked, BYOK field disabled, build string present.
- No-consent scenario click: consent stayed unchecked (no auto-tick), decision BLOCKED, no peer request sent.
- Success: RELEASE, proofpay-seller, $9.00.
- Reject (budget $1): REJECTED — seller prices independent of budget.
- Tamper: BLOCKED / VERIFICATION_FAILED, fail closed.
- Northwind cross-origin: RELEASE, northwind-seller, $7.00 (stale $3 and premium $12 rejected by policy).
- Checker: 6/6 structural; execution NOT_TESTED, security/integrity/interoperability PARTIAL.
- Mobile 390x844: overflowX=False initial and after success; success RELEASE.
- Console errors: 0; exceptions: 0.
- Runtime tests re-run 2026-12-23: `node tests/test_runtime.mjs` → ALL TESTS PASS (51 assertions) groups A-G.
- 68 automated demo transactions evidence generated `2026-12-22T16:45:49.411Z`: RELEASE 28 / REJECTED 16 / BLOCKED 24, cross-origin 30, no-consent peer contacts 0. Automated demo only — not users, revenue, or real money.

## Reproduce
```bash
node tests/test_runtime.mjs
node scripts/qa_screenshots.mjs   # needs headless Chromium shell; writes qa/devpost-2026-12-23/
```

## Honest scope (unchanged)
Deterministic policy agents, sample data, demo SHA-256 integrity tag (not a digital signature), BYOK/LLM NOT IMPLEMENTED, no real payment/users/revenue/third-party seller claimed. Northwind is a same-team independent deployment. Video (<2 min, Le narrates himself) still pending — not recorded in this QA pass.

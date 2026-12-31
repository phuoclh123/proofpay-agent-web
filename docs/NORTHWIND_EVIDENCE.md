# Northwind interoperability evidence

- Configured remote origin: `https://cdn.jsdelivr.net` (different origin
  from this site), file
  `https://cdn.jsdelivr.net/gh/phuoclh123/proofpay-independent-seller@33db23a/offers.signed.json`.
- `allowed_peers` in `agent-manifest.json`: `["https://cdn.jsdelivr.net"]`.
- Consent: the page shows a peer consent card and contacts the origin only
  after the visitor clicks consent; declining contacts nothing.
- Fetch guards (`site-actions.js` `fetchRemoteSigned`): HTTPS-only (loopback
  excepted for tests), credentialed URLs refused, cross-origin redirects
  refused, JSON content-type required, 256 KB cap, 8 s timeout,
  `credentials: "omit"`, no API key/private context sent, seller JavaScript
  never imported or executed.
- Verification: remote signed file checked against the Northwind public key
  pinned in `trusted-sellers.json` (`northwind-2027-01`), never a key from
  the response.
- Tested: `tests/qa-remediation.test.mjs` serves the signed file from a
  second local origin (different port), fetches it through the guarded
  path, and verifies the $7 offer against the pinned key. PASS.
- VERIFIED 2026-12-30: production publication of `offers.signed.json` at
  the jsDelivr URL above returns HTTP 200; seller_id `northwind-seller`,
  key_id `northwind-2027-01`, offers northwind-stale-3 ($3, expired),
  northwind-premium-12 ($12), northwind-fresh-7 ($7), dataset hash and
  Ed25519 signature all match the pinned local copy (sha256
  12f8d472815b00a8f86e8f0a86147ccbf684a6bbc695faeafa99a3dae4bb5f62).
  The $7 offer verifies against the pinned key (21/21 tests pass).
  If a remote fetch fails, the page surfaces the error and labels any
  same-origin fallback.
- Both sellers are run by the same team; Northwind is not an independent
  third party and this is not third-party adoption. What is proven is a
  consent-first guarded fetch of a signed file from a different origin
  (jsDelivr CDN, separate repo, pinned commit) verified against a pinned
  key — not an agent-to-agent call to a partner agent network. The repo
  name `proofpay-independent-seller` is not a claim of independence.
  `seller.html` presents Northwind the same way and offers it as the
  worked add-a-seller example.

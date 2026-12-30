# Northwind interoperability evidence

- Configured remote origin: `https://cdn.jsdelivr.net` (different origin
  from this site), file
  `https://cdn.jsdelivr.net/gh/phuoclh123/proofpay-independent-seller@main/offers.signed.json`.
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
- NOT VERIFIED: production publication of `offers.signed.json` at the
  jsDelivr URL above (needs the independent-seller repo publish step).
  Until then the page surfaces the remote error and labels any same-origin
  fallback; cross-origin production flow is not claimed.
- Both sellers are run by the same team; this is not third-party adoption.

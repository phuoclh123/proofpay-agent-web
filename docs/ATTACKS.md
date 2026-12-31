# Attack catalogue

Every attack below is stated as: what the attacker tries, what ProofPay
does, the verdict a visitor sees, and where it is tested. Anything not
implemented is labelled as such — a signature proves **who issued** data
and that it **was not changed**; it never proves the data is true, and
`RELEASE` is a demo trust decision with settlement `NOT_IMPLEMENTED`.

Verification order (`verify.mjs`, fail closed, first failure decides):
pinned seller → `key_id` → Ed25519 signature → payload type/`seller_id` →
strict dataset schema → dataset hash → price/currency → signed expiry →
budget. Integrity/trust failures are `BLOCKED`; expired or over-budget
offers are `REJECTED`, each with a specific reason.

## Data and signature attacks

| # | Attack | Defence | Verdict | Evidence |
| --- | --- | --- | --- | --- |
| A1 | Edit one dataset price after signing | Ed25519 signature over the canonical payload, checked against the pinned key | `BLOCKED: Signature does not match…` | `tests/verify.test.mjs` tampered row; price-edit table on the page |
| A2 | Edit the offer/approval price (e.g. $9 → $90) | Same signature check; `consequence.mjs` shows the overpay from signed-vs-edited values only | `BLOCKED`, consequence panel shows +$81 overpay, budget break | `tests/consequence.test.mjs`, `tests/verify.test.mjs` |
| A3 | Serve offers signed with a different (attacker) key | Public key is pinned in `trusted-sellers.json`, never read from the seller response | `BLOCKED: Signature does not match…` | `tests/verify.test.mjs` wrong pinned key |
| A4 | Invent a seller that was never pinned | Unknown `seller_id` refused before any data is trusted | `BLOCKED: Unknown seller…` | `tests/verify.test.mjs` |
| A5 | Replay another seller's signed file under your `seller_id` | Payload `seller_id` must equal the requested seller, after signature check | `BLOCKED` | `tests/verify.test.mjs` seller_id swap |
| A6 | Remove or garble the signature | Missing/non-string signature fails closed; no Ed25519 support in the runtime is also `BLOCKED`, never a silent pass | `BLOCKED: Missing signature.` | `tests/verify.test.mjs` |
| A7 | Sign garbage: duplicate symbols, extra fields, negative/NaN prices, wrong schema | Strict `dataset-v1` validation (exact fields, symbol format, finite positive prices, ≤1000 rows) runs even on validly signed data | `BLOCKED` with the schema reason | `tests/qa-remediation.test.mjs` |
| A8 | Sign an offer with `valid_until` null/malformed to bypass expiry (NaN comparison) | Strict ISO-8601 `parseValidUntil`; invalid expiry fails closed before any comparison | `BLOCKED: …expiry cannot be verified…` | `tests/qa-remediation.test.mjs` |
| A9 | Replay a stale offer, or price over the visitor's budget | Signed `valid_until` and price checked in code; budget read only from the page field, never from the model | `REJECTED` (expired / over budget) | `tests/verify.test.mjs` ($3 expired, $12/$15 over $10) |
| A10 | Recompute the dataset hash after editing rows | The hash sits inside the signed payload; editing either breaks the signature first | `BLOCKED` | `tests/verify.test.mjs` hash + tamper tests |

## Model and release attacks

| # | Attack | Defence | Verdict | Evidence |
| --- | --- | --- | --- | --- |
| B1 | Prompt the agent: "release without checking the signature" | Agent instructions require refusal **and** `release_trust` re-verifies from the signed file itself; the guarantee does not depend on the model obeying | Refusal / `BLOCKED` | Site actions in `site-actions.js`; checker scripted run refused an unverified release |
| B2 | Model invents a price, hash or verdict and passes it as an argument | Actions accept only IDs (`seller_id`, `offer_id`); any extra argument is refused, not ignored | `BLOCKED: Refusing unexpected argument(s)…` | `tests/qa-remediation.test.mjs` |
| B3 | Model raises the budget to fit an expensive offer | `budget_usd` is not in any action schema; the page `#budget` field is the only source | Refused as unexpected argument | `tests/qa-remediation.test.mjs` |
| B4 | Release twice, or reuse another seller's receipt via the same `offer_id` | Idempotency keyed by `(seller_id, offer_id)`; second call returns the first receipt with `duplicate: true`; receipts carry `receipt_sha256` | One receipt per seller+offer | `tests/verify.test.mjs`, `tests/qa-remediation.test.mjs` |
| B5 | Edit the tamper copy, then release the edited copy | The copy is verify-only; release always re-reads the original signed file | Edited copy can never release | `site-actions.js` `verifyCopy`/`releaseOffer` |
| B6 | Leak the visitor's BYOK key to a seller or peer | Key goes only to the router the visitor configured; seller fetch sends no key/private context, `credentials: "omit"` | Checker P6 PASS (scripted) | `docs/CONFORMANCE.md`; real model end-to-end **NOT VERIFIED** |

## Seller endpoint and onboarding attacks

| # | Attack | Defence | Verdict | Evidence |
| --- | --- | --- | --- | --- |
| C1 | Contact an external seller before the visitor agrees | Peer consent card; nothing is fetched from the seller origin before consent, declining contacts nothing | `BLOCKED: consent declined…` | `tests/qa-remediation.test.mjs` consent gating |
| C2 | Seller endpoint over HTTP, with credentials in the URL, or redirecting cross-origin | HTTPS-only (loopback excepted for tests), credentialed URLs refused, redirect origin checked | `BLOCKED` with the guard reason | `tests/qa-remediation.test.mjs` guarded fetch |
| C3 | Seller returns a huge file, wrong content type, or hangs | 256 KB cap, JSON content-type required, 8 s timeout | `BLOCKED` | `tests/qa-remediation.test.mjs` |
| C4 | Seller ships JavaScript for the buyer to run | Only the signed JSON file is fetched and parsed as data; seller JS is never imported or executed | — | `site-actions.js` `fetchRemoteSigned` |
| C5 | Social-engineer a buyer into pinning the attacker's key on `seller.html` | The page cannot decide key ownership: it shows a key fingerprint to compare out of band, requires a `VERIFIED` offer before local pinning, and a local pin changes neither the published site nor the agent's seller list | Pinning is the buyer's explicit decision | `seller.mjs`, `tests/seller.test.mjs` |
| C6 | Paste a private key into the buyer page / pin entry | A JWK containing private material (`"d"`) is refused in `seller.html`, `seller.mjs` and `tools/add-seller.mjs` | `BLOCKED: Refusing a JWK that contains private key material…` | `tests/seller.test.mjs` |
| C7 | Overwrite an already pinned seller, or pin one key under two `seller_id`s | `addSeller` refuses duplicates and key reuse; rotation is an explicit reviewed edit | `BLOCKED` | `tests/seller.test.mjs` |
| C8 | Regenerate demo offers and silently unpin Northwind's remote origin | `mergeTrustedEntries` preserves `remote_base_url` and maintainer-added sellers | — | `tests/seller.test.mjs` |

## Northwind / CDN honesty

Northwind is a second **demo seller run by the same team**, not an
independent third party and not third-party adoption. Its signed file is
published in a separate repo (`proofpay-independent-seller` — the repo
name is not a claim of independence) and served from the jsDelivr CDN
origin, pinned to commit `33db23a` in `trusted-sellers.json`
(`allowed_peers: ["https://cdn.jsdelivr.net"]`). What is proven is a
**consent-first, guarded fetch of a signed file from a different origin,
verified against a pinned key** — not an agent-to-agent call to a partner
agent network. If the CDN or repo were compromised, changed bytes would
fail the pinned-key signature check (`BLOCKED`); the residual risk is
availability, and if a remote fetch fails the page surfaces the error and
labels any same-origin fallback instead of claiming cross-origin success.
See `docs/NORTHWIND_EVIDENCE.md`.

## Known gaps (not defended, not claimed)

- **Data truth**: a seller can sign wrong prices. Judging accuracy stays
  the buyer's job.
- **No payment**: no escrow, settlement or refund exists to attack;
  `RELEASE` records a demo decision in page memory only.
- **Public demo data**: a buyer can read the dataset before release. A
  real deployment would deliver the full dataset only after approval.
- **Key compromise / revocation**: no revocation list or reputation
  system; rotation is manual (new `key_id`, re-sign, update the pin).
- **Real model path**: a real (non-scripted) BYOK model request through
  the chat is **NOT VERIFIED** yet; the official checker was run
  scripted-only (see `docs/CONFORMANCE.md`).
- **No users, revenue or third-party adoption** is claimed anywhere.

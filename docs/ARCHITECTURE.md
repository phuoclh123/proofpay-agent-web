# Architecture

ProofPay Agent Web is a static agentic website. There is no server, no
token, no wallet, and no blockchain. Everything a judge needs runs in the
browser from published files.

## Components

| Part | File(s) | Role |
| --- | --- | --- |
| Agent network | `proofpay.hocon`, built to `proofpay.network.json` | Two agents: `proofpay_assistant` (front agent) and `release_guardian` (holds the irreversible action). |
| Browser runtime | `runtime/` | Official Cognizant agentify-website runtime, copied unchanged (Apache 2.0). Runs the network, the chat, key handling, and confirmation dialogs. |
| Manifest | `agent-manifest.json`, `links.json` | Publishes the network, the BYOK router (Otari), `allowed_peers`, and the site actions. |
| Site actions | `site-actions.js` | `list_sellers`, `fetch_offers`, `verify_delivery` (read) and `release_trust` (irreversible). Actions accept only IDs. |
| Verification core | `verify.mjs` | Pure module shared by the page and the tests. Ed25519 signature, dataset hash, schema, expiry, budget. |
| Trust list | `trusted-sellers.json` | Pinned public key, key_id, and base URL per seller. Never read from a seller response. |
| Signed offers | `sellers/<seller_id>/offers.signed.json`; Northwind also configured at `https://cdn.jsdelivr.net/gh/phuoclh123/proofpay-independent-seller@33db23a/offers.signed.json` (publication verified 2026-12-30) | Payload (dataset, offers, `valid_until`) plus a base64url Ed25519 signature over the canonical payload. |
| Signing tool | `tools/sign-offers.mjs` | Generates keys outside the repo and signs offers. Shared for other sellers to reuse. |
| Seller onboarding | `seller.html`, `seller.mjs`, `tools/add-seller.mjs` | Validate a candidate pin, consent-first guarded fetch, verify every offer before pinning; browser pinning is local-only, maintainer pinning is dry-run by default. |
| Interface | `index.html`, `assistant.css`, `site.js` | Verification-ledger design: guided demo, price-edit table tamper test, verdict stamp plus sticky verdict bar, chat; Northwind/raw-JSON/history collapsed to keep the page short. `checker.html` is a secondary manifest checker page, not a conformance verdict. `seller.html` is the add-a-seller page (local pin only). |
| Consequence | `consequence.mjs` | Pure module: diffs an edited copy's prices against the signed original and states what blind approval would have meant (overpay, budget break, false dataset price). Never decides trust and never estimates a trading loss. |

## Data flow

1. Offline, each seller signs `offers.signed.json` with an Ed25519 private
   key stored outside the repo (`~/.proofpay-keys/`, mode 600).
2. The page fetches the signed file directly in code. Signed data never
   travels through the model's reply, so the model cannot alter prices,
   hashes, or verdicts.
3. `verify.mjs` checks, in order: seller is in the pinned trust list →
   `key_id` matches → signature is valid → `seller_id` matches the payload →
   dataset SHA-256 matches the signed hash → schema and price are valid
   (`price_usd > 0`, currency USD) → offer is within `valid_until` → price
   is within budget. The first failure decides the verdict: `BLOCKED` for
   integrity/trust failures, `REJECTED` for expired or over-budget offers,
   each with a specific reason.
4. Only a verified offer can be released. `release_trust` re-verifies from
   the signed file (it does not trust an earlier result or any parameter
   from the model), the runtime shows a confirmation dialog with seller,
   offer, price, key_id, and dataset hash, and the release is idempotent:
   a second call returns the first receipt with `duplicate: true`.
5. The guided demo ("Guided demo, no AI model") calls the same site actions
   directly, so the no-key path and the chat path share one verification
   core. The price-edit table (and the collapsed raw-JSON box) verify a
   copy only; release always re-reads the original signed file, so an
   edited copy can never release. `consequence.mjs` only explains the
   edit from signed-vs-edited values; it cannot mark anything verified.

## Agent network

The network is deliberately minimal — no agent exists only as a name:

- `proofpay_assistant` (front agent): `website_list_sellers`,
  `website_fetch_offers`, `website_verify_delivery`, and delegation to
  `release_guardian`. Its instructions require verification before any
  release and refusal if asked to skip checking.
- `release_guardian`: the only agent with `website_release_trust`, called
  only after verification succeeded in the conversation.

Grounding rules in `proofpay.hocon` require facts to come only from tool
results, forbid inventing prices or statuses, and state that ProofPay cannot
make a real payment. No agent passes private context to another (deny by
default). `allowed_peers` lists only the jsDelivr CDN origin configured for
Northwind, contacted only after explicit visitor consent; production
publication of its signed file there was verified 2026-12-30 (HTTP 200, content matches the pinned copy).

## Build

`proofpay.network.json` is generated from `proofpay.hocon` with the official
`build_network.mjs` script and is never edited by hand. The site is plain
static files and can be served by any static host; the published site must
use HTTPS.

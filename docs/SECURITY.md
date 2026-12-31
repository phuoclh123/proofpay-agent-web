# Security model

## What the signature proves — and what it does not

An Ed25519 signature over the canonical payload proves **who issued** the
offers and dataset and that **nothing changed after signing**. It does not
prove the data is true: a seller can sign wrong prices. ProofPay removes
tampering, impersonation, staleness, and over-budget surprises from the
approval decision; judging whether a seller's data is accurate remains the
buyer's job.

`RELEASE` is a demo trust decision. There is no payment, escrow, or
settlement (`NOT_IMPLEMENTED`), and the demo dataset is public sample data
that a buyer can read before release. Both sellers are run by the same team.

## Trust root: pinned keys

The buyer pins each seller's public key in `trusted-sellers.json`
(`seller_id`, `base_url`, `key_id`, `public_key_jwk`). The key is never
taken from the seller's own response, so a compromised or impersonated
seller endpoint cannot substitute its own key. An unknown seller, a
`key_id` mismatch, or a `seller_id` mismatch inside the payload is
`BLOCKED`. Key rotation is manual: publish a new `key_id`, re-sign, and
update the pinned list. There is no revocation list yet.

Private keys live outside the repo (`~/.proofpay-keys/`, directory mode 700,
files mode 600), are never committed, and `.gitignore` blocks `*.private.jwk`
and `.proofpay-keys/`. No API key is published in the site files.

## Fail-closed verification

`verify.mjs` checks in a fixed order and stops at the first failure:
trusted seller → key_id → signature → seller match → dataset hash → schema
and price validity → expiry → budget. Editing one dataset row or one price
after signing breaks the signature (`BLOCKED`). A missing signature, an
invalid price (zero, negative, wrong currency), or a browser without
Ed25519 WebCrypto support is also `BLOCKED`, never a silent pass. An invalid, null, empty, or malformed signed `valid_until` is `BLOCKED`
(fail closed; a NaN date comparison can never bypass expiry), and signed
datasets must pass strict dataset-v1 validation (exact fields, symbol
format, finite positive prices, no duplicates) — a signature proves
origin/integrity, not data validity. Expired
offers and over-budget offers are `REJECTED` with the signed `valid_until`
or price as the reason; freshness comes from the signed payload, not from
the buyer's clock creating timestamps for the seller.

## The model cannot decide facts

Site actions accept only IDs (`seller_id`, `offer_id`); the budget is read
only from the page's `#budget` field (default 10), never from the model, with
`additionalProperties: false` schemas. Hashes, prices, and verdicts are
never accepted from the model; signed data is fetched by code and checked
by `verify.mjs`. `release_trust` re-verifies from the signed file at
release time, requires the visitor to confirm seller/offer/price/key/hash
in a dialog, and is idempotent per (seller_id, offer_id) within the page
session, so sellers reusing an offer_id never share a receipt. Receipts
carry a `receipt_sha256` over their core fields. Action arguments outside
the declared schema (price, hash, verdict, keys) are refused, not ignored. The agent
instructions additionally require refusing any request to release without
checking, but the guarantee does not depend on the model obeying: an
unverified, expired, or tampered offer is refused by the action itself.

The editable tamper box verifies a copy only. Release always re-reads the
original signed file, so a modified copy can never be released.

## Visitor key and private context

The chat uses the visitor's own OpenRouter/Otari key through the official
runtime; the key goes only to the model router the visitor configured and
is never sent to a seller or peer. No agent passes private context to
another agent (deny by default). `allowed_peers` lists only `https://cdn.jsdelivr.net` (Northwind's
configured origin). The external seller is contacted only after the
visitor clicks the peer consent card; the fetch is HTTPS-only, rejects
credentialed URLs and cross-origin redirects, checks content type, caps
the response at 256 KB, times out after 8 s, sends no key or private
context, and never imports or executes seller JavaScript. Production
publication of the signed file at that remote URL was verified
2026-12-30 (HTTP 200, content matches the pinned copy); the page still
labels any same-origin fallback if a remote fetch fails.

## Adding a seller

`seller.html` + `seller.mjs` validate a candidate pin (HTTPS endpoint,
Ed25519 public JWK only — private material refused, no duplicates or key
reuse), fetch the signed file only after an explicit consent click
through the same guarded path, and require a `VERIFIED` offer before a
local pin. A local pin lives in that visitor's browser only: it does
not edit `trusted-sellers.json`, `allowed_peers`, or the agent's seller
enum. Maintainer pinning uses `tools/add-seller.mjs` (dry run by
default). Pinning an attacker's key remains the buyer's decision — the
page shows a key fingerprint to compare out of band and cannot decide
key ownership. See `docs/ATTACKS.md` (C5–C8) and `docs/SELLER_GUIDE.md`.

## Known gaps

- No payment, escrow, or settlement; release is a recorded demo decision,
  kept only in page memory.
- Demo data is public and sample data; both sellers are same-team.
- No key revocation, no seller reputation, and no check that signed data is
  factually correct.
- A real model request through the chat is `VERIFIED` in v7 (real model verified; the earlier official checker run was scripted-only, see docs/CONFORMANCE.md).

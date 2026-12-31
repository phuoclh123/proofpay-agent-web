# Seller guide: get your signed offers verified by ProofPay

ProofPay trusts a seller for exactly one reason: a buyer **pinned your
Ed25519 public key out of band** and your signed offers verify against
it. There is no registration server, token, wallet or blockchain. This
guide is the whole onboarding path, with its limits stated plainly.

## 1. Create a key pair, offline

Generate an Ed25519 key pair on a machine you control. The private key
never leaves your side: never commit it, never paste it into a buyer
page (ProofPay refuses a JWK containing private material, `"d"`), and
store it outside any repo with restrictive permissions. The demo tool
keeps keys in `~/.proofpay-keys/` (directory mode 700, files mode 600)
and `.gitignore` blocks `*.private.jwk`.

Choose stable identifiers:

- `seller_id` — lowercase letters, digits, hyphens (e.g. `northwind-seller`)
- `key_id` — names this key (e.g. `northwind-2027-01`); rotate by
  publishing a new `key_id`, re-signing, and asking buyers to update the
  pin. There is no revocation list yet.

## 2. Sign your offers file

The signed file is one JSON object: a `payload` plus a base64url Ed25519
`signature` over the canonical payload (keys sorted, no whitespace — see
`canonical()` in `verify.mjs`, shared by signer, page and tests):

```json
{
  "payload": {
    "type": "proofpay-signed-offers/v1",
    "seller_id": "your-seller",
    "key_id": "your-seller-2027-01",
    "issued_at": "2026-12-30T00:00:00Z",
    "dataset": { "schema": "dataset-v1", "rows": [
      { "symbol": "BTC", "price_usd": 97412.5 } ] },
    "dataset_sha256": "<sha256 of the canonical dataset>",
    "offers": [
      { "id": "your-fresh-9", "price_usd": 9, "currency": "USD",
        "valid_until": "2027-03-31T00:00:00Z" } ]
  },
  "signature": "<base64url Ed25519 signature over canonical(payload)>"
}
```

Rules the verifier enforces, signed or not (fail closed):

- Dataset: exactly `{schema, rows}`; `schema` is `dataset-v1`; 1–1000
  rows; each row exactly `{symbol, price_usd}`; symbol `^[A-Z0-9]{2,12}$`,
  no duplicates; `price_usd` a finite number > 0.
- Offers: `price_usd` finite and > 0, `currency` exactly `USD`,
  `valid_until` a strict ISO-8601 timestamp — null or malformed expiry
  is `BLOCKED`, never treated as "no expiry".
- `dataset_sha256` must equal the SHA-256 of the canonical dataset.

`tools/sign-offers.mjs` is the shared reference signer. It generates the
two demo sellers in this repo; adapt its seller list (or copy its
signing core) for your own `seller_id`, dataset and offers. Regenerating
preserves maintainer-pinned remote origins and added sellers
(`mergeTrustedEntries` in `seller.mjs`).

## 3. Publish the signed file

Serve `offers.signed.json` at a stable **HTTPS** URL with CORS
(`Access-Control-Allow-Origin: *` is enough; the file is public data).
The buyer fetch is guarded: HTTPS only, no credentials in the URL, no
cross-origin redirect, JSON content type, 256 KB cap, 8 s timeout, no
visitor key or private context sent, and your JavaScript is never
imported or executed — publish data, not code.

Northwind, the second demo seller (same team as ProofPay, not a third
party), is the worked example: its file is published in a separate repo
and served from the jsDelivr CDN, pinned to a commit —
`https://cdn.jsdelivr.net/gh/phuoclh123/proofpay-independent-seller@33db23a/offers.signed.json`.
Pinning a commit means the bytes cannot change under the buyer; if they
ever did, the pinned-key signature check would block them.

## 4. Give buyers your pin, out of band

A buyer pins exactly this entry — note the public key comes from you
through a channel the buyer already trusts, **never** from your offers
endpoint, so a compromised endpoint cannot swap in its own key:

```json
{
  "seller_id": "your-seller",
  "base_url": "./sellers/your-seller/",
  "key_id": "your-seller-2027-01",
  "public_key_jwk": { "key_ops": ["verify"], "ext": true,
    "alg": "Ed25519", "kty": "OKP", "crv": "Ed25519", "x": "…" },
  "remote_base_url": "https://seller.example/"
}
```

Buyers can test you before pinning anything: `seller.html` on the
ProofPay site validates the entry, fetches your signed file only after
an explicit consent click, verifies every offer against the candidate
key, and shows a key fingerprint to compare with you out of band.
Pinning there is local to that visitor's browser only — it does not
publish you, and the agent cannot use you yet.

## 5. Maintainer pinning (what makes the agent able to use you)

A ProofPay maintainer reviews the exported entry and pins it with the
shared tool. Dry run first — it verifies your signed file against the
candidate key and writes nothing:

```sh
node tools/add-seller.mjs --entry entry.json --signed offers.signed.json
node tools/add-seller.mjs --entry entry.json --signed offers.signed.json --write
```

Duplicates, key reuse under a second `seller_id`, private keys,
non-HTTPS endpoints and unverified signed files are refused. After
pinning in `trusted-sellers.json`, the maintainer still has to add your
origin to `allowed_peers` in `agent-manifest.json` and your `seller_id`
to the site-actions enum, then re-run the unit tests and the official
checker. Until then you are verifiable, but not agent-reachable — that
gap is deliberate, not an oversight.

## Checklist

- [ ] Private key offline, outside any repo, never shared
- [ ] `seller_id` / `key_id` stable; payload type `proofpay-signed-offers/v1`
- [ ] Dataset passes strict `dataset-v1`; offers priced in USD with a
      strict ISO-8601 `valid_until` in the future
- [ ] `offers.signed.json` on HTTPS with CORS, ≤ 256 KB, stable URL
      (commit-pinned if served from a repo/CDN)
- [ ] Pin entry handed to buyers out of band; fingerprint compared
- [ ] Verified on `seller.html` (at least one offer `VERIFIED`) before
      asking a maintainer to pin

## Honest limits

- A valid signature proves you issued the data and it was not changed.
  It does not prove your data is true, and ProofPay does not claim
  otherwise to buyers.
- `RELEASE` is a demo trust decision: there is no payment, escrow or
  settlement (`NOT_IMPLEMENTED`), so being pinned earns verification,
  not revenue. No users or third-party adoption is claimed.
- Demo datasets are public sample data. If your real dataset must stay
  private until approval, that delivery step is yours to build; this
  protocol verifies the signed offer and dataset hash.
- Key rotation is manual and there is no revocation list: if your
  private key leaks, tell buyers immediately and rotate `key_id`.

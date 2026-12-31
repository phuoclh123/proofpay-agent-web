# Threat model

| Threat | Mitigation | Status |
| --- | --- | --- |
| Tampered dataset/price after signing | Ed25519 signature over canonical payload, pinned key | Implemented, tested |
| Impersonated seller / swapped key | Public key pinned in `trusted-sellers.json`, never from seller response; unknown seller/key_id/seller_id BLOCKED | Implemented, tested |
| Signed but invalid expiry (null/malformed/NaN) | Strict ISO-8601 `parseValidUntil`, fail closed | Implemented, tested |
| Signed garbage dataset | Strict dataset-v1 validation (exact fields, types, ranges, duplicates) | Implemented, tested |
| Stale / over-budget offer | Signed `valid_until` and price checked in code | Implemented, tested |
| Model invents price/hash/verdict or skips checks | Actions accept only IDs; extra arguments refused; release re-verifies | Implemented, tested |
| Cross-seller receipt reuse via same offer_id | Idempotency keyed by (seller_id, offer_id); receipt hash | Implemented, tested |
| Malicious/compromised seller endpoint | HTTPS-only, no credentialed URL, redirect-origin check, content-type check, 256 KB cap, 8 s timeout, no seller JS executed, consent before contact, no key/private context sent | Implemented, tested locally; production remote publication verified 2026-12-30 |
| Visitor BYOK key leakage | Official runtime sends key only to chosen router; checker P6 PASS (scripted) | Partially verified; real model NOT VERIFIED |
| Signature proves data is true | Not claimed: signature proves issuer + integrity only | Honest limit |
| Payment/settlement safety | No payment exists; RELEASE is a demo decision, settlement NOT_IMPLEMENTED | Honest limit |
| Buyer socially engineered into pinning an attacker key | Fingerprint shown for out-of-band comparison; VERIFIED offer required before local pin; local pin does not reach the agent or published site | Implemented, tested; key ownership remains buyer's decision |
| Private key pasted into buyer page / pin entry | JWK with private material (`"d"`) refused in page, module and CLI | Implemented, tested |
| Pinned seller silently overwritten / one key, two seller_ids | `addSeller` refuses duplicates and key reuse; rotation is a reviewed edit | Implemented, tested |
| Key revocation / seller reputation | None yet; manual key rotation via new key_id | Not implemented |

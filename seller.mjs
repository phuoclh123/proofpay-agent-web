// Seller onboarding helpers (v7 Stage 2+3+5).
//
// Trust rule that never changes: a seller is trusted only because a buyer
// pinned {seller_id, key_id, public_key_jwk} out of band. Nothing in a
// seller's own response can pin itself. This module only validates and
// normalises a candidate entry a human supplied, and verifies a signed
// file against that candidate before anyone pins it.
//
// Adding a seller in seller.html stores the entry in that visitor's
// browser only (localStorage). It does not publish anything, does not
// edit trusted-sellers.json, and does not give the agent a new seller:
// the site actions keep their fixed seller enum until a maintainer pins
// the entry in the repo (tools/add-seller.mjs) and adds the origin to
// allowed_peers after review.
import { canonical, sha256Hex, verifySignedOffer } from "./verify.mjs";

const SELLER_ID = /^[a-z0-9][a-z0-9-]{2,63}$/;
const KEY_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{2,63}$/;
const B64URL_32 = /^[A-Za-z0-9_-]{43}$/; // 32-byte Ed25519 public key, unpadded
const ENTRY_FIELDS = ["seller_id", "key_id", "public_key_jwk", "base_url", "remote_base_url"];

const bad = reason => ({ ok: false, decision: "BLOCKED", reason });

// Normalise a signed-offers location to a base URL ending in "/".
// External sellers must be HTTPS; a same-origin relative base (the demo
// sellers) is accepted only in the exact "./sellers/<id>/" shape so a
// candidate cannot point the buyer at arbitrary local paths.
export function normaliseBaseUrl(value, sellerId) {
  if (typeof value !== "string" || !value.trim()) return bad("Signed-offers URL is required.");
  const raw = value.trim();
  if (raw.startsWith("./")) {
    if (raw !== `./sellers/${sellerId}/`)
      return bad(`Relative base_url must be exactly "./sellers/${sellerId}/"; got "${raw}".`);
    return { ok: true, base_url: raw, origin: null };
  }
  let u;
  try { u = new URL(raw); } catch { return bad(`Signed-offers URL is not a valid URL: "${raw}".`); }
  if (u.protocol !== "https:" && u.hostname !== "127.0.0.1" && u.hostname !== "localhost")
    return bad(`Refusing non-HTTPS seller URL: ${u.origin}. A seller endpoint must use HTTPS.`);
  if (u.username || u.password) return bad("Refusing seller URL with embedded credentials.");
  if (u.search || u.hash) return bad("Seller URL must not carry a query string or fragment.");
  let path = u.pathname;
  if (path.endsWith("/offers.signed.json")) path = path.slice(0, -"offers.signed.json".length);
  if (!path.endsWith("/")) path += "/";
  return { ok: true, base_url: u.origin + path, origin: u.origin };
}

// Validate + normalise a candidate pinned entry. Returns the exact shape
// stored in trusted-sellers.json. A private key anywhere in the JWK is a
// hard refusal: the buyer only ever needs the public half.
export function validateSellerEntry(input) {
  if (!input || typeof input !== "object" || Array.isArray(input))
    return bad("Seller entry must be a JSON object.");
  const extra = Object.keys(input).filter(k => !ENTRY_FIELDS.includes(k));
  if (extra.length)
    return bad(`Refusing unexpected field(s) ${extra.join(", ")}: a pinned entry is exactly ${ENTRY_FIELDS.join(", ")}.`);
  const { seller_id, key_id, public_key_jwk } = input;
  if (typeof seller_id !== "string" || !SELLER_ID.test(seller_id))
    return bad(`seller_id must match ${SELLER_ID} (lowercase letters, digits, hyphens); got ${JSON.stringify(seller_id)}.`);
  if (typeof key_id !== "string" || !KEY_ID.test(key_id))
    return bad(`key_id must match ${KEY_ID}; got ${JSON.stringify(key_id)}.`);
  const jwk = public_key_jwk;
  if (!jwk || typeof jwk !== "object" || Array.isArray(jwk))
    return bad("public_key_jwk must be a JWK object.");
  if ("d" in jwk || /private/i.test(JSON.stringify(Object.keys(jwk))))
    return bad("Refusing a JWK that contains private key material (\"d\"). Pin only the public key; never paste a private key into a buyer page.");
  if (jwk.kty !== "OKP" || jwk.crv !== "Ed25519")
    return bad(`public_key_jwk must be an Ed25519 OKP key (kty "OKP", crv "Ed25519"); got kty=${JSON.stringify(jwk.kty)} crv=${JSON.stringify(jwk.crv)}.`);
  if (typeof jwk.x !== "string" || !B64URL_32.test(jwk.x))
    return bad("public_key_jwk.x must be the 43-character base64url Ed25519 public key.");
  if (jwk.key_ops !== undefined &&
      (!Array.isArray(jwk.key_ops) || jwk.key_ops.some(op => op !== "verify")))
    return bad("public_key_jwk.key_ops may only contain \"verify\" on the buyer side.");
  const urlValue = input.remote_base_url ?? input.base_url;
  if (urlValue === undefined) return bad("Entry needs base_url or remote_base_url pointing at offers.signed.json.");
  const norm = normaliseBaseUrl(urlValue, seller_id);
  if (!norm.ok) return norm;
  const entry = {
    seller_id,
    base_url: norm.origin ? `./sellers/${seller_id}/` : norm.base_url,
    key_id,
    public_key_jwk: { key_ops: ["verify"], ext: true, alg: "Ed25519", kty: "OKP", crv: "Ed25519", x: jwk.x },
    ...(norm.origin ? { remote_base_url: norm.base_url } : {}),
  };
  return { ok: true, entry, origin: norm.origin };
}

// Short fingerprint a human can compare out of band before pinning.
// It identifies the key; it does not prove who owns it.
export async function keyFingerprint(entry) {
  const hex = await sha256Hex(canonical(entry.public_key_jwk));
  return hex.slice(0, 32).replace(/(.{4})/g, "$1 ").trim();
}

// Add a validated entry to a trusted list without mutating the input.
// Refuses duplicates and silent key replacement: rotating a key is a
// deliberate edit of the pinned list, never an add.
export function addSeller(trusted, input) {
  const v = validateSellerEntry(input);
  if (!v.ok) return v;
  const list = Array.isArray(trusted) ? trusted : [];
  const clash = list.find(s => s.seller_id === v.entry.seller_id);
  if (clash)
    return bad(`seller_id "${v.entry.seller_id}" is already pinned (key_id "${clash.key_id}"). Refusing to overwrite a pinned key; key rotation must be an explicit, reviewed edit.`);
  const sameKey = list.find(s => s.public_key_jwk?.x === v.entry.public_key_jwk.x);
  if (sameKey)
    return bad(`This public key is already pinned for seller "${sameKey.seller_id}". Refusing to pin one key under two seller_ids.`);
  return { ok: true, entry: v.entry, trusted: [...list, v.entry] };
}

// Verify every offer in a signed file against a candidate entry, before
// pinning. A candidate with no VERIFIED offer must not be pinned from
// seller.html: the signature, expiry and budget checks are the same
// verify.mjs checks the buyer page runs.
export async function verifySellerCandidate(input, signed, { budget_usd = 10, now = Date.now() } = {}) {
  const v = validateSellerEntry(input);
  if (!v.ok) return v;
  const offers = signed?.payload?.offers;
  if (!Array.isArray(offers) || offers.length === 0)
    return bad("Signed file has no offers array to verify.");
  const results = [];
  for (const offer of offers) {
    const r = await verifySignedOffer(signed, [v.entry], {
      seller_id: v.entry.seller_id, offer_id: offer?.id, budget_usd, now,
    });
    results.push({ offer_id: offer?.id ?? null, price_usd: offer?.price_usd ?? null,
      valid_until: offer?.valid_until ?? null, decision: r.decision,
      ...(r.ok ? {} : { reason: r.reason }) });
  }
  return { ok: results.some(r => r.decision === "VERIFIED"),
    decision: results.some(r => r.decision === "VERIFIED") ? "VERIFIED" : "BLOCKED",
    entry: v.entry, results,
    ...(results.some(r => r.decision === "VERIFIED") ? {}
      : { reason: "No offer verified against the candidate pinned key. Do not pin this seller." }) };
}

// When tools/sign-offers.mjs regenerates the demo sellers it must not
// silently drop a maintainer-pinned remote_base_url (Northwind's jsDelivr
// origin) or any other seller a maintainer added. Generated entries win
// for their own seller_id; their remote_base_url is preserved; sellers
// the tool does not generate are kept untouched.
export function mergeTrustedEntries(existing, generated) {
  const byId = new Map((existing || []).map(s => [s.seller_id, s]));
  const out = [];
  for (const g of generated || []) {
    const prev = byId.get(g.seller_id);
    out.push(prev?.remote_base_url && !g.remote_base_url
      ? { ...g, remote_base_url: prev.remote_base_url } : g);
    byId.delete(g.seller_id);
  }
  for (const rest of byId.values()) out.push(rest);
  return out;
}

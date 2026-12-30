// Pure Ed25519 signed-offer verification. Shared by the page and tests.
// The model never supplies facts here: callers pass the signed file as
// fetched by code and the pinned trusted-sellers list.
export function canonical(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  return "{" + Object.keys(value).sort().map(k => JSON.stringify(k) + ":" + canonical(value[k])).join(",") + "}";
}
export async function sha256Hex(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, "0")).join("");
}
function b64urlToBytes(s) {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - s.length % 4) % 4);
  const bin = atob(b64);
  return Uint8Array.from(bin, c => c.charCodeAt(0));
}
const fail = (decision, reason, extra = {}) => ({ ok: false, decision, reason, ...extra });

// Strict ISO-8601 expiry: reject null/empty/malformed/non-finite. A NaN from
// Date.parse must never reach a comparison (NaN <= now is false, which would
// silently bypass expiry). Fail closed.
export function parseValidUntil(value) {
  if (typeof value !== "string" || !value.trim()) return null;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/.test(value.trim())) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

// Strict dataset-v1 validation. Signature = origin/integrity, not truth:
// signed garbage must still be rejected here.
export function validateDataset(dataset) {
  if (!dataset || typeof dataset !== "object" || Array.isArray(dataset)) return "Dataset is not an object.";
  const keys = Object.keys(dataset).sort();
  if (keys.join(",") !== "rows,schema") return `Dataset must contain exactly schema and rows; got ${keys.join(",") || "nothing"}.`;
  if (dataset.schema !== "dataset-v1") return `Dataset schema invalid: expected dataset-v1, got ${JSON.stringify(dataset.schema)}.`;
  if (!Array.isArray(dataset.rows) || dataset.rows.length === 0) return "Dataset rows must be a non-empty array.";
  if (dataset.rows.length > 1000) return "Dataset rows exceed the 1000-row limit.";
  const seen = new Set();
  for (let i = 0; i < dataset.rows.length; i++) {
    const row = dataset.rows[i];
    if (!row || typeof row !== "object" || Array.isArray(row)) return `Dataset row ${i} is not an object.`;
    const rk = Object.keys(row).sort();
    if (rk.join(",") !== "price_usd,symbol") return `Dataset row ${i} must contain exactly symbol and price_usd; got ${rk.join(",") || "nothing"}.`;
    if (typeof row.symbol !== "string" || !/^[A-Z0-9]{2,12}$/.test(row.symbol)) return `Dataset row ${i} symbol invalid: ${JSON.stringify(row.symbol)}.`;
    if (seen.has(row.symbol)) return `Dataset row ${i} duplicates symbol ${row.symbol}.`;
    seen.add(row.symbol);
    if (typeof row.price_usd !== "number" || !Number.isFinite(row.price_usd) || row.price_usd <= 0 || row.price_usd > 1e12)
      return `Dataset row ${i} price_usd invalid: ${JSON.stringify(row.price_usd)} (must be a finite number > 0).`;
  }
  return null;
}

// Verify one offer inside a signed-offers file against the pinned trust list.
// Order: trusted seller -> key_id -> signature -> seller match -> dataset
// hash -> schema/values -> expiry -> budget. Any failure fails closed.
export async function verifySignedOffer(signed, trustedSellers, { seller_id, offer_id, budget_usd = 10, now = Date.now() } = {}) {
  const trusted = (trustedSellers || []).find(s => s.seller_id === seller_id);
  if (!trusted) return fail("BLOCKED", `Unknown seller "${seller_id}": not in the pinned trusted-sellers list.`);
  const payload = signed?.payload;
  if (!payload || typeof payload !== "object") return fail("BLOCKED", "Signed offers file has no payload.");
  if (payload.key_id !== trusted.key_id) return fail("BLOCKED", `key_id mismatch: file says "${payload.key_id}", pinned key is "${trusted.key_id}".`);
  if (!signed.signature || typeof signed.signature !== "string") return fail("BLOCKED", "Missing signature.");
  let signatureOk = false;
  try {
    const key = await crypto.subtle.importKey("jwk", trusted.public_key_jwk, { name: "Ed25519" }, false, ["verify"]);
    signatureOk = await crypto.subtle.verify({ name: "Ed25519" }, key, b64urlToBytes(signed.signature), new TextEncoder().encode(canonical(payload)));
  } catch {
    return fail("BLOCKED", "Ed25519 verification is not supported in this browser/runtime.");
  }
  if (!signatureOk) return fail("BLOCKED", "Signature does not match the payload: the signed data was changed after signing.");
  if (payload.type !== "proofpay-signed-offers/v1") return fail("BLOCKED", `Unexpected payload type "${payload.type}".`);
  if (payload.seller_id !== seller_id) return fail("BLOCKED", `seller_id mismatch: payload is for "${payload.seller_id}", not "${seller_id}".`);
  const dataset = payload.dataset;
  const datasetError = validateDataset(dataset);
  if (datasetError) return fail("BLOCKED", datasetError);
  const hash = await sha256Hex(canonical(dataset));
  if (hash !== payload.dataset_sha256) return fail("BLOCKED", "Dataset hash does not match the signed dataset_sha256.");
  const offer = (payload.offers || []).find(o => o.id === offer_id);
  if (!offer) return fail("BLOCKED", `Unknown offer_id "${offer_id}" for seller "${seller_id}".`);
  if (!(typeof offer.price_usd === "number" && Number.isFinite(offer.price_usd) && offer.price_usd > 0) || offer.currency !== "USD")
    return fail("BLOCKED", `Offer "${offer_id}" has invalid price/currency.`, { offer });
  const validUntilMs = parseValidUntil(offer.valid_until);
  if (validUntilMs === null)
    return fail("BLOCKED", `Offer "${offer_id}" has invalid valid_until ${JSON.stringify(offer.valid_until ?? null)}: expiry cannot be verified, failing closed.`, { offer });
  if (!Number.isFinite(now)) return fail("BLOCKED", "Current time is invalid; failing closed.");
  if (validUntilMs <= now)
    return fail("REJECTED", `Offer "${offer_id}" expired at ${offer.valid_until} (stale).`, { offer });
  if (!(typeof budget_usd === "number" && Number.isFinite(budget_usd) && budget_usd >= 0))
    return fail("BLOCKED", `Invalid budget ${JSON.stringify(budget_usd)}: failing closed.`, { offer });
  if (offer.price_usd > budget_usd)
    return fail("REJECTED", `Offer "${offer_id}" is $${offer.price_usd}, over the $${budget_usd} budget.`, { offer });
  return { ok: true, decision: "VERIFIED", seller_id, key_id: payload.key_id, offer, dataset, dataset_sha256: hash, issued_at: payload.issued_at };
}

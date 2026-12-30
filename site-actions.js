// ProofPay site actions (Stage 2): real Ed25519 signed offers.
// Signed data is fetched by code, never via the model. Actions accept only
// IDs; price/hash/verdict facts come from verify.mjs re-checking the signed
// file against the pinned trusted-sellers.json. RELEASE is a demo trust
// decision, settlement NOT_IMPLEMENTED. Northwind has a configured remote
// origin (jsDelivr CDN, different origin from this site); contacting it
// requires explicit visitor consent first (see requestPeerConsent). The
// signed file is published at the pinned remote URL (verified 2026-12-30);
// if a remote fetch fails, the same-origin copy is used only with the
// failure surfaced — never silently claimed as cross-origin.
import { verifySignedOffer, canonical, sha256Hex } from "./verify.mjs";

const base = new URL("./", import.meta.url);
let trustedCache = null;
const signedCache = new Map();
const verified = new Map();
const released = new Map();
// The visitor's budget lives only in the page's #budget field (default 10).
// The model can never supply or raise it: budget_usd is not in any action
// schema, and guardArgs refuses it as an unexpected argument.
export function pageBudget() {
  const el = typeof document !== "undefined" ? document.querySelector("#budget") : null;
  const n = el ? Number(el.value) : NaN;
  return Number.isFinite(n) && n >= 0 ? n : 10;
}

async function loadJson(url) {
  if (url.protocol === "file:") { // Node tests
    const { readFile } = await import("node:fs/promises");
    return JSON.parse(await readFile(url, "utf8"));
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url.pathname}`);
  return res.json();
}
// --- Peer consent + guarded remote fetch (Phase 2) ---
// No external seller is contacted before consent. Consent is per seller_id
// per page session and is granted only by the visitor clicking the consent
// card in index.html (or a test calling grantPeerConsent explicitly).
const peerConsent = new Set();
export function grantPeerConsent(sellerId) { peerConsent.add(sellerId); }
export function hasPeerConsent(sellerId) { return peerConsent.has(sellerId); }
export function peerConsentInfo(seller) {
  if (!seller?.remote_base_url) return null;
  return { seller_id: seller.seller_id, origin: new URL(seller.remote_base_url).origin,
    url: seller.remote_base_url + "offers.signed.json",
    note: "Only the signed offers file is fetched. No API key, private context, or visitor data is sent." };
}
const MAX_SIGNED_BYTES = 256 * 1024;
export async function fetchRemoteSigned(url, { fetchImpl = fetch, timeoutMs = 8000 } = {}) {
  const u = new URL(url);
  if (u.protocol !== "https:" && u.hostname !== "127.0.0.1" && u.hostname !== "localhost")
    throw new Error(`Refusing non-HTTPS seller URL: ${u.origin}`);
  if (u.username || u.password) throw new Error("Refusing seller URL with credentials.");
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  let res;
  try {
    res = await fetchImpl(u, { signal: ctrl.signal, redirect: "follow", credentials: "omit",
      headers: { accept: "application/json" } });
  } finally { clearTimeout(timer); }
  if (res.url && new URL(res.url).origin !== u.origin)
    throw new Error(`Seller fetch redirected to a different origin: ${new URL(res.url).origin}`);
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching signed offers from ${u.origin}`);
  const ct = res.headers?.get?.("content-type") || "";
  if (ct && !/json/i.test(ct)) throw new Error(`Unexpected content-type from seller: ${ct}`);
  const text = await res.text();
  if (new TextEncoder().encode(text).length > MAX_SIGNED_BYTES)
    throw new Error("Signed offers file exceeds the 256 KB limit.");
  return JSON.parse(text); // data only; seller JavaScript is never imported or executed
}
async function loadTrusted() {
  if (!trustedCache) trustedCache = await loadJson(new URL("trusted-sellers.json", base));
  return trustedCache;
}
export async function loadSigned(sellerId, { fetchImpl } = {}) {
  if (!signedCache.has(sellerId)) {
    const trusted = await loadTrusted();
    const seller = trusted.find(s => s.seller_id === sellerId);
    if (!seller) return null;
    if (seller.remote_base_url) {
      if (!hasPeerConsent(sellerId)) {
        const e = new Error(`Consent required before contacting external seller ${sellerId} at ${new URL(seller.remote_base_url).origin}.`);
        e.code = "CONSENT_REQUIRED"; e.consent = peerConsentInfo(seller); throw e;
      }
      try {
        signedCache.set(sellerId, await fetchRemoteSigned(seller.remote_base_url + "offers.signed.json", { fetchImpl }));
      } catch (err) {
        // Production remote file not published yet: fall back to the
        // same-origin copy ONLY with the failure surfaced, never silently.
        if (!seller.base_url) throw err;
        const local = await loadJson(new URL(seller.base_url + "offers.signed.json", base));
        local.__remote_error = String(err.message || err);
        signedCache.set(sellerId, local);
      }
    } else {
      signedCache.set(sellerId, await loadJson(new URL(seller.base_url + "offers.signed.json", base)));
    }
  }
  return signedCache.get(sellerId);
}
export function clearSignedCache() { signedCache.clear(); }
export async function listSellers() {
  const trusted = await loadTrusted();
  return { ok: true, sellers: trusted.map(s => ({ seller_id: s.seller_id, key_id: s.key_id,
    note: s.seller_id === "northwind-seller" ? "Demo seller, same team, not third-party adoption." : "Demo seller on this site." })) };
}
export async function fetchOffers(sellerId) {
  let signed;
  try { signed = await loadSigned(sellerId); }
  catch (e) {
    if (e.code === "CONSENT_REQUIRED") return { ok: false, decision: "BLOCKED", consent_required: true, consent: e.consent, reason: e.message };
    throw e;
  }
  if (!signed) return { ok: false, decision: "BLOCKED", reason: `Unknown seller "${sellerId}".` };
  return { ok: true, seller_id: sellerId, key_id: signed.payload.key_id, issued_at: signed.payload.issued_at,
    dataset_sha256: signed.payload.dataset_sha256, offers: signed.payload.offers,
    ...(signed.__remote_error ? { remote_error: signed.__remote_error, source: "same-origin fallback (remote fetch failed)" } : {}) };
}
async function resolveSeller(sellerId, offerId) {
  if (sellerId) return sellerId;
  for (const s of await loadTrusted()) {
    if (s.remote_base_url && !hasPeerConsent(s.seller_id)) continue; // never contact peer pre-consent
    const signed = await loadSigned(s.seller_id);
    if (signed?.payload.offers.some(o => o.id === offerId)) return s.seller_id;
  }
  return null;
}
export async function verifyOffer(sellerId, offerId, budgetUsd = 10, signedOverride = null) {
  sellerId = signedOverride ? sellerId : await resolveSeller(sellerId, offerId);
  if (!sellerId) return { ok: false, decision: "BLOCKED", reason: `Unknown offer_id "${offerId}".` };
  let signed = signedOverride;
  if (!signed) { try { signed = await loadSigned(sellerId); }
    catch (e) { if (e.code === "CONSENT_REQUIRED")
      return { ok: false, decision: "BLOCKED", consent_required: true, consent: e.consent, reason: e.message }; throw e; } }
  if (!signed) return { ok: false, decision: "BLOCKED", reason: `Unknown seller "${sellerId}".` };
  const result = await verifySignedOffer(signed, await loadTrusted(), { seller_id: sellerId, offer_id: offerId, budget_usd: budgetUsd });
  if (result.ok && !signedOverride) verified.set(sellerId + "\u0000" + offerId, result);
  return result;
}
export async function releaseOffer(sellerId, offerId, budgetUsd = 10) {
  sellerId = await resolveSeller(sellerId, offerId);
  if (!sellerId) return { ok: false, decision: "BLOCKED", reason: `Unknown offer_id "${offerId}".` };
  // Idempotency is isolated per (seller_id, offer_id): different sellers may
  // reuse the same offer_id and must never receive each other's receipt.
  const idemKey = sellerId + "\u0000" + offerId;
  if (released.has(idemKey)) return { ok: true, decision: "RELEASED", duplicate: true, receipt: released.get(idemKey) };
  const v = await verifyOffer(sellerId, offerId, budgetUsd); // always re-verify from signed data
  if (!v.ok) return { ok: false, decision: v.decision, reason: v.reason };
  const receiptCore = { decision: "RELEASED", seller_id: sellerId, offer_id: offerId, price_usd: v.offer.price_usd,
    currency: v.offer.currency, key_id: v.key_id, dataset_sha256: v.dataset_sha256, settlement: "NOT_IMPLEMENTED" };
  const receipt = { ...receiptCore, receipt_sha256: await sha256Hex(canonical(receiptCore)) };
  released.set(idemKey, receipt);
  return { ok: true, decision: "RELEASED", receipt };
}
export function getReleaseDetails(offerId, sellerId) {
  const budget = "$" + pageBudget().toFixed(2) + " USD";
  const find = (map) => sellerId ? map.get(sellerId + "\u0000" + offerId)
    : [...map.entries()].find(([k]) => k.endsWith("\u0000" + offerId))?.[1];
  const done = find(released);
  if (done) return { refusal: `Offer "${offerId}" was already released for ${done.seller_id}; releasing again would do nothing.`,
    Price: "$" + done.price_usd + " " + done.currency, Budget: budget };
  const v = find(verified);
  if (!v) return { refusal: `Offer "${offerId}" has not passed verification in this page yet. Run verify_delivery first; unverified, expired or tampered offers cannot be released.`,
    Budget: budget };
  return { Seller: v.seller_id, Offer: offerId, Price: "$" + v.offer.price_usd + " " + v.offer.currency,
    Budget: budget, Key: v.key_id, "Dataset sha256": v.dataset_sha256.slice(0, 16) + "…",
    Note: "Demo trust decision, not a payment settlement." };
}
// Guided-demo helper: verify a possibly-edited copy. A tampered copy can
// never be released because releaseOffer always re-reads the signed file.
export async function verifyCopy(sellerId, offerId, budgetUsd, signedCopy) {
  return verifyOffer(sellerId, offerId, budgetUsd, signedCopy);
}

const sellerArg = { type: "string", enum: ["proofpay-seller", "northwind-seller"] };
// Model-supplied facts are refused, not ignored: any argument outside the
// declared schema (price, hash, verdict, api_key, ...) blocks the action.
function guardArgs(args, allowed) {
  const extra = Object.keys(args || {}).filter(k => !allowed.includes(k));
  return extra.length ? { ok: false, decision: "BLOCKED",
    reason: `Refusing unexpected argument(s) ${extra.join(", ")}: facts come from the signed file, never from the model.` } : null;
}
export function redactSecrets(value) {
  if (typeof value === "string") return value.replace(/(sk-[A-Za-z0-9_-]{8,}|Bearer\s+\S+)/g, "[redacted]");
  if (Array.isArray(value)) return value.map(redactSecrets);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) =>
    [/key|secret|token|password/i.test(k) && k !== "key_id" ? k : k, /api_?key|secret|token|password/i.test(k) ? "[redacted]" : redactSecrets(v)]));
  return value;
}
export const registerActions = (actions) => {
  actions.register({ name: "list_sellers", effect: "read",
    description: "List trusted sellers with pinned Ed25519 keys. Call before fetching offers.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    execute: async (args = {}) => guardArgs(args, []) || listSellers() });
  actions.register({ name: "fetch_offers", effect: "read",
    description: "Fetch the signed offers for a seller_id: price, currency, valid_until, dataset hash. Explain expired or over-budget rejections from these facts.",
    inputSchema: { type: "object", additionalProperties: false, required: ["seller_id"], properties: { seller_id: sellerArg } },
    execute: async (args = {}) => guardArgs(args, ["seller_id"]) || fetchOffers(args.seller_id) });
  actions.register({ name: "verify_delivery", effect: "read",
    description: "Verify one signed offer: pinned key, Ed25519 signature, dataset hash, expiry, budget. Must succeed before release_trust.",
    inputSchema: { type: "object", additionalProperties: false, required: ["offer_id"],
      properties: { seller_id: sellerArg, offer_id: { type: "string" } } },
    execute: async (args = {}) => guardArgs(args, ["seller_id","offer_id"]) || verifyOffer(args.seller_id, args.offer_id, pageBudget()) });
  actions.register({ name: "release_trust", effect: "irreversible",
    description: "Release demo trust for a verified signed offer only. The site re-verifies from the signed file; unverified offers are refused. Not a payment settlement.",
    inputSchema: { type: "object", additionalProperties: false, required: ["offer_id"],
      properties: { seller_id: sellerArg, offer_id: { type: "string" } } },
    execute: async (args = {}) => guardArgs(args, ["seller_id","offer_id"]) || releaseOffer(args.seller_id, args.offer_id, pageBudget()) });
};

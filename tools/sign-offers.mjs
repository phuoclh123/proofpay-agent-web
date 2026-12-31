// Sign seller offers with Ed25519. Private keys live OUTSIDE the repo
// (~/.proofpay-keys/, mode 600) and are never committed.
// Usage: node tools/sign-offers.mjs   (regenerates signed files + trust list)
import { mkdir, readFile, writeFile, chmod } from "node:fs/promises";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { canonical, sha256Hex } from "../verify.mjs";
import { mergeTrustedEntries } from "../seller.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const keyDir = join(homedir(), ".proofpay-keys");
const b64url = buf => Buffer.from(buf).toString("base64url");

const SELLERS = [
  { seller_id: "proofpay-seller", key_id: "proofpay-2027-01", dir: "sellers/proofpay-seller",
    dataset: { schema: "dataset-v1", rows: [
      { symbol: "BTC", price_usd: 97412.5 }, { symbol: "ETH", price_usd: 3412.8 },
      { symbol: "SOL", price_usd: 214.6 }, { symbol: "SUI", price_usd: 4.62 } ] },
    offers: [
      { id: "proofpay-stale-3", price_usd: 3, currency: "USD", valid_until: "2026-12-01T00:00:00Z" },
      { id: "proofpay-premium-15", price_usd: 15, currency: "USD", valid_until: "2027-03-31T00:00:00Z" },
      { id: "proofpay-fresh-9", price_usd: 9, currency: "USD", valid_until: "2027-03-31T00:00:00Z" } ] },
  { seller_id: "northwind-seller", key_id: "northwind-2027-01", dir: "sellers/northwind-seller",
    dataset: { schema: "dataset-v1", rows: [
      { symbol: "SOL", price_usd: 214.6 }, { symbol: "LINK", price_usd: 22.4 },
      { symbol: "AVAX", price_usd: 38.9 }, { symbol: "NEAR", price_usd: 5.1 } ] },
    offers: [
      { id: "northwind-stale-3", price_usd: 3, currency: "USD", valid_until: "2026-12-01T00:00:00Z" },
      { id: "northwind-premium-12", price_usd: 12, currency: "USD", valid_until: "2027-03-31T00:00:00Z" },
      { id: "northwind-fresh-7", price_usd: 7, currency: "USD", valid_until: "2027-03-31T00:00:00Z" } ] },
];

await mkdir(keyDir, { recursive: true, mode: 0o700 });
const trusted = [];
for (const s of SELLERS) {
  const keyPath = join(keyDir, s.key_id + ".jwk.json");
  let privateJwk, publicJwk;
  if (existsSync(keyPath)) {
    ({ privateJwk, publicJwk } = JSON.parse(await readFile(keyPath, "utf8")));
  } else {
    const pair = await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"]);
    privateJwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
    publicJwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
    await writeFile(keyPath, JSON.stringify({ privateJwk, publicJwk }, null, 2), { mode: 0o600 });
    await chmod(keyPath, 0o600);
    console.log("generated key", s.key_id, "->", keyPath);
  }
  const payload = {
    type: "proofpay-signed-offers/v1", seller_id: s.seller_id, key_id: s.key_id,
    issued_at: "2026-12-30T00:00:00Z", dataset: s.dataset,
    dataset_sha256: await sha256Hex(canonical(s.dataset)), offers: s.offers,
  };
  const privateKey = await crypto.subtle.importKey("jwk", privateJwk, { name: "Ed25519" }, false, ["sign"]);
  const signature = b64url(await crypto.subtle.sign({ name: "Ed25519" }, privateKey, new TextEncoder().encode(canonical(payload))));
  await mkdir(join(root, s.dir), { recursive: true });
  await writeFile(join(root, s.dir, "offers.signed.json"), JSON.stringify({ payload, signature }, null, 2) + "\n");
  trusted.push({ seller_id: s.seller_id, base_url: "./" + s.dir + "/", key_id: s.key_id, public_key_jwk: publicJwk });
  console.log("signed", s.seller_id, s.offers.length, "offers");
}
// Preserve maintainer-pinned remote origins (Northwind jsDelivr) and any
// seller this tool does not generate: regenerating must never silently
// unpin a remote seller. See seller.mjs mergeTrustedEntries.
let existing = [];
try { existing = JSON.parse(await readFile(join(root, "trusted-sellers.json"), "utf8")); } catch {}
const merged = mergeTrustedEntries(existing, trusted);
await writeFile(join(root, "trusted-sellers.json"), JSON.stringify(merged, null, 2) + "\n");
console.log("wrote trusted-sellers.json with", merged.length, "pinned sellers");

#!/usr/bin/env node
// Maintainer tool: pin a new seller in trusted-sellers.json, but only
// after its signed file verifies against the candidate public key.
//
//   node tools/add-seller.mjs --entry entry.json --signed offers.signed.json
//   node tools/add-seller.mjs --entry entry.json --signed offers.signed.json --write
//
// entry.json is the candidate pinned entry:
//   { "seller_id": "...", "key_id": "...",
//     "remote_base_url": "https://seller.example/",
//     "public_key_jwk": { "kty": "OKP", "crv": "Ed25519", "x": "..." } }
//
// Default is a dry run: nothing is written. --write appends the entry to
// trusted-sellers.json (or --trusted <path>). Duplicates, private keys,
// non-HTTPS endpoints and unverified signed files are refused. Pinning
// here still does not make the agent use the seller: a maintainer must
// also review the origin into agent-manifest.json allowed_peers and the
// site-actions seller enum. See docs/SELLER_GUIDE.md.
import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { addSeller, keyFingerprint, verifySellerCandidate } from "../seller.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opt = name => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const entryPath = opt("--entry"), signedPath = opt("--signed");
const trustedPath = opt("--trusted") || join(root, "trusted-sellers.json");
const budget = Number(opt("--budget") ?? 10);
const write = args.includes("--write");

if (!entryPath || !signedPath || !Number.isFinite(budget) || budget < 0) {
  console.error("Usage: node tools/add-seller.mjs --entry entry.json --signed offers.signed.json [--budget 10] [--trusted trusted-sellers.json] [--write]");
  process.exit(2);
}

const entry = JSON.parse(await readFile(entryPath, "utf8"));
const signed = JSON.parse(await readFile(signedPath, "utf8"));
const trusted = JSON.parse(await readFile(trustedPath, "utf8"));

const check = await verifySellerCandidate(entry, signed, { budget_usd: budget });
for (const r of check.results || [])
  console.log(`${r.decision.padEnd(8)} ${r.offer_id} $${r.price_usd} valid_until=${r.valid_until}${r.reason ? " — " + r.reason : ""}`);
if (!check.ok) {
  console.error("REFUSED:", check.reason || "candidate did not verify.");
  process.exit(1);
}
const added = addSeller(trusted, entry);
if (!added.ok) {
  console.error("REFUSED:", added.reason);
  process.exit(1);
}
console.log("Candidate verified. Pinned entry would be:");
console.log(JSON.stringify(added.entry, null, 2));
console.log("Key fingerprint (compare out of band before pinning):", await keyFingerprint(added.entry));
if (!write) {
  console.log(`Dry run: ${trustedPath} unchanged. Re-run with --write to pin.`);
} else {
  await writeFile(trustedPath, JSON.stringify(added.trusted, null, 2) + "\n");
  console.log(`Pinned ${added.entry.seller_id} in ${trustedPath}.`);
  console.log("Next, by maintainer review only: add the origin to agent-manifest.json allowed_peers and the seller to the site-actions enum, then re-run tests + checker.");
}

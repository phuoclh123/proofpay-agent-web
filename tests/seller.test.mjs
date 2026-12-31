import { test } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import {
  addSeller, keyFingerprint, mergeTrustedEntries,
  normaliseBaseUrl, validateSellerEntry, verifySellerCandidate,
} from "../seller.mjs";

const run = promisify(execFile);
const trusted = JSON.parse(await readFile(new URL("../trusted-sellers.json", import.meta.url), "utf8"));
const northwindSigned = JSON.parse(await readFile(new URL("../sellers/northwind-seller/offers.signed.json", import.meta.url), "utf8"));
const northwind = trusted.find(s => s.seller_id === "northwind-seller");
const candidate = () => structuredClone(northwind);

test("valid candidate entry normalises to the pinned shape", () => {
  const v = validateSellerEntry({ ...candidate(),
    remote_base_url: "https://cdn.jsdelivr.net/gh/phuoclh123/proofpay-independent-seller@33db23a/offers.signed.json" });
  assert.equal(v.ok, true);
  assert.equal(v.entry.remote_base_url,
    "https://cdn.jsdelivr.net/gh/phuoclh123/proofpay-independent-seller@33db23a/");
  assert.equal(v.origin, "https://cdn.jsdelivr.net");
  assert.deepEqual(Object.keys(v.entry.public_key_jwk).sort(),
    ["alg", "crv", "ext", "key_ops", "kty", "x"]);
});

test("private key material is refused", () => {
  const c = candidate();
  c.public_key_jwk = { ...c.public_key_jwk, d: "secret" };
  const v = validateSellerEntry(c);
  assert.equal(v.ok, false); assert.match(v.reason, /private key material/);
});

test("non-HTTPS, credentialed and query URLs are refused", () => {
  for (const url of ["http://seller.example/", "https://user:pass@seller.example/",
                     "https://seller.example/?token=1", "not a url"]) {
    const v = normaliseBaseUrl(url, "your-seller");
    assert.equal(v.ok, false, url);
  }
  assert.equal(normaliseBaseUrl("./sellers/your-seller/", "your-seller").ok, true);
  assert.equal(normaliseBaseUrl("./elsewhere/", "your-seller").ok, false);
});

test("bad seller_id, key_id, key type and extra fields are refused", () => {
  assert.equal(validateSellerEntry({ ...candidate(), seller_id: "North Wind!" }).ok, false);
  assert.equal(validateSellerEntry({ ...candidate(), key_id: "x" }).ok, false);
  const rsa = candidate(); rsa.public_key_jwk = { kty: "RSA", crv: "Ed25519", x: rsa.public_key_jwk.x };
  assert.equal(validateSellerEntry(rsa).ok, false);
  assert.equal(validateSellerEntry({ ...candidate(), verdict: "VERIFIED" }).ok, false);
  const sign = candidate(); sign.public_key_jwk = { ...sign.public_key_jwk, key_ops: ["sign"] };
  assert.equal(validateSellerEntry(sign).ok, false);
});

test("addSeller refuses duplicates and key reuse, never mutates input", () => {
  assert.match(addSeller(trusted, candidate()).reason, /already pinned/);
  const other = { ...candidate(), seller_id: "other-seller" };
  assert.match(addSeller(trusted, other).reason, /already pinned for seller/);
  const fresh = { seller_id: "fresh-seller", key_id: "fresh-2027-01",
    remote_base_url: "https://seller.example/",
    public_key_jwk: { kty: "OKP", crv: "Ed25519",
      x: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA" } };
  const before = structuredClone(trusted);
  const added = addSeller(trusted, fresh);
  assert.equal(added.ok, true);
  assert.equal(added.trusted.length, trusted.length + 1);
  assert.deepEqual(trusted, before);
});

test("candidate verification: Northwind verifies, wrong key blocks all", async () => {
  const ok = await verifySellerCandidate(candidate(), northwindSigned, { budget_usd: 10 });
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.results.map(r => r.decision), ["REJECTED", "REJECTED", "VERIFIED"]);
  const wrong = candidate();
  wrong.public_key_jwk = trusted.find(s => s.seller_id === "proofpay-seller").public_key_jwk;
  const blocked = await verifySellerCandidate(wrong, northwindSigned, { budget_usd: 10 });
  assert.equal(blocked.ok, false);
  assert.ok(blocked.results.every(r => r.decision === "BLOCKED"));
  assert.match(await keyFingerprint(northwind), /^([0-9a-f]{4} ){7}[0-9a-f]{4}$/);
});

test("mergeTrustedEntries preserves Northwind remote origin and added sellers", () => {
  const generated = trusted.map(({ remote_base_url, ...rest }) => rest);
  const extra = { seller_id: "extra-seller", base_url: "./sellers/extra-seller/",
    key_id: "extra-2027-01", public_key_jwk: northwind.public_key_jwk,
    remote_base_url: "https://seller.example/" };
  const merged = mergeTrustedEntries([...trusted, extra], generated);
  assert.equal(merged.find(s => s.seller_id === "northwind-seller").remote_base_url,
    northwind.remote_base_url);
  assert.ok(merged.some(s => s.seller_id === "extra-seller"));
});

test("add-seller CLI: dry run writes nothing, --write pins, duplicate refused", async () => {
  const dir = await mkdtemp(join(tmpdir(), "proofpay-add-seller-"));
  const entry = { seller_id: "cli-seller", key_id: northwind.key_id,
    remote_base_url: northwind.remote_base_url, public_key_jwk: northwind.public_key_jwk };
  // Reuse Northwind's signed file under its own seller_id for the happy
  // path: the CLI must verify before it pins anything.
  const happy = { ...entry, seller_id: "northwind-seller" };
  await writeFile(join(dir, "entry.json"), JSON.stringify(happy));
  await writeFile(join(dir, "signed.json"), JSON.stringify(northwindSigned));
  await writeFile(join(dir, "trusted.json"), JSON.stringify([trusted[0]], null, 2));
  const cli = new URL("../tools/add-seller.mjs", import.meta.url).pathname;
  const argv = ["--entry", join(dir, "entry.json"), "--signed", join(dir, "signed.json"),
    "--trusted", join(dir, "trusted.json")];
  const dry = await run("node", [cli, ...argv]);
  assert.match(dry.stdout, /Dry run/);
  assert.equal(JSON.parse(await readFile(join(dir, "trusted.json"), "utf8")).length, 1);
  const written = await run("node", [cli, ...argv, "--write"]);
  assert.match(written.stdout, /Pinned northwind-seller/);
  assert.equal(JSON.parse(await readFile(join(dir, "trusted.json"), "utf8")).length, 2);
  await assert.rejects(run("node", [cli, ...argv, "--write"]), /already pinned/);
});

test("honest Northwind presentation: same team, jsDelivr, no independence claim", async () => {
  const files = ["index.html", "seller.html", "README.md",
    "docs/ATTACKS.md", "docs/SELLER_GUIDE.md", "docs/NORTHWIND_EVIDENCE.md"];
  for (const f of files) {
    const text = await readFile(new URL("../" + f, import.meta.url), "utf8");
    assert.match(text, /same team/i, f);
    assert.match(text, /jsDelivr/, f);
    // "independent" may appear only as the repo name or negated.
    for (const line of text.replace(/\s+/g, " ").split(/(?<=[.!]) /).filter(l => /independent/i.test(l)))
      assert.match(line, /proofpay-independent-seller|not an independent|not independent|never|no independent/i,
        `${f}: ${line.trim()}`);
    assert.doesNotMatch(text, /third-party (seller|adoption) (is|are) (live|active)/i, f);
  }
  const index = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.match(index, /href="seller\.html"/);
  assert.doesNotMatch(index, /External seller: Northwind/);
});

// v7 seller QA (Stage 2+3+5): serve locally, drive headless Chrome over
// CDP at 1366x850 and 390x844 through seller.html: load the Northwind
// example (same team), verify against a loopback copy of the signed file
// (no external network in QA), pin locally, export, reload persistence,
// private-key refusal. Asserts no console errors / horizontal overflow.
// Usage: CHROME_BIN=/path/to/chrome node scripts/qa_seller.mjs
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const outDir = join(root, "qa", "v7-seller");
const MIME = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript",
  ".json": "application/json", ".css": "text/css", ".svg": "image/svg+xml",
  ".png": "image/png", ".ico": "image/x-icon", ".md": "text/markdown", ".txt": "text/plain" };

const server = createServer(async (req, res) => {
  try {
    let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (p.endsWith("/")) p += "index.html";
    const file = normalize(join(root, p));
    if (!file.startsWith(root)) throw new Error("outside root");
    const body = await readFile(file);
    res.writeHead(200, { "content-type": MIME[extname(file)] || "application/octet-stream",
      "access-control-allow-origin": "*" });
    res.end(body);
  } catch { res.writeHead(404, { "access-control-allow-origin": "*" }); res.end("not found"); }
});
await new Promise(r => server.listen(0, "127.0.0.1", r));
const port = server.address().port;
const base = `http://127.0.0.1:${port}/`;

const chromeBin = process.env.CHROME_BIN || "chromium";
const chrome = spawn(chromeBin, ["--headless", "--disable-gpu", "--no-sandbox",
  "--remote-debugging-port=0", "--remote-debugging-address=127.0.0.1",
  "--user-data-dir=/tmp/proofpay-v7-seller-profile", "about:blank"],
  { stdio: ["ignore", "pipe", "pipe"] });
const wsUrl = await new Promise((resolve, reject) => {
  let buf = "";
  chrome.stderr.on("data", d => {
    buf += d;
    const m = buf.match(/DevTools listening on (ws:\/\/\S+)/);
    if (m) resolve(m[1]);
  });
  chrome.on("exit", c => reject(new Error("chrome exited " + c + " " + buf.slice(-400))));
  setTimeout(() => reject(new Error("chrome start timeout " + buf.slice(-400))), 20000);
});
// Browser-level WS: create a target, then talk to its session.
const browser = new WebSocket(wsUrl);
await new Promise(r => browser.addEventListener("open", r, { once: true }));
let seq = 0; const pending = new Map(); const listeners = [];
browser.addEventListener("message", e => {
  const msg = JSON.parse(e.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  else listeners.forEach(fn => fn(msg));
});
const send = (method, params = {}, sessionId) => new Promise(resolve => {
  const id = ++seq; pending.set(id, resolve);
  browser.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
});
const { result: { targetId } } = await send("Target.createTarget", { url: "about:blank" });
const { result: { sessionId } } = await send("Target.attachToTarget", { targetId, flatten: true });
const page = (method, params) => send(method, params, sessionId);
const consoleErrors = [];
listeners.push(msg => {
  if (msg.sessionId !== sessionId) return;
  if (msg.method === "Runtime.consoleAPICalled" && msg.params.type === "error")
    consoleErrors.push(msg.params.args.map(a => a.value ?? a.description ?? "").join(" "));
  if (msg.method === "Runtime.exceptionThrown")
    consoleErrors.push("exception: " + (msg.params.exceptionDetails?.text || ""));
  if (msg.method === "Log.entryAdded" && msg.params.entry.level === "error")
    consoleErrors.push("log: " + msg.params.entry.text);
});
await page("Page.enable"); await page("Runtime.enable"); await page("Log.enable");
const evaluate = async expression => {
  const { result } = await page("Runtime.evaluate",
    { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
  return result.result.value;
};
const waitFor = async (expr, label, timeout = 15000) => {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    try { if (await evaluate(`Boolean(${expr})`)) return; } catch { /* page still loading */ }
    await new Promise(r => setTimeout(r, 200));
  }
  throw new Error("timeout waiting: " + label);
};
await mkdir(outDir, { recursive: true });

const report = { base, generated_at: new Date().toISOString(), states: [] };
async function shot(name) {
  const { result } = await page("Page.captureScreenshot", { format: "png" });
  await writeFile(join(outDir, name + ".png"), Buffer.from(result.data, "base64"));
  const info = await evaluate(`({ result: document.getElementById('result').textContent.slice(0, 120),
    overflow: document.documentElement.scrollWidth - innerWidth,
    addEnabled: !document.getElementById('addBtn').disabled })`);
  report.states.push({ name, ...info });
  console.log(name, JSON.stringify(info));
  if (info.overflow > 0) throw new Error(name + " horizontal overflow " + info.overflow);
}
for (const [label, width, height] of [["desktop-1366", 1366, 850], ["mobile-390", 390, 844]]) {
  await page("Emulation.setDeviceMetricsOverride",
    { width, height, deviceScaleFactor: 1, mobile: width < 500 });
  await page("Page.navigate", { url: base + "seller.html" });
  await waitFor(`document.getElementById('result')`, "seller page load");
  await evaluate(`localStorage.removeItem('proofpay.localSellers.v1'); location.reload()`);
  await waitFor(`document.getElementById('localList').textContent.includes('None yet')`, "local list empty");
  const honest = await evaluate(`document.body.textContent.includes('same team')
    && document.body.textContent.includes('jsDelivr')
    && document.body.textContent.includes('not an independent third party')`);
  if (!honest) throw new Error(label + " honest Northwind text missing");
  await shot(`${label}-1-seller-initial`);
  await evaluate(`document.getElementById('loadExample').click()`);
  await waitFor(`document.getElementById('sellerId').value === 'northwind-seller'`, "example loaded");
  const url = await evaluate(`document.getElementById('offersUrl').value`);
  if (!url.includes("cdn.jsdelivr.net") || !url.includes("@33db23a/"))
    throw new Error(label + " example URL not pinned jsDelivr: " + url);
  // QA must not depend on the external CDN: point the same signed file at
  // the loopback server (guarded fetch allows loopback for tests).
  await evaluate(`document.getElementById('offersUrl').value = ${JSON.stringify(base)} + 'sellers/northwind-seller/offers.signed.json';
    document.getElementById('verifyBtn').click()`);
  await waitFor(`document.getElementById('result').textContent.startsWith('VERIFIED')`, "candidate verified");
  const rows = await evaluate(`[...document.querySelectorAll('#offerTable tbody tr')].map(tr => tr.textContent)`);
  console.log(label, "offer rows", JSON.stringify(rows));
  if (rows.length !== 3 || !rows.some(r => r.includes("VERIFIED")))
    throw new Error(label + " offer table wrong");
  await evaluate(`document.getElementById('offerTable').scrollIntoView({behavior:'instant'})`);
  await new Promise(r => setTimeout(r, 300));
  await shot(`${label}-2-verified`);
  await evaluate(`document.getElementById('addBtn').click(); document.getElementById('exportBtn').click()`);
  await waitFor(`document.getElementById('localList').textContent.includes('northwind-seller')`, "pinned locally");
  const exported = await evaluate(`document.getElementById('exportOut').textContent`);
  if (!exported.includes('"seller_id": "northwind-seller"') || exported.includes('"d"'))
    throw new Error(label + " export wrong");
  await evaluate(`document.getElementById('local-title').scrollIntoView({behavior:'instant'})`);
  await new Promise(r => setTimeout(r, 300));
  await shot(`${label}-3-pinned-locally`);
  // Persistence across reload, then private-key refusal.
  await page("Page.navigate", { url: base + "seller.html" });
  await waitFor(`document.getElementById('localList').textContent.includes('northwind-seller')`, "pin persists");
  await evaluate(`(() => {
    document.getElementById('sellerId').value = 'evil-seller';
    document.getElementById('keyId').value = 'evil-2027-01';
    document.getElementById('offersUrl').value = 'https://seller.example/offers.signed.json';
    document.getElementById('publicKey').value = JSON.stringify({kty:'OKP',crv:'Ed25519',x:'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',d:'secret'});
    document.getElementById('verifyBtn').click();
  })()`);
  await waitFor(`document.getElementById('result').textContent.includes('private key material')`, "private key refused");
  await evaluate(`document.getElementById('clearBtn').click()`);
  await waitFor(`document.getElementById('localList').textContent.includes('None yet')`, "pins cleared");
  console.log(label, "private-key refusal + clear OK");
}
report.console_errors = consoleErrors;
await writeFile(join(outDir, "qa.json"), JSON.stringify(report, null, 2) + "\n");
console.log("console_errors:", JSON.stringify(consoleErrors));
chrome.kill(); server.close();
if (consoleErrors.length) { console.error("QA FAIL"); process.exit(1); }
console.log("QA PASS: seller.html example, verify, local pin, export, persistence, private-key refusal, no console errors, no overflow");

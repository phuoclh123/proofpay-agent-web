import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
import {spawn} from 'node:child_process';
const root=process.env.HOME+'/workspace/cognizant-bittensor/proofpay-agent-web';
const sellerRoot=process.env.HOME+'/workspace/cognizant-bittensor/independent-seller-site';
const outDir=root+'/qa/devpost-2026-12-23'; fs.mkdirSync(outDir,{recursive:true});
const MIME={'.html':'text/html','.js':'text/javascript','.json':'application/json','.md':'text/plain','.png':'image/png','.svg':'image/svg+xml','.ico':'image/x-icon','.css':'text/css'};
function serve(dir,port){return new Promise(res=>{const s=http.createServer((req,r)=>{let p=decodeURIComponent(new URL(req.url,'http://x').pathname); if(p.endsWith('/'))p+='index.html'; const f=path.join(dir,p); fs.readFile(f,(e,d)=>{r.writeHead(e?404:200,{'Access-Control-Allow-Origin':'*','Content-Type':MIME[path.extname(f)]||'application/octet-stream'});r.end(e?'not found':d);});});s.listen(port,'127.0.0.1',()=>res(s));});}
const s1=await serve(root,18091), s2=await serve(sellerRoot,18092);
const chromePath=process.env.HOME+'/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const chrome=spawn(chromePath,['--headless','--disable-gpu','--no-sandbox','--disable-dev-shm-usage','--remote-debugging-port=19223','--remote-debugging-address=127.0.0.1','about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let wsUrl;
for(let i=0;i<50;i++){try{const j=await (await fetch('http://127.0.0.1:19223/json/list')).json(); wsUrl=j[0].webSocketDebuggerUrl; break;}catch{await sleep(200);}}
if(!wsUrl) throw new Error('no CDP');
const ws=new WebSocket(wsUrl); await new Promise(r=>ws.onopen=r);
let id=0; const pending=new Map(); const events=[];
ws.onmessage=e=>{const m=JSON.parse(e.data); if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);} else events.push(m);};
function send(method,params={}){return new Promise(res=>{const i=++id;pending.set(i,res);ws.send(JSON.stringify({id:i,method,params}));});}
async function evalJs(expr){const r=await send('Runtime.evaluate',{expression:expr,awaitPromise:true,returnByValue:true}); if(r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails)); return r.result?.result?.value;}
async function shot(name,full=false){const r=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:full}); const buf=Buffer.from(r.result.data,'base64'); fs.writeFileSync(path.join(outDir,name),buf); return {file:name,bytes:buf.length,sha256:crypto.createHash('sha256').update(buf).digest('hex')};}
async function viewport(w,h,mobile=false){await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile});}
async function nav(url){await send('Page.navigate',{url}); for(let i=0;i<40;i++){await sleep(500); try{if(await evalJs(`!!document.getElementById('consent')`))break;}catch{}} await sleep(800);}
await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable');
const results={generated_at:new Date().toISOString(),timezone:'Asia/Ho_Chi_Minh',source:'Local QA serve of exact repo files (live build p0p1-v2 verified separately via HTTP 200 + manifest byok.supported:false on 2026-12-23) + Northwind local cross-origin; parent device-browser should recapture Devpost set from live URL before submit if localhost origin in receipt JSON is a concern',screenshots:[],qa:{}};
const base='http://127.0.0.1:18091/'; await send('Emulation.setTimezoneOverride',{timezoneId:'Asia/Ho_Chi_Minh'});
await viewport(1440,1000); await nav(base);
results.qa.desktop_initial=await evalJs(`({title:document.title,consent:document.getElementById('consent').checked,overflowX:document.documentElement.scrollWidth>innerWidth,scrollWidth:document.documentElement.scrollWidth,innerWidth,build:document.body.innerText.includes('p0p1-v2'),byokDisabled:document.getElementById('byok').disabled})`);
results.screenshots.push(await shot('01-hero-desktop.png'));
// no-consent scenario must not auto-tick
await evalJs(`document.getElementById('scenario-success').click()`);
await sleep(800);
results.qa.no_consent=await evalJs(`({consent:document.getElementById('consent').checked,decision:document.getElementById('decision').textContent,steps:document.getElementById('steps').innerText})`);
await evalJs(`window.scrollTo(0,document.getElementById('demo').offsetTop-20)`); await sleep(400);
results.screenshots.push(await shot('02-consent-required-desktop.png'));
// success
await evalJs(`document.getElementById('consent').checked=true;document.getElementById('budget').value=10;document.getElementById('peerUrl').value='';document.getElementById('run').click()`);
await sleep(2000);
results.qa.success=await evalJs(`({decision:document.getElementById('decision').textContent,peer:document.getElementById('metricPeer').textContent,offer:document.getElementById('metricOffer').textContent,price:document.getElementById('metricPrice').textContent,overflowX:document.documentElement.scrollWidth>innerWidth})`);
await evalJs(`window.scrollTo(0,document.getElementById('demo').offsetTop-20)`); await sleep(400);
results.screenshots.push(await shot('03-success-release-desktop.png'));
// reject
await evalJs(`document.getElementById('scenario-reject').click()`); await sleep(2000);
results.qa.reject=await evalJs(`({decision:document.getElementById('decision').textContent,budget:document.getElementById('budget').value})`);
await evalJs(`window.scrollTo(0,document.getElementById('demo').offsetTop-20)`); await sleep(400);
results.screenshots.push(await shot('04-reject-no-offer-desktop.png'));
// tamper
await evalJs(`document.getElementById('scenario-tamper').click()`); await sleep(2000);
results.qa.tamper=await evalJs(`({decision:document.getElementById('decision').textContent,budget:document.getElementById('budget').value,receipt:document.getElementById('receipt').textContent.slice(0,300)})`);
await evalJs(`window.scrollTo(0,document.getElementById('demo').offsetTop-20)`); await sleep(400);
results.screenshots.push(await shot('05-tamper-blocked-desktop.png'));
// northwind cross-origin local
await evalJs(`document.querySelector('details').open=true;document.getElementById('peerUrl').value='http://127.0.0.1:18092/northwind-seller';document.getElementById('budget').value=10;document.getElementById('run').click()`);
await sleep(2500);
results.qa.northwind=await evalJs(`({decision:document.getElementById('decision').textContent,peer:document.getElementById('metricPeer').textContent,price:document.getElementById('metricPrice').textContent,steps:document.getElementById('steps').innerText.slice(0,600)})`);
await evalJs(`window.scrollTo(0,document.getElementById('demo').offsetTop-20)`); await sleep(400);
results.screenshots.push(await shot('06-northwind-cross-origin-desktop.png'));
// checker
await evalJs(`document.getElementById('check').click()`); await sleep(1500);
results.qa.checker=await evalJs(`({score:document.getElementById('scoreValue').textContent,text:document.getElementById('scoreText').textContent})`);
await evalJs(`document.getElementById('checker').scrollIntoView()`); await sleep(400);
results.screenshots.push(await shot('07-checker-desktop.png'));
// mobile
await viewport(390,844,true); await nav(base);
results.qa.mobile_initial=await evalJs(`({overflowX:document.documentElement.scrollWidth>innerWidth,scrollWidth:document.documentElement.scrollWidth,innerWidth,consent:document.getElementById('consent').checked})`);
results.screenshots.push(await shot('08-hero-mobile.png'));
await evalJs(`document.getElementById('consent').checked=true;document.getElementById('run').click()`); await sleep(2000);
results.qa.mobile_success=await evalJs(`({decision:document.getElementById('decision').textContent,overflowX:document.documentElement.scrollWidth>innerWidth,scrollWidth:document.documentElement.scrollWidth,innerWidth})`);
await evalJs(`window.scrollTo(0,document.getElementById('demo').offsetTop-10)`); await sleep(400);
results.screenshots.push(await shot('09-success-mobile.png'));
results.qa.console_errors=events.filter(e=>e.method==='Runtime.consoleAPICalled'&&e.params.type==='error').map(e=>JSON.stringify(e.params).slice(0,300));
results.qa.exceptions=events.filter(e=>e.method==='Runtime.exceptionThrown').map(e=>JSON.stringify(e.params).slice(0,300));
fs.writeFileSync(outDir+'/evidence.json',JSON.stringify(results,null,2));
console.log(JSON.stringify(results,null,2));
ws.close(); chrome.kill('SIGKILL'); s1.close(); s2.close();

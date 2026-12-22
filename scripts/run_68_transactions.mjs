import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url))+'/..';
const sellerRoot=path.resolve(root,'../independent-seller-site');
const MIME={'.html':'text/html','.js':'text/javascript','.json':'application/json','.md':'text/plain','.png':'image/png','.svg':'image/svg+xml','.ico':'image/x-icon'};
let resolveResult; const resultP=new Promise(r=>resolveResult=r);
function serve(dir,port,isBuyer){return new Promise(res=>{const s=http.createServer((req,r)=>{
  if(isBuyer&&req.url==='/__result'&&req.method==='POST'){let b='';req.on('data',c=>b+=c);req.on('end',()=>{r.writeHead(200,{'Access-Control-Allow-Origin':'*'});r.end('ok');resolveResult(JSON.parse(b));});return;}
  const p=path.join(dir,decodeURIComponent(new URL(req.url,'http://x').pathname));
  fs.readFile(p,(e,d)=>{r.writeHead(e?404:200,{'Access-Control-Allow-Origin':'*','Content-Type':MIME[path.extname(p)]||'application/octet-stream'});r.end(e?'not found':d);});
});s.listen(port,'127.0.0.1',()=>res(s));});}
const a=await serve(root,18081,true), b=await serve(sellerRoot,18082,false);
const chrome=process.env.HOME+'/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const child=spawn(chrome,['--headless','--disable-gpu','--no-sandbox','--disable-dev-shm-usage','http://127.0.0.1:18081/tests/tx-harness.html?northwind=http://127.0.0.1:18082'],{stdio:'ignore'});
const timeout=new Promise((_,rej)=>setTimeout(()=>rej(new Error('harness timeout 60s')),60000));
try{
  const data=await Promise.race([resultP,timeout]);
  const out={generated_at:new Date().toISOString(),kind:'automated-demo-transactions',
    disclaimer:'68 automated demo transactions executed by script in headless Chromium. NOT real users, NOT revenue, no real money moved. Sample data, deterministic policy agents.',
    buyer_origin:'http://127.0.0.1:18081',northwind_seller_origin:'http://127.0.0.1:18082 (cross-origin, CORS)',
    live_peer_url:'https://cdn.jsdelivr.net/gh/phuoclh123/proofpay-independent-seller@main/northwind-seller',
    stats:data.stats,transactions:data.results};
  fs.mkdirSync(root+'/data',{recursive:true});
  fs.writeFileSync(root+'/data/automated-transactions-68.json',JSON.stringify(out,null,2));
  console.log(JSON.stringify(data.stats,null,2));
}finally{child.kill('SIGKILL');a.close();b.close();}

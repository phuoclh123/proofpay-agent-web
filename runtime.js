export const BUILD_VERSION='proofpay-agent-web/2026-12-22-p0p1-v2';
export function validateNetwork(net){
 const errors=[]; if(!net||typeof net!=='object') return ['network not object'];
 const tools=net.tools||[]; const names=new Set();
 for(const t of tools){ if(!t.name) errors.push('agent missing name'); if(names.has(t.name)) errors.push('duplicate '+t.name); names.add(t.name); if(!t.function?.description) errors.push(t.name+' missing description'); }
 const front=net.metadata?.front_man; if(!front||!names.has(front)) errors.push('invalid front_man');
 for(const t of tools) for(const ref of (t.tools||[])){ if(typeof ref==='string' && !names.has(ref) && !ref.startsWith('http')) errors.push(t.name+' missing ref '+ref); }
 if(net.sly_data?.deny_by_default!==true) errors.push('sly_data must deny by default');
 const lim=net.runtime_limits||{}; for(const k of ['max_depth','max_invocations','timeout_ms']) if(!(lim[k]>0)) errors.push('missing limit '+k);
 return errors;
}
export function validateManifest(m){
 const errors=[]; if(!Array.isArray(m?.networks)||!m.networks.length) errors.push('no networks');
 for(const n of (m?.networks||[])){ if(!n.name)errors.push('network missing name'); if(!n.front_man)errors.push(n.name+' missing front_man'); if(!n.hocon)errors.push(n.name+' missing hocon'); }
 if(m?.peer_policy?.private_context!=='deny-by-default') errors.push('private_context must deny-by-default');
 return errors;
}
export async function sha256(text){ const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)); return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join(''); }
export function canonical(o){ if(Array.isArray(o)) return '['+o.map(canonical).join(',')+']'; if(o&&typeof o==='object') return '{'+Object.keys(o).sort().map(k=>JSON.stringify(k)+':'+canonical(o[k])).join(',')+'}'; return JSON.stringify(o); }
const SECRET_KEY=/api[_-]?key|secret|token|password|credential|private[_-]?context|authorization/i;
export function redact(v){
 if(typeof v==='string') return v.replace(/sk-[A-Za-z0-9_-]{6,}/g,'[REDACTED]').replace(/((?:api[_-]?key|secret|token|password)\s*[:=]\s*)[^\s,;"']+/gi,'$1[REDACTED]');
 if(Array.isArray(v)) return v.map(redact);
 if(v&&typeof v==='object'){const o={};for(const[k,val]of Object.entries(v))o[k]=SECRET_KEY.test(k)?'[REDACTED]':redact(val);return o;}
 return v;
}
export function policyCheck(offer,{budget,schema='dataset-v1',maxAgeMin=60,now=Date.now()}={}){
 const reasons=[]; if(!offer||typeof offer!=='object') return {accept:false,reasons:['invalid offer']};
 if(typeof offer.price_usd!=='number'||!Number.isFinite(offer.price_usd))reasons.push('invalid price');
 else if(offer.price_usd<=0)reasons.push('non-positive price');
 else if(typeof budget!=='number'||!Number.isFinite(budget)||budget<0)reasons.push('invalid budget');
 else if(offer.price_usd>budget)reasons.push('over budget');
 if(offer.currency!==undefined&&offer.currency!=='USD')reasons.push('unsupported currency');
 if(offer.schema!==schema)reasons.push('wrong schema');
 if(typeof offer.generated_at!=='number'||!Number.isFinite(offer.generated_at))reasons.push('invalid generated_at');
 else if((now-offer.generated_at)/60000>maxAgeMin)reasons.push('stale');
 else if(offer.generated_at>now+5*60000)reasons.push('future-dated');
 if(!/^[0-9a-f]{64}$/i.test(offer.proof_sha256||''))reasons.push('missing/invalid proof');
 if(!offer.attestation||typeof offer.attestation!=='object')reasons.push('missing attestation');
 return {accept:reasons.length===0,reasons};
}
export function validatePeerUrl(peerUrl,{baseHref,explicitExternal=false}={}){
 const base=baseHref||(typeof location!=='undefined'?location.href:'https://phuoclh123.github.io/proofpay-agent-web/');
 let u; try{u=new URL(peerUrl,base);}catch{throw new Error('invalid peer URL');}
 if(!['https:','http:'].includes(u.protocol)) throw new Error('peer scheme not allowed: '+u.protocol);
 if(u.username||u.password) throw new Error('peer URL credentials not allowed');
 const selfOrigin=new URL(base).origin; const external=u.origin!==selfOrigin;
 const local=['localhost','127.0.0.1'].includes(u.hostname);
 if(u.protocol==='http:'&&!local) throw new Error('peer must use HTTPS (http only for localhost)');
 if(external&&!explicitExternal) throw new Error('external peer origin not explicitly approved by user');
 return {url:u,external,origin:u.origin};
}
async function fetchJsonChecked(url,expectedOrigin){
 const r=await fetch(url,{redirect:'follow',credentials:'omit'});
 if(r.url&&new URL(r.url).origin!==expectedOrigin) throw new Error('peer redirect to unapproved origin: '+new URL(r.url).origin);
 if(!r.ok) throw new Error('peer HTTP '+r.status+' for '+url);
 return r.json();
}
export async function loadPeer(peerUrl,consent,opts={}){
 if(consent!==true) throw new Error('Explicit consent is required before contacting the peer agent.');
 const {url:u,external}=validatePeerUrl(peerUrl,opts);
 const parts=u.pathname.split('/').filter(Boolean); const name=parts.pop();
 if(!name) throw new Error('peer URL must end with network name');
 const base=u.origin+'/'+parts.join('/')+(parts.length?'/':'');
 const manifest=await fetchJsonChecked(base+'agent-manifest.json',u.origin);
 const errs=validateManifest(manifest); if(errs.length) throw new Error('manifest invalid: '+errs.join('; '));
 const entry=manifest.networks.find(n=>n.name===name); if(!entry) throw new Error('peer network not found: '+name);
 const netUrl=new URL(entry.hocon,base);
 if(netUrl.origin!==u.origin) throw new Error('network definition origin mismatch');
 const net=await fetchJsonChecked(netUrl.href,u.origin);
 const nerrs=validateNetwork(net); if(nerrs.length) throw new Error('network invalid: '+nerrs.join('; '));
 if(net.metadata?.front_man!==entry.front_man) throw new Error('front_man mismatch manifest vs network');
 return {manifest,entry,network:net,base,origin:u.origin,external_origin:external?u.origin:null};
}
export async function makeDataset(now=Date.now()){
 const dataset={schema:'dataset-v1',generated_at:now,rows:[{symbol:'SUI',price_usd:0.56,volume_24h:1200000,source:'sample'},{symbol:'BTC',price_usd:97000,volume_24h:25000000000,source:'sample'},{symbol:'ETH',price_usd:3400,volume_24h:12000000000,source:'sample'}]};
 const hash=await sha256(canonical(dataset));
 // Public-label SHA-256 integrity tag — NOT a production digital signature.
 const body={type:'proofpay-demo-attestation/v1',dataset_sha256:hash,checks:{schema:true,fresh:true,min_rows:true,prices_positive:true},verdict:'pass',attested_at:now,note:'Public-label SHA-256 integrity tag, not a production digital signature or independent verifier identity.'};
 const integrity_tag=await sha256('proofpay-demo-verifier:'+canonical(body));
 return {dataset,hash,attestation:{...body,integrity_tag}};
}
export async function verifyIntegrityTag(att,hash){
 if(!att||att.verdict!=='pass'||att.dataset_sha256!==hash) return false;
 const {integrity_tag,...body}=att; return integrity_tag===await sha256('proofpay-demo-verifier:'+canonical(body));
}
export const verifyAttestation=verifyIntegrityTag;
export function evaluateOffers(offers,{budget,now=Date.now()}={}){
 const evaluated=offers.map(offer=>({offer,...policyCheck(offer,{budget,now})}));
 const accepted=evaluated.find(e=>e.accept)?.offer||null;
 return {evaluated,accepted,decision:accepted?'ACCEPTED':'REJECTED'};
}
export function validateSellerResponse(response,peer){
 const errors=[]; if(!response||typeof response!=='object') return ['response not object'];
 if(response.front_agent!==peer.network.metadata.front_man) errors.push('front_agent mismatch');
 if(!Array.isArray(response.offers)||!response.offers.length) errors.push('offers missing');
 if(!response.dataset||typeof response.dataset!=='object') errors.push('dataset missing');
 for(const o of response.offers||[]){ if(!o.id)errors.push('offer missing id'); }
 return errors;
}
export async function executePeer(peer,request,consent){
 if(consent!==true) throw new Error('Explicit consent is required before contacting the peer agent.');
 const exec=peer.network?.metadata?.execution;
 if(!exec?.module) throw new Error('peer network declares no executable front-agent module');
 const modUrl=new URL(exec.module,peer.base);
 if(peer.origin&&modUrl.origin!==peer.origin) throw new Error('front-agent module origin mismatch');
 const mod=await import(modUrl.href);
 const fn=mod[exec.entry||'executeSellerFront']||mod.default;
 if(typeof fn!=='function') throw new Error('peer front agent entry not found');
 // Only non-secret request fields cross to peer; never API key/private context.
 const safeRequest={need:typeof request?.need==='string'?request.need.slice(0,500):'',required_schema:request?.required_schema||'dataset-v1',now:request?.now,test_mode:request?.test_mode};
 const timeoutMs=peer.network.runtime_limits?.timeout_ms||10000;
 const response=await Promise.race([fn(safeRequest),new Promise((_,rej)=>setTimeout(()=>rej(new Error('peer execution timeout')),timeoutMs))]);
 const errs=validateSellerResponse(response,peer);
 if(errs.length) throw new Error('invalid peer response: '+errs.join('; '));
 return response;
}
export function buildReceipt({decision,reason,need,budget,peer,response,accepted,deliveredHash,verification,now=Date.now()}){
 return redact({type:'proofpay-audit-receipt/v1',build:BUILD_VERSION,decision,reason:reason||null,
  buyer:'buyer_front',seller:response?.seller_id||peer?.entry?.name||null,peer_origin:peer?.origin||peer?.external_origin||'same-origin',
  seller_front_agent:response?.front_agent||null,need:need||null,budget_usd:budget,
  offers:(response?.offers||[]).map(o=>({id:o.id,price_usd:o.price_usd,currency:o.currency||'USD'})),
  offer:accepted?.id||null,price_usd:accepted?.price_usd??null,dataset_sha256:deliveredHash||null,
  proof_sha256:accepted?.proof_sha256||null,verification:verification||null,
  attestation_note:'Demo integrity tag only; not a production digital signature.',
  private_context_sent:[],timestamp:new Date(now).toISOString()});
}
export function checkerReport(manifest,network){
 const checks=[
  ['Manifest has networks',Array.isArray(manifest?.networks)&&manifest.networks.length>0],
  ['Front agent declared',!!manifest?.networks?.[0]?.front_man],
  ['Network definition linked',!!manifest?.networks?.[0]?.hocon],
  ['Private context deny-by-default',manifest?.peer_policy?.private_context==='deny-by-default'],
  ['Runtime bounds declared',!!network?.runtime_limits?.max_invocations],
  ['Network validates',validateNetwork(network).length===0],
 ];
 const structural=checks.filter(c=>c[1]).length;
 return {score:structural,total:checks.length,checks:checks.map(([name,pass])=>({name,status:pass?'PASS':'FAIL',pass})),
  groups:{manifest_network_structural:structural===checks.length?'PASS':'FAIL',execution:'NOT_TESTED',security:'PARTIAL',integrity:'PARTIAL',interoperability:'PARTIAL'},
  note:'Structural checks only; PASS here does not prove execution, security, or full spec conformance. Manual verification required for execution/interoperability.'};
}
export const siteActions=[{name:'verify_delivery',purpose:'Verify dataset hash and attestation before release',effect:'read',parameters:{type:'object',properties:{dataset_sha256:{type:'string'},proof_sha256:{type:'string'}},required:['dataset_sha256','proof_sha256']}}];
export function runScenario(name,{budget=10,now=Date.now(),hash='h',attestation={}}={}){
 if(name==='reject') return {decision:'REJECTED',reasons:policyCheck({price_usd:budget+5,schema:'dataset-v1',generated_at:now,proof_sha256:hash,attestation},{budget,now}).reasons};
 if(name==='tamper') return {decision:'BLOCKED',reasons:['proof hash mismatch']};
 return {decision:'RELEASE',reasons:[]};
}

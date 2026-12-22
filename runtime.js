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
export function redact(v){ const s=JSON.stringify(v); return JSON.parse(s.replace(/(sk-[A-Za-z0-9_-]{8,}|api[_-]?key\s*[:=]\s*[^"\s]+|secret\s*[:=]\s*[^"\s]+)/gi,'[REDACTED]')); }
export function policyCheck(offer,{budget,schema='dataset-v1',maxAgeMin=60,now=Date.now()}={}){
 const reasons=[]; if(offer.price_usd>budget)reasons.push('over budget'); if(offer.schema!==schema)reasons.push('wrong schema');
 if((now-offer.generated_at)/60000>maxAgeMin)reasons.push('stale'); if(!offer.proof_sha256)reasons.push('missing proof'); if(!offer.attestation)reasons.push('missing attestation');
 return {accept:reasons.length===0,reasons};
}
export async function loadPeer(peerUrl,consent){
 if(!consent) throw new Error('consent required before peer contact');
 const u=new URL(peerUrl,typeof location!=='undefined'?location.href:'https://phuoclh123.github.io/proofpay-agent-web/');
 // Allowed origins: self, or an external origin the user explicitly typed + consented to (CORS still required).
 const external=typeof location!=='undefined'&&u.origin!==location.origin; const parts=u.pathname.split('/').filter(Boolean); const name=parts.pop(); const base=u.origin+'/'+parts.join('/')+(parts.length?'/':'');
 const manifest=await (await fetch(base+'agent-manifest.json')).json();
 const errs=validateManifest(manifest); if(errs.length) throw new Error('manifest invalid: '+errs.join('; '));
 const entry=manifest.networks.find(n=>n.name===name); if(!entry) throw new Error('peer network not found: '+name);
 const net=await (await fetch(new URL(entry.hocon,base))).json();
 const nerrs=validateNetwork(net); if(nerrs.length) throw new Error('network invalid: '+nerrs.join('; '));
 return {manifest,entry,network:net,base,external_origin:external?u.origin:null};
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
export async function executePeer(peer,request,consent){
 if(!consent) throw new Error('consent required before peer execution');
 const exec=peer.network?.metadata?.execution;
 if(!exec?.module) throw new Error('peer network declares no executable front-agent module');
 const mod=await import(new URL(exec.module,peer.base).href);
 const fn=mod[exec.entry||'executeSellerFront']||mod.default;
 if(typeof fn!=='function') throw new Error('peer front agent entry not found');
 const response=await fn(request);
 if(response?.front_agent!==peer.network.metadata.front_man) throw new Error('peer response front_agent mismatch');
 if(!Array.isArray(response.offers)||!response.dataset) throw new Error('peer response missing offers/dataset');
 return response;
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
 return {score:checks.filter(c=>c[1]).length,total:checks.length,checks:checks.map(([name,pass])=>({name,pass}))};
}
export const siteActions=[{name:'verify_delivery',purpose:'Verify dataset hash and attestation before release',effect:'read',parameters:{type:'object',properties:{dataset_sha256:{type:'string'},proof_sha256:{type:'string'}},required:['dataset_sha256','proof_sha256']}}];
export function runScenario(name,{budget=10,now=Date.now(),hash='h',attestation={}}={}){
 if(name==='reject') return {decision:'REJECTED',reasons:policyCheck({price_usd:budget+5,schema:'dataset-v1',generated_at:now,proof_sha256:hash,attestation},{budget,now}).reasons};
 if(name==='tamper') return {decision:'BLOCKED',reasons:['proof hash mismatch']};
 return {decision:'RELEASE',reasons:[]};
}

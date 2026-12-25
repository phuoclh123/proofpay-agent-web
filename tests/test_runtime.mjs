import assert from 'node:assert';
import fs from 'node:fs';
import {validateManifest,validateNetwork,policyCheck,makeDataset,verifyIntegrityTag,sha256,canonical,redact,checkerReport,executePeer,evaluateOffers,validatePeerUrl,loadPeer,buildReceipt,BUILD_VERSION,runScenario,siteActions,executeAgentGraph,runInference,dispatchSiteAction,validatePlan,executePlan,defaultPlan,validateRouterUrl,routerEndpoint,executeAgentLoop,validateReceipt,INFERENCE_MODES,createStateMachine,createConsentBinding,verifyConsentBinding,testByokConnection,handleMcpRequest,mcpListTools,mcpCallTool,MCP_TOOLS} from '../runtime.js';
import {executeSellerFront} from '../seller/seller-agent.js';
const read=u=>JSON.parse(fs.readFileSync(new URL(u,import.meta.url)));
const buyerM=read('../agents/agent-manifest.json'),buyerN=read('../agents/proofpay-buyer.network.json');
const sellerM=read('../seller/agent-manifest.json'),sellerN=read('../seller/proofpay-seller.network.json');
const rootM=read('../agent-manifest.json'); const now=Date.now();
let n=0; const ok=(c,m)=>{assert.ok(c,m);n++;};
// A execution
assert.deepEqual(validateManifest(buyerM),[]);assert.deepEqual(validateManifest(sellerM),[]);
assert.deepEqual(validateNetwork(buyerN),[]);assert.deepEqual(validateNetwork(sellerN),[]);n+=4;
const peer={base:new URL('../seller/',import.meta.url).href,network:sellerN,entry:{name:'proofpay-seller'}};
const resp=await executePeer(peer,{need:'dataset',required_schema:'dataset-v1',now,api_key:'sk-demo-must-not-leak',private_context:{x:1}},true);
ok(resp.seller_id==='proofpay-seller'&&resp.front_agent==='seller_front','A seller executed');
ok(resp.offers.length===3&&resp.dataset.rows.length===3,'A structured response');
assert.deepEqual(resp.offers.map(o=>o.price_usd),[4,15,9]);n++;
ok(!JSON.stringify(resp).includes('sk-demo-must-not-leak'),'A secret not sent/echoed');
// seller price independence: changing seller-side price changes buyer outcome (simulate seller variant)
const variant=structuredClone(resp);variant.offers[2].price_usd=12;
ok(evaluateOffers(resp.offers,{budget:10,now}).accepted?.id==='proofpay-seller','A price 9 accepted at 10');
ok(evaluateOffers(variant.offers,{budget:10,now}).accepted===null,'A seller price change flips buyer decision');
// B budgets + invalid
for(const[b,d]of[[1,'REJECTED'],[5,'REJECTED'],[9,'ACCEPTED'],[10,'ACCEPTED']]){assert.equal(evaluateOffers(resp.offers,{budget:b,now}).decision,d,'budget '+b);n++;}
const good=resp.offers[2];
for(const bad of[{...good,price_usd:-1},{...good,price_usd:0},{...good,price_usd:'9'},{...good,price_usd:null},{...good,price_usd:undefined},{...good,currency:'EUR'},{...good,proof_sha256:'x'},{...good,generated_at:'now'}])
  ok(policyCheck(bad,{budget:10,now}).accept===false,'B invalid rejected '+JSON.stringify(bad.price_usd));
// C consent: no peer request (fetch counter)
let fetches=0;const origFetch=globalThis.fetch;globalThis.fetch=async()=>{fetches++;throw new Error('should not fetch');};
await assert.rejects(()=>loadPeer('seller/proofpay-seller',false),/Explicit consent/);n++;
await assert.rejects(()=>executePeer(peer,{need:'x'},false),/Explicit consent/);n++;
ok(fetches===0,'C zero peer requests without consent');globalThis.fetch=origFetch;
const indexHtml=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
ok(!indexHtml.includes("$('consent').checked=true")&&!indexHtml.includes('$("consent").checked=true'),'C scenario never auto-ticks consent');
// D peer security
ok(validatePeerUrl('seller/proofpay-seller').external===false,'D same-origin ok');
ok(validatePeerUrl('https://example.com/seller/independent-seller',{explicitExternal:true}).external===true,'D explicit external ok');
for(const[u,opts]of[['https://evil.example/seller/x',{}],['javascript:alert(1)',{explicitExternal:true}],['data:text/html,x',{explicitExternal:true}],['http://example.com/seller/x',{explicitExternal:true}],['https://user:pass@example.com/seller/x',{explicitExternal:true}],['https://exa mple.com/seller/x',{explicitExternal:true}]])
  assert.throws(()=>validatePeerUrl(u,opts),undefined,'D reject '+u),n++;
// D redirect/malformed via stubbed fetch
globalThis.fetch=async(url)=>({ok:true,url:'https://evil.example/agent-manifest.json',json:async()=>sellerM});
await assert.rejects(()=>loadPeer('https://example.com/seller/proofpay-seller',true,{explicitExternal:true}),/redirect/);n++;
globalThis.fetch=origFetch;
// E tamper
const hash=await sha256(canonical(resp.dataset));
ok(hash===resp.dataset_sha256&&await verifyIntegrityTag(resp.attestation,hash),'E valid passes');
const tampered=structuredClone(resp.dataset);tampered.rows[0].price_usd=999;
ok(await sha256(canonical(tampered))!==resp.offers[2].proof_sha256,'E changed dataset hash mismatch');
ok(await verifyIntegrityTag({...resp.attestation,verdict:'fail'},hash)===false,'E invalid attestation blocked');
ok(await verifyIntegrityTag(resp.attestation,'0'.repeat(64))===false,'E wrong hash blocked');
const tamperResp=await executePeer(peer,{need:'x',now,test_mode:'tamper-proof'},true);
ok(tamperResp.offers[2].proof_sha256!==await sha256(canonical(tamperResp.dataset)),'E tamper scenario alters proof');
// F receipt/redaction
for(const decision of['RELEASE','REJECTED','BLOCKED','VERIFICATION_FAILED','PEER_ERROR']){
 const r=buildReceipt({decision,reason:'test sk-demo-must-not-leak',need:'x',budget:10,peer,response:resp,accepted:good,deliveredHash:hash,now});
 ok(r.decision===decision&&r.build===BUILD_VERSION&&!JSON.stringify(r).includes('sk-demo-must-not-leak'),'F receipt '+decision);
}
const red=redact({a:{api_key:'plainvalue',nested:{secret:'abc',note:'key sk-demo-must-not-leak here'}},msg:'token=abc123'});
ok(!JSON.stringify(red).includes('plainvalue')&&!JSON.stringify(red).includes('sk-demo')&&!JSON.stringify(red).includes('abc123'),'F nested/error redaction');
// G regression + checker honesty + BYOK
ok(checkerReport(buyerM,buyerN).score===6&&checkerReport(buyerM,buyerN).groups.execution==='NOT_TESTED','G checker structural only');
ok(rootM.llm.byok.supported===true&&buyerM.llm.byok.supported===true,'G BYOK supported both manifests');
ok(runScenario('success').decision==='RELEASE'&&runScenario('reject').decision==='REJECTED'&&runScenario('tamper').decision==='BLOCKED','G scenarios');
ok(siteActions[0].effect==='read','G site action');
const dup=structuredClone(buyerN);dup.tools.push(dup.tools[0]);ok(validateNetwork(dup).some(e=>e.includes('duplicate')),'G duplicate detected');
console.log('EVIDENCE seller offers',resp.offers.map(o=>o.id+':$'+o.price_usd).join(' '),'budgets 1/5 REJECTED 9/10 ACCEPTED consent-fetches=0');

// H Stage1 remediation
ok(resp.trace?.length>=2,'H agent graph delegation trace');
ok(!fs.readFileSync(new URL('../runtime.js',import.meta.url),'utf8').includes('import(modUrl'),'H no peer JS import');
const limited=structuredClone(sellerN);limited.runtime_limits.max_invocations=1;
await assert.rejects(()=>executeAgentGraph(limited,{now}),/max_invocations/);n++;
let inferenceAuth='';const inf=await runInference({apiKey:'test-key',need:'x',budget:10,fetchImpl:async(u,o)=>{inferenceAuth=o.headers.Authorization;return{ok:true,json:async()=>({choices:[{message:{content:JSON.stringify(defaultPlan())}}]})};}});
ok(inf.mode==='LLM_BYOK'&&inferenceAuth==='Bearer test-key','H BYOK inference call');
ok((await dispatchSiteAction('verify_delivery',{dataset_sha256:'a'.repeat(64),proof_sha256:'a'.repeat(64)})).ok,'H site action dispatch');
ok((await dispatchSiteAction('release_trust',{offer_id:'x',price_usd:9})).ok===false,'H irreversible needs confirm');
ok((await dispatchSiteAction('release_trust',{offer_id:'x',price_usd:9},{confirm:async()=>true})).ok,'H irreversible confirmed');
ok(resp.trace.every(t=>t.handler===t.agent&&t.output),'H2 every agent handler executed with output');
console.log('STAGE1 EVIDENCE graph-trace='+resp.trace.map(t=>t.agent).join('>')+' byok='+inf.mode);
// I V5 plan/security
ok(validatePlan(defaultPlan(),{budget:10}).length===0,'I valid plan');
ok(validatePlan({steps:[{agent:'policy_agent',action:'evaluate_offers',budget_usd:999}]},{budget:10}).length>0,'I over-budget plan rejected');
ok(validatePlan({steps:[{agent:'audit_agent',action:'release_trust'}]},{budget:10}).length>0,'I direct release rejected');
const planRun=await executePlan(defaultPlan(),buyerN,{budget:10,now,offers:resp.offers,hash:resp.dataset_sha256,attestation:resp.attestation});
ok(planRun.decision==='RELEASE'&&planRun.trace.length===3,'I plan drives buyer agents to RELEASE');
const tamperPlan=await executePlan(defaultPlan(),buyerN,{budget:10,now,offers:tamperResp.offers,hash:resp.dataset_sha256,attestation:resp.attestation});
ok(tamperPlan.decision!=='RELEASE','I tamper blocked despite plan');
ok(resp.trace.every(t=>t.parent_agent!==undefined&&t.input_hash&&t.output_hash),'I trace parent+hashes');
const rec=buildReceipt({decision:'RELEASE',budget:10,peer,response:resp,accepted:good,deliveredHash:hash,now});
ok(rec.settlement==='NOT_IMPLEMENTED'&&rec.execution_id&&rec.trace_summary.length>=2,'I receipt v2 fields');
globalThis.fetch=async()=>({ok:true,url:'https://example.com/agent-manifest.json',headers:{get:()=>'text/html'},text:async()=>'hi'});
await assert.rejects(()=>loadPeer('https://example.com/seller/proofpay-seller',true,{explicitExternal:true}),/content-type/);n++;
globalThis.fetch=origFetch;
console.log('V5 EVIDENCE plan='+planRun.trace.map(t=>t.agent).join('>')+' decision='+planRun.decision);
// J V5 live regressions
const loadedPeer={...peer,origin:'https://phuoclh123.github.io',remote_calls:2};
ok((await executePeer(loadedPeer,{need:'dataset',now},true)).offers.length===3,'J loader remote_calls within seller limit');
// Pinned Northwind regression: seller graph declares max_remote_calls:0 while
// buyer discovery already made 2 fetches (manifest+network). Discovery counts
// against the buyer cap, not the seller graph limit — must still RELEASE $7.
const nwN=structuredClone(sellerN);nwN.runtime_limits.max_remote_calls=0;
nwN.metadata.data.seller_id='northwind-seller';
nwN.metadata.data.offers=[{id:'northwind-stale',price_usd:3,currency:'USD',age_minutes:120},{id:'northwind-premium',price_usd:12,currency:'USD',age_minutes:0},{id:'northwind-seller',price_usd:7,currency:'USD',age_minutes:0}];
const nwPeer={base:'https://cdn.jsdelivr.net/gh/phuoclh123/proofpay-independent-seller@5cda51742878075ec157b1e5df6c2667133379f4/',origin:'https://cdn.jsdelivr.net',network:nwN,entry:{name:'northwind-seller'},remote_calls:2};
const nwResp=await executePeer(nwPeer,{need:'dataset',now},true);
ok(nwResp.discovery_remote_calls===2&&nwResp.graph_remote_calls===0,'J discovery counted buyer-side, graph remote calls 0');
ok(evaluateOffers(nwResp.offers,{budget:10,now}).accepted?.price_usd===7,'J pinned Northwind limit 0 still RELEASE $7 at budget 10');
await assert.rejects(()=>executePeer({...nwPeer,remote_calls:5},{need:'dataset',now},true),/max_remote_calls exceeded \(peer discovery/);n++;
await assert.rejects(()=>executeAgentGraph(nwN,{need:'dataset',now},{remoteCalls:1}),/max_remote_calls exceeded/);n++;
ok(buildReceipt({decision:'RELEASE',budget:10,peer:loadedPeer,response:resp,now}).peer_origin==='https://phuoclh123.github.io','J receipt peer_origin actual');
ok(buildReceipt({decision:'BLOCKED',budget:10,now}).peer_origin===null,'J no-contact receipt peer_origin null');
ok(BUILD_VERSION==='proofpay-agent-web/2026-12-25-v5.3','J build version v5.3');

// K live-flow simulation: exact pinned Northwind path index.html runs —
// loadPeer (2 discovery fetches, seller limit 0) -> executePeer -> policy.
const nwManifest={networks:[{name:'northwind-seller',front_man:'seller_front',hocon:'northwind-seller.network.json'}],peer_policy:{private_context:'deny-by-default'}};
let liveFetches=0;
globalThis.fetch=async(url)=>{liveFetches++;const body=String(url).endsWith('agent-manifest.json')?nwManifest:nwN;
 return {ok:true,url:String(url),headers:{get:()=>'application/json'},text:async()=>JSON.stringify(body)};};
const livePeer=await loadPeer('https://cdn.jsdelivr.net/gh/phuoclh123/proofpay-independent-seller@5cda51742878075ec157b1e5df6c2667133379f4/northwind-seller',true,{explicitExternal:true});
ok(liveFetches===2&&livePeer.remote_calls===2&&livePeer.origin==='https://cdn.jsdelivr.net','K live loadPeer discovery=2 cross-origin');
const liveResp=await executePeer(livePeer,{need:'dataset',required_schema:'dataset-v1',now},true);
ok(evaluateOffers(liveResp.offers,{budget:10,now}).accepted?.price_usd===7,'K live flow RELEASE $7 despite seller limit 0');
globalThis.fetch=origFetch;
// Stale-module guard: index must import a versioned runtime matching build,
// else browsers keep the pre-fix cached module and live replays old errors.
ok(indexHtml.includes("from './runtime.js?v=2026-12-25-v5.3'"),'K index imports versioned runtime (no stale cache)');
ok(indexHtml.includes('Build: '+BUILD_VERSION),'K footer build matches runtime BUILD_VERSION');
await assert.rejects(()=>executeAgentGraph(nwN,{need:'dataset',now},{remoteCalls:1}),/graph 1 > seller limit 0/);n++;
// L V5.2 inference modes/router/loop/timeout/receipt
const fb=await runInference({need:'x',budget:10});
ok(fb.mode===INFERENCE_MODES.DETERMINISTIC_FALLBACK&&fb.model===null,'L no-key is deterministic fallback, not LLM');
ok(routerEndpoint('https://api.openai.com/v1')==='https://api.openai.com/v1/chat/completions','L router base joins chat completions');
ok(routerEndpoint('https://x.example/v1/chat/completions')==='https://x.example/v1/chat/completions','L full endpoint preserved');
for(const bad of ['http://evil.example/v1','https://user:pass@x.example/v1','javascript:alert(1)'])assert.throws(()=>validateRouterUrl(bad),undefined,'L router reject '+bad),n++;
let seenUrl='';const byok=await runInference({apiKey:'sk-marker-must-not-leak',routerUrl:'https://router.example/v1',model:'m1',need:'x',budget:10,fetchImpl:async(u)=>{seenUrl=u;return{ok:true,json:async()=>({choices:[{message:{content:JSON.stringify(defaultPlan())}}]})};}});
ok(byok.mode==='LLM_BYOK'&&seenUrl==='https://router.example/v1/chat/completions'&&!JSON.stringify(byok).includes('sk-marker'),'L BYOK router used, key not in result');
const loop=await executeAgentLoop(defaultPlan(),buyerN,{budget:10,now,offers:resp.offers,hash:resp.dataset_sha256,attestation:resp.attestation});
ok(loop.decision==='RELEASE'&&loop.tool_calls===3&&loop.trace.every(t=>t.tool_call_id&&t.loop_index!==undefined),'L agent loop tool calls traced');
await assert.rejects(()=>executeAgentLoop(defaultPlan(),buyerN,{budget:10,now,offers:resp.offers,hash:resp.dataset_sha256,attestation:resp.attestation},{maxToolCalls:2}),/max_tool_calls/);n++;
const ac=new AbortController();ac.abort();
await assert.rejects(()=>executeAgentLoop(defaultPlan(),buyerN,{budget:10,now,offers:resp.offers},{signal:ac.signal}),/aborted/);n++;
await assert.rejects(()=>executeAgentGraph(sellerN,{now},{signal:ac.signal}),/aborted/);n++;
const relAction=await dispatchSiteAction('release_trust',{offer_id:good.id,price_usd:good.price_usd},{confirm:async()=>true});
const rec3=buildReceipt({decision:'RELEASE',budget:10,peer:loadedPeer,response:resp,accepted:good,deliveredHash:hash,verification:{hash_match:true},inference:byok,siteAction:relAction,now});
ok(rec3.receipt_version===3&&rec3.inference_mode==='LLM_BYOK'&&rec3.site_action.action==='release_trust'&&validateReceipt(rec3).length===0,'L receipt v3 validates');
ok(validateReceipt({...rec3,price_usd:999}).length>0,'L tampered receipt price rejected');
ok(validateReceipt({...rec3,site_action:null}).length>0,'L RELEASE without release_trust rejected');
ok(rootM.build===BUILD_VERSION&&rootM.llm.default_inference.supported===false&&rootM.llm.byok.router_configurable===true,'L manifest version/inference honest');
ok(indexHtml.includes('id="routerUrl"')&&indexHtml.includes('id="clearKey"')&&indexHtml.includes("dispatchSiteAction('release_trust'"),'L UI router/clear-key/release_trust wired');
console.log('V5.2 EVIDENCE modes=LLM_BYOK/DETERMINISTIC_FALLBACK loop-tools='+loop.tool_calls+' receipt=v3');

// M V5.3 state machine / consent binding / idempotency / BYOK test / version sync
const sm=createStateMachine();sm.transition('PLANNING');sm.transition('VALIDATING');sm.transition('EXECUTING');sm.transition('VERIFYING');sm.transition('RELEASING');sm.transition('COMPLETED');
ok(sm.state==='COMPLETED'&&sm.history.length===7,'M state machine happy path');
assert.throws(()=>createStateMachine().transition('RELEASING'),/invalid state transition/);n++;
const sm2=createStateMachine();sm2.transition('DISCOVERING');sm2.transition('BLOCKED');
assert.throws(()=>sm2.transition('RELEASING'),/invalid state transition/);n++;
ok(loop.state_trace.join('>')==='IDLE>PLANNING>VALIDATING>EXECUTING>VERIFYING>RELEASING>COMPLETED','M loop state trace real');
const terms={peer_origin:'https://cdn.jsdelivr.net',offer_id:'northwind-seller',price_usd:7,currency:'USD',delivery_hash:hash,action:'release_trust',session_id:'sess-test'};
const binding=await createConsentBinding(terms);
ok((await verifyConsentBinding(binding,terms)).valid,'M consent binding valid exact terms');
for(const changed of[{...terms,price_usd:8},{...terms,peer_origin:'https://evil.example'},{...terms,delivery_hash:'0'.repeat(64)},{...terms,offer_id:'other'}])
  ok(!(await verifyConsentBinding(binding,changed)).valid,'M consent invalidated on change '+JSON.stringify(changed.price_usd));
const idem='idem-test-'+Date.now();
const first=await dispatchSiteAction('release_trust',{offer_id:good.id,price_usd:good.price_usd},{confirm:async()=>true,idempotencyKey:idem});
const second=await dispatchSiteAction('release_trust',{offer_id:good.id,price_usd:good.price_usd},{confirm:async()=>true,idempotencyKey:idem});
ok(first.ok&&second.ok&&second.duplicate===true,'M idempotent release: duplicate not re-executed');
const tcOk=await testByokConnection({apiKey:'sk-marker-must-not-leak',routerUrl:'https://router.example/v1',model:'m1',fetchImpl:async()=>({ok:true,status:200,json:async()=>({choices:[{message:{content:'{"ok":true}'}}]})})});
ok(tcOk.ok&&tcOk.http_status===200&&!JSON.stringify(tcOk).includes('sk-marker'),'M BYOK test connection ok, key not echoed');
const tc401=await testByokConnection({apiKey:'bad',routerUrl:'https://router.example/v1',fetchImpl:async()=>({ok:false,status:401})});
ok(!tc401.ok&&tc401.http_status===401,'M BYOK test connection 401 handled');
ok(!(await testByokConnection({})).ok,'M BYOK test without key = fallback, not fake OK');
const rec53=buildReceipt({decision:'RELEASE',budget:10,peer:loadedPeer,response:resp,accepted:good,deliveredHash:hash,inference:byok,siteAction:first,consentBinding:binding,idempotencyKey:idem,stateTrace:loop.state_trace,now});
ok(rec53.consent_binding.binding_hash===binding.binding_hash&&rec53.idempotency_key===idem&&validateReceipt(rec53).length===0,'M receipt carries consent binding + idempotency');
const readme=fs.readFileSync(new URL('../README.md',import.meta.url),'utf8');
ok(readme.includes(BUILD_VERSION)&&rootM.build===BUILD_VERSION&&buyerM.build===BUILD_VERSION&&sellerM.build===BUILD_VERSION,'M version sync README+manifests');
ok(indexHtml.includes('id="confirmPanel"')&&indexHtml.includes('id="testKey"')&&indexHtml.includes('NOT a payment settlement'),'M UI confirmation panel + BYOK test wired');
console.log('V5.3 EVIDENCE states='+loop.state_trace.join('>')+' consent-binding='+binding.binding_hash.slice(0,12)+' idempotent-duplicate='+second.duplicate);

// N MCP JSON-RPC handler + consent-gated client (protocol test via stub transport; live server NOT_VERIFIED)
const init=await handleMcpRequest({jsonrpc:'2.0',id:1,method:'initialize',params:{}});
ok(init.result.serverInfo.version===BUILD_VERSION&&init.result.capabilities.tools,'N MCP initialize');
const tl=await handleMcpRequest({jsonrpc:'2.0',id:2,method:'tools/list'});
ok(tl.result.tools.map(t=>t.name).join()===MCP_TOOLS.map(t=>t.name).join(),'N MCP tools/list');
const tc=await handleMcpRequest({jsonrpc:'2.0',id:3,method:'tools/call',params:{name:'verify_delivery',arguments:{dataset_sha256:hash,proof_sha256:hash}}});
ok(JSON.parse(tc.result.content[0].text).ok===true,'N MCP tools/call verify_delivery');
ok((await handleMcpRequest({jsonrpc:'2.0',id:4,method:'tools/call',params:{name:'nope',arguments:{}}})).error.code===-32602,'N MCP unknown tool rejected');
await assert.rejects(()=>mcpListTools('https://mcp.example/rpc',{}),/consent required/);n++;
const stub=async(u,o)=>{const req=JSON.parse(o.body);return{ok:true,json:async()=>handleMcpRequest(req)};};
ok((await mcpListTools('https://mcp.example/rpc',{consent:true,fetchImpl:stub})).tools.length===2,'N MCP client tools/list via JSON-RPC transport');
ok(JSON.parse((await mcpCallTool('https://mcp.example/rpc','verify_delivery',{dataset_sha256:hash,proof_sha256:hash},{consent:true,fetchImpl:stub})).content[0].text).ok,'N MCP client tools/call');
console.log('MCP EVIDENCE initialize/tools-list/tools-call consent-gated; live third-party server NOT_VERIFIED');
console.log(`ALL TESTS PASS (${n} assertions) groups A-N`);

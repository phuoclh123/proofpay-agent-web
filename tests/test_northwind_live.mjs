// Real external integration (not mock): fetches pinned Northwind manifest+network.
import {loadPeer,executePeer,evaluateOffers,buildReceipt,validateReceipt,dispatchSiteAction,BUILD_VERSION} from '../runtime.js';
const peerUrl='https://cdn.jsdelivr.net/gh/phuoclh123/proofpay-independent-seller@5cda51742878075ec157b1e5df6c2667133379f4/northwind-seller';
const peer=await loadPeer(peerUrl,true,{explicitExternal:true});
const now=Date.now();const resp=await executePeer(peer,{need:'Fresh dataset-v1 market sample',required_schema:'dataset-v1',now},true);
const {accepted}=evaluateOffers(resp.offers,{budget:10,now});
if(!accepted)throw new Error('no offer accepted at budget 10: '+JSON.stringify(resp.offers));
const siteAction=await dispatchSiteAction('release_trust',{offer_id:accepted.id,price_usd:accepted.price_usd},{confirm:async()=>true});
const receipt=buildReceipt({decision:'RELEASE',budget:10,peer,response:resp,accepted,deliveredHash:resp.dataset_sha256,verification:{hash_match:accepted.proof_sha256===resp.dataset_sha256},siteAction,now});
const errs=validateReceipt(receipt);if(errs.length)throw new Error('receipt invalid: '+errs.join('; '));
console.log(JSON.stringify({build:BUILD_VERSION,peer_origin:peer.origin,offers:resp.offers.map(o=>({id:o.id,price_usd:o.price_usd})),accepted:accepted.id,price_usd:accepted.price_usd,decision:receipt.decision,execution_id:receipt.execution_id},null,2));

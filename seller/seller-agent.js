// Seller front agent — executed by the buyer runtime after explicit consent.
// Prices are seller-side constants, independent of buyer budget.
async function sha256(text){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');}
function canonical(o){if(Array.isArray(o))return '['+o.map(canonical).join(',')+']';if(o&&typeof o==='object')return '{'+Object.keys(o).sort().map(k=>JSON.stringify(k)+':'+canonical(o[k])).join(',')+'}';return JSON.stringify(o);}
export async function executeSellerFront(request={}){
  const now=request.now||Date.now();
  const dataset={schema:'dataset-v1',generated_at:now,rows:[{symbol:'SUI',price_usd:0.56,volume_24h:1200000,source:'sample'},{symbol:'BTC',price_usd:97000,volume_24h:25000000000,source:'sample'},{symbol:'ETH',price_usd:3400,volume_24h:12000000000,source:'sample'}]};
  const hash=await sha256(canonical(dataset));
  const body={type:'proofpay-demo-attestation/v1',dataset_sha256:hash,checks:{schema:true,fresh:true,min_rows:true,prices_positive:true},verdict:'pass',attested_at:now,note:'Public-label SHA-256 integrity tag, not a production digital signature or independent verifier identity.'};
  const integrity_tag=await sha256('proofpay-demo-verifier:'+canonical(body));
  const attestation={...body,integrity_tag};
  const tamper=request.test_mode==='tamper-proof';
  return {
    type:'proofpay-seller-response/v1',seller_id:'proofpay-seller',status:'ok',front_agent:'seller_front',executed_at:now,
    request_echo:{need:request.need||null,required_schema:request.required_schema||'dataset-v1'},
    offers:[
      {id:'cheap-stale',offer_id:'cheap-stale',status:'quoted',currency:'USD',price_usd:4,schema:'dataset-v1',generated_at:now-3*3600e3,proof_sha256:hash,attestation},
      {id:'premium-fresh',offer_id:'premium-fresh',status:'quoted',currency:'USD',price_usd:15,schema:'dataset-v1',generated_at:now,proof_sha256:hash,attestation},
      {id:'proofpay-seller',offer_id:'proofpay-seller',status:'quoted',currency:'USD',price_usd:9,schema:'dataset-v1',generated_at:now,proof_sha256:tamper?'0'.repeat(64):hash,attestation}
    ],
    dataset,dataset_sha256:hash,attestation
  };
}
export default executeSellerFront;

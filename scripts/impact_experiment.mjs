import fs from 'node:fs';
const file=process.argv[2];
if(!file){console.log('participant,seconds,clicks,success,understood_receipt,integrated_from_readme');process.exit(0)}
const rows=fs.readFileSync(file,'utf8').trim().split(/\n/).slice(1).filter(Boolean).map(l=>l.split(','));
console.log(JSON.stringify({n:rows.length,success:rows.filter(r=>r[3]==='1').length,median_seconds:rows.map(r=>+r[1]).sort((a,b)=>a-b)[Math.floor(rows.length/2)]||null},null,2));

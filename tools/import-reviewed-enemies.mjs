// Run with the path to the completed enemy-wave-review directory.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {ENEMY_ART_VERSION as revision} from '../game/release.js';

if(!process.argv[2])throw Error('Provide the reviewed wave directory');
const source=path.resolve(process.argv[2]),target='public/assets/geometric';
const sha=b=>createHash('sha256').update(b).digest('hex');
const files=new Map(),entries=[];
for(let wave=1;wave<=50;wave++){
  const nn=String(wave).padStart(2,'0'),base='host_'+nn;
  const receipt=fs.readFileSync(path.join(source,`wave-${nn}-approval.json`));
  const approval=JSON.parse(receipt);
  if(approval.wave!==wave||approval.status!=='Approved')throw Error('Missing approval for '+base);
  function verified(file){
    const bytes=fs.readFileSync(path.join(source,file));
    if(sha(bytes)!==approval.sha256[file])throw Error('Review hash mismatch: '+file);
    return bytes;
  }
  for(const name of Object.keys(approval.sha256).filter(f=>f.endsWith('.glb')).sort()){
    const id=path.basename(name,'.glb');
    if(!new RegExp('^'+base+'(?:-wraith|-tyrant|-devourer)?$').test(id)||files.has(id))throw Error('Unexpected enemy '+id);
    const review=JSON.parse(verified(name.replace('/models/','/checks/').replace(/\.glb$/,'.json')));
    const bytes=verified(name);
    if(review.id!==id||bytes.toString('ascii',0,4)!=='glTF'||bytes.readUInt32LE(8)!==bytes.length)throw Error('Invalid model '+id);
    const gltf=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)));
    if(gltf.animations.map(a=>a.name).sort().join()!=='Death,Movement'||[...gltf.buffers,...gltf.images||[]].some(item=>item.uri))throw Error('Unexpected GLB resources '+id);
    const packed=gzipSync(bytes,{level:9}),file=revision+'/'+id+'.glb.gz';
    files.set(id,packed);
    entries.push({id,kind:'enemy',wave,file,packedFile:'assets/geometric/'+file,sha256:sha(bytes),
      approvalSha256:sha(receipt),baseSpeed:review.locomotion?.baseTilesPerSecond});
  }
  if(!files.has(base))throw Error('Missing model '+base);
}
if(entries.length!==56)throw Error('Incomplete roster');
fs.mkdirSync(path.join(target,revision),{recursive:true});
for(const entry of entries)fs.writeFileSync(path.join(target,entry.file),files.get(entry.id));
fs.writeFileSync(path.join(target,'reviewed-enemies.json'),JSON.stringify({revision,entries},null,2)+'\n');
console.log(entries.length,'verified models, packed bytes:',[...files.values()].reduce((s,b)=>s+b.length,0));

import fs from 'node:fs';
import path from 'node:path';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {currentFactionData} from '../game/core/current-data.js';

const dir=process.argv[2],revision='reviewed-champions-v1';
if(!dir)throw Error('Provide the reviewed champion folder');
const sha=b=>createHash('sha256').update(b).digest('hex');
// Animated weapon joints from the reviewed Blender exports, in approval order.
const sockets={
 D:'Axe AxeR Axe Axe Flash Flash Flash Flash Flash Lance DrumR Lance DrumR AxeR BombR Bomb Bomb Flash Bomb Flash1 Flash1 Flash1 Fist FlashR1 Pulse Pulse Pulse Pulse Flash Flash Flash Flash Flash FlameCore FlameLCore Firebrand FlameC0 Pulse',
 E:'Sword Sword Fist PalmR Sword Arrow Arrow Arrow Arrow Arrow Stormspear Stormspear Jaw Jaw Stormstaff Star WristR Voice Eclipse Blade CheliceraR Ruby WristR WristR Moonstone Sword Sword Sword SwordR Wand Spark Point Point Breath Breath Breath Breath Pulse'
};
const models={},files=new Map();
for(const [prefix,faction] of [['D','forge'],['E','grove']]){
 const data=currentFactionData(faction);
 for(let i=1;i<=38;i++){
  const code=prefix+String(i).padStart(2,'0');
  const receipt=fs.readFileSync(path.join(dir,code+'-approval.json'));
  const {humanApproval,id,sha256,code:label}=JSON.parse(receipt);
  const [owner,family]=id.split('__');
  if(!humanApproval||label!==code||owner!==faction||!data.towers[family]?.advanced||models[id])throw Error('Invalid approval '+code);
  function verified(file){
    const b=fs.readFileSync(path.join(dir,file));
    if(sha(b)!==sha256[file])throw Error('Approval mismatch '+file);
    return b;
  }
  const check=JSON.parse(verified('checks/'+code+'.json'));
  const glb=verified('models/'+code+'.glb');
  const g=JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12)));
  const socket=sockets[prefix].split(' ')[i-1];
  if(check.id!==id||g.animations.map(a=>a.name).join()!=='Idle,Attack'||!g.nodes.some(n=>n.name===socket))throw Error('Invalid rig '+code+' '+socket);
  const packed=gzipSync(glb,{level:9});
  // Elf exports use several different authoring scales. Normalize to the
  // recruit silhouette before applying the game's champion tier multiplier.
  if(!(check.height>0))throw Error('Missing reviewed height '+code);
  const height=family==='el_baby_fire_dragon'?1.45*1.1:1.45;
  const scale=faction==='grove'?height/check.height:undefined;
  models[id]={source:code,scale,approvalSha256:sha(receipt),sha256:sha(glb),bytes:glb.length,packedSha256:sha(packed),socket,release:check.releasePhase,facing:'+X'};
  files.set('public/assets/factions/'+revision+'/'+faction+'/'+family+'.glb.gz',packed);
 }
}
for(const [file,b] of files){fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,b);}
fs.writeFileSync('data/reviewed-champions.json',JSON.stringify({revision,models},null,2)+'\n');
console.log(files.size,'verified models, packed bytes:',[...files.values()].reduce((sum,b)=>sum+b.length,0));

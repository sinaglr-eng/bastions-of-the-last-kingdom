// Master new local Sound takes without changing any source recording.
// Usage: node tools/master-attack-foley.mjs ; node tools/build-current-combat-audio.mjs
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {NEW_COMBAT_EFFECT_IDS,effectReview} from './build-current-combat-audio.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const dir=path.join(root,'output/audio/attack-foley-current');
const local=path.join(root,'tmp/trailer09-tools/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v9.0.2.exe');
const ffmpeg=process.env.FFMPEG_PATH||(fs.existsSync(local)?local:'ffmpeg');
const prompts=JSON.parse(fs.readFileSync(path.join(dir,'prompts.json'),'utf8'));
const rate=48000;
const sha=b=>createHash('sha256').update(b).digest('hex');
const cache=new Map();
function source(id){
  if(cache.has(id))return cache.get(id);
  const bytes=fs.readFileSync(path.join(dir,id+'.wav'));
  assert.equal(bytes.readUInt32LE(24),rate);
  assert.equal(bytes.readUInt16LE(22),2);
  assert.equal(bytes.readUInt16LE(34),16);
  assert.equal(bytes.toString('ascii',36,40),'data');
  const pcm=new Float32Array((bytes.length-44)/4);
  let peak=0;
  for(let i=0;i<pcm.length;i++){
    pcm[i]=(bytes.readInt16LE(44+4*i)+bytes.readInt16LE(46+4*i))/65536;
    peak=Math.max(peak,Math.abs(pcm[i]));
  }
  assert(peak>.03,id+' is too quiet to master');
  const start=Math.max(0,pcm.findIndex(v=>Math.abs(v)>peak*.032)-960);
  const end=pcm.findLastIndex(v=>Math.abs(v)>peak*.008)+2880;
  const samples=pcm.slice(start,end).map(v=>v/peak);
  cache.set(id,samples);
  return samples;
}

// Each layer is a real take, its amplitude, playback rate, delay, trim and optional source length in ms.
// A metallic scrape belongs to the blade release. No layer depends on contact.
// The release and the downrange whistle are separate moments of one shot.
const bow=[['limb_snap',1,.95],['yew',.62,1,0,50],['fletching',.29,1.14,15,37],
  ['arrow_whistle',.74,1.05,125]];
const recipes={
  sword:[['sword',.86,1,25],['blade_ring',.82,1.14,0,292]],
  spear:[['spear'],['flight',.35,1.4,8]],
  ice_spear:[['spear',.92],['frost',.85,1.14,10],['flight',.3,1.14]],
  dual_blade:[['steel',1,1.25],['sword',.87,1.18,134],['blade_ring',.58,1.37,110,298]],
  dagger:[['dagger',.72],['steel',1,1.52,10]],
  axe:[['cleaver',1,.75],['steel',.46,.75,20]],
  hammer:[['hammer',1,.88,121],['cleaver',.37,.69]],
  pickaxe:[['pickaxe',.88,1,60],['flight',.69,1.28],['blade_ring',.54,.84,0,320]],
  arrow:bow,
  magic_arrow:[...bow,['spell_arrow',.42,1.15,266]],
  banshee:[['specter',.87,.94],['specter',.53,.73,61],['specter',.24,1.09,130]],
  explosion:[['blast',1,1.04]],
  fire:[['flame_jet',.86,1.18],['ignition',.86,1.06],['embers',.23,1.22,120,0,2540]],
  fire_breath:[['fire_breath'],['ignition',.79,.9],['embers',.25,1.08,95,0,1370]],
  heavy_bolt:[['heavy_bolt'],['bowstring',.65,.72,42],['flight',.34,.86,37]],
  stone:[['stone'],['cleaver',.26,.56,0]],
  grenade_throw:[['grenade_throw'],['flight',.38,1.15,32],['gas',.22,1.66,50]],
  musket:[['musket'],['cannon',.3,1.75,28]],
  mortar:[['mortar'],['cannon',.47,1.2,16],['flight',.22,.81,20]],
  gatling:[['gatling'],['gatling',.95,.99,278],['gatling',.98,1.01,558],['gatling',.95,1,834]],
  nozzle:[['ignition',.86,1.3],['gas',.62,.87],['flame_jet',.79,1.23],['embers',.28,1.4,45,0,2960]],
  storm_spear:[['storm_spear'],['electric_arc',.68,1.17,64]],
  runic_bolt:[['runic_bolt'],['steel',.5,.76,42]],
  holy:[['holy'],['blade_ring',.44,1.45,0,315]],
  fist:[['fist'],['gas',.36,1.6,22]],
};
// Feed the recorded release into a damped delay. The string loses tension
// after release, and high harmonics decay faster than the body resonance.
function bowResonance(pcm){
  const string=new Float32Array(pcm.length);
  let low=0;
  for(let i=1;i<pcm.length;i++){
    const t=i/rate,lag=rate/(118+37*Math.exp(-t/.053));
    const k=Math.floor(lag),fraction=lag-k;
    const echo=i>k?string[i-k]*(1-fraction)+string[i-k-1]*fraction:0;
    const release=t<.065?pcm[i]:0;
    low+=.35*(release+.78*echo-low);
    string[i]=low;
    pcm[i]+=.62*(low-release*.35);
  }
}

// Different reflection times blur the doubled cry into a receding echo.
function spectralTail(pcm){
  const dry=pcm.slice();
  for(const ms of [67,103,157,211]){
    const delay=new Float32Array(ms*48);
    let reflection=0;
    for(let i=0;i<pcm.length;i++){
      const k=i%delay.length;
      reflection+=.39*(delay[k]-reflection);
      delay[k]=dry[i]+.56*reflection;
      pcm[i]+=.18*reflection;
    }
  }
}
function master(id){
  const layers=recipes[id]||[[id]];
  const output=new Float32Array(rate*3);
  let end=0;
  for(const [name,level=1,pitch=1,delay=0,trim=0,ms=Infinity] of layers){
    const src=source(name).subarray(trim*48,(trim+ms)*48),at=delay*48;
    const length=Math.floor((src.length-1)/pitch);
    assert(length>0&&at+length<=output.length);
    end=Math.max(end,at+length);
    const fade=name==='specter' ? .48*rate : id!=='fire_breath'&&['flame_jet','embers'].includes(name) ? .3*rate : 1350;
    for(let i=0;i<length;i++){
      const j=i*pitch,k=Math.floor(j);
      const envelope=Math.min(1,i/96,(length-i)/fade);
      output[at+i]+=level*envelope*(src[k]+(src[k+1]-src[k])*(j-k));
    }
  }
  const pcm=id==='banshee'?output:output.slice(0,end);
  end=pcm.length;
  if(id==='arrow'||id==='magic_arrow')bowResonance(pcm);
  if(id==='banshee')spectralTail(pcm);
  let peak=0,power=0;
  for(const v of pcm){peak=Math.max(peak,Math.abs(v));power+=v*v;}
  assert(peak>0);
  const scale=Math.min(.83/peak,.148/Math.sqrt(power/end));
  const wav=pcm.map(v=>v*scale);
  const file=path.join(dir,id+'.mp3');
  execFileSync(ffmpeg,['-v','error','-y','-f','f32le','-ar',String(rate),'-ac','1','-i','pipe:0',
    '-codec:a','libmp3lame','-b:a','160k','-map_metadata','-1',file],{windowsHide:true,input:Buffer.from(wav.buffer)});
  const bytes=fs.readFileSync(file),sha256=sha(bytes);
  return {id,file:path.relative(root,file).replaceAll('\\','/'),sha256,bytes:bytes.length,
    durationSeconds:end/rate,gain:1,...effectReview(id,sha256),
    prompt:prompts[layers[0][0]].prompt,layers:layers.map(l=>l[0])};
}
const clips=NEW_COMBAT_EFFECT_IDS.map(master);
fs.writeFileSync(path.join(dir,'selected-clips.json'),JSON.stringify({clips},null,2)+'\n');
console.log('Mastered',clips.length,'attack clips from',cache.size,'takes');

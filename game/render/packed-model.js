import {gunzipSync} from 'three/addons/libs/fflate.module.js';
import {BATTLEFIELD_ASSET,STRONGHOLD_ASSETS,releaseAsset,sceneryTransport} from '../release.js';
import {siteUrl} from '../site-url.js';

const warmScenery=new Map();
let warmFaction=null;

export function warmBattlefieldScenery(faction){
 if(warmFaction===faction||!STRONGHOLD_ASSETS[faction]||globalThis.navigator?.connection?.saveData)return;
 warmFaction=faction;
 const urls=[BATTLEFIELD_ASSET,STRONGHOLD_ASSETS[faction]].map(path=>releaseAsset(sceneryTransport(path)));
 for(const [url,entry]of warmScenery)if(!urls.includes(url)){entry.controller.abort();warmScenery.delete(url);}
 for(const url of urls){
  if(warmScenery.has(url))continue;
  const controller=new AbortController();
  const bytes=fetch(url,{signal:controller.signal,priority:'low'}).then(async response=>{
   if(!response.ok)throw Error('Battlefield download unavailable.');
   return response.arrayBuffer();
  }).catch(()=>null);
  warmScenery.set(url,{controller,bytes});
 }
}

export async function loadBattlefieldScenery(loader,path){
 const url=releaseAsset(sceneryTransport(path)),prefetched=warmScenery.get(url);
 if(prefetched)warmScenery.delete(url);
 const bytes=await prefetched?.bytes;
 return parsePackedModel(loader,url,bytes?new Response(bytes):await fetch(url));
}

// Transport compression only: vertices, materials, embedded textures, skins and
// animation samples are byte-for-byte identical after decompression.
export async function decodedModelBytes(response,{sha256,signal}={}){
 if(!response.ok)throw Error(`Model content unavailable (HTTP ${response.status}).`);
 let bytes=new Uint8Array(await response.arrayBuffer());
 if(bytes[0]===0x1f&&bytes[1]===0x8b){
  if(typeof DecompressionStream==='function')bytes=new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  else bytes=gunzipSync(bytes);
 }
 if(signal?.aborted)throw Error('Selection cancelled.');
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(bytes.byteLength<20||view.getUint32(0,true)!==0x46546c67||view.getUint32(4,true)!==2||view.getUint32(8,true)!==bytes.byteLength)throw Error('Invalid defender content.');
 if(sha256){const actual=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');if(actual!==sha256)throw Error('Approved model integrity check failed.');}
 return bytes;
}
export async function loadPackedModel(loader,entry){
 const url=entry.modelSocket?siteUrl(entry.packedFile)+'?v='+entry.sha256:releaseAsset(entry.packedFile);
 return parsePackedModel(loader,url,await fetch(url),entry);
}
async function parsePackedModel(loader,url,response,entry){
 const bytes=await decodedModelBytes(response,entry);
 const buffer=bytes.byteOffset===0&&bytes.byteLength===bytes.buffer.byteLength?bytes.buffer:bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
 return loader.parseAsync(buffer,new URL('.',new URL(url,globalThis.location?.href||'http://localhost/')).href);
}

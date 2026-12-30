import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {currentFactionData} from '../game/core/current-data.js';
import {currentDefenderModel} from '../game/render/antigravity-basics.js';

for(const faction of ['crown','forge','grove'])test(faction+' loads every basic rank with its authored skin, clips and weapon socket',()=>{
  const data=currentFactionData(faction),keys=new Set();
  for(const entry of data.defenderAssets){
    const active=currentDefenderModel(entry);
    if(data.towers[entry.family].advanced){if(faction!=='crown')assert.match(active.packedFile,/reviewed-champions-v1/);continue;}
    assert.ok(active.modelScale>0&&active.modelScale<2);
    assert.ok(active.attack.releasePhase>0&&active.attack.releasePhase<1);
    const raw=gunzipSync(readFileSync(new URL('../public/'+active.packedFile,import.meta.url)));
    assert.equal(createHash('sha256').update(raw).digest('hex'),active.sha256);
    const gltf=JSON.parse(raw.toString('utf8',20,20+raw.readUInt32LE(12)));
    assert.ok(gltf.skins[0].joints.length>0);
    assert.deepEqual(gltf.animations.map(a=>a.name).sort(),['Attack','Idle']);
    assert.ok(gltf.nodes.some(n=>n.name===active.modelSocket&&n.mesh!=null));
    keys.add(entry.family+':'+entry.tier);
  }
  assert.equal(keys.size,48);
});

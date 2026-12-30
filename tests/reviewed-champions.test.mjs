import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {currentFactionData} from '../game/core/current-data.js';
import {towerStats} from '../game/core/math.js';
import {currentDefenderModel} from '../game/render/antigravity-basics.js';
import {installDefenderTemplate,cloneDefenderTemplate} from '../game/render/defender-assets.js';
import {factionBattleRig} from '../game/render/faction-battle-motion.js';
import {factionVfxAnchor} from '../game/render/faction-vfx-anchors.js';
import roster from '../data/reviewed-champions.json' with {type:'json'};

globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
const hash=b=>createHash('sha256').update(b).digest('hex');
for(const id of ['forge','grove'])test(id+' approved champions load, animate and bind a weapon origin',async()=>{
  const data=currentFactionData(id),ids=new Set();
  for(const entry of data.defenderAssets.filter(a=>data.towers[a.family].advanced).map(currentDefenderModel)){
    const row=roster.models[id+'__'+entry.family];
    ids.add(row.source);
    const packed=readFileSync(new URL('../public/'+entry.packedFile,import.meta.url));
    assert.equal(hash(packed),row.packedSha256);
    const raw=gunzipSync(packed);
    assert.equal(hash(raw),entry.sha256);
    const asset=await new GLTFLoader().parseAsync(Uint8Array.from(raw).buffer,'');
    installDefenderTemplate({imported:new Map(),game:{towers:[],data}},entry,asset.scene,asset.animations);
    const actor=cloneDefenderTemplate(asset.scene);
    const player=factionBattleRig(actor,entry,towerStats({family:entry.family,tier:1},data)).faction;
    const clip=player.attackClip;
    assert.ok(clip.tracks.length>0,entry.family);
    player.mixer.stopAllAction();
    player.mixer.clipAction(clip).reset().play();
    for(const phase of [.05,.25,row.release,.75,.98]){
      player.mixer.setTime(phase*clip.duration);
      actor.updateMatrixWorld(true);
      assert.ok(factionVfxAnchor(actor)?.toArray().every(Number.isFinite),entry.family);
    }
    player.dispose();
  }
  assert.equal(ids.size,38);
});

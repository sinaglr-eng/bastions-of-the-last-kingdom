import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {Group,Mesh,MeshStandardMaterial} from 'three';
import {currentFactionData} from '../game/core/current-data.js';
import {currentDefenderModel} from '../game/render/antigravity-basics.js';
import {bindChampionMaterials} from '../game/render/champion-materials.js';
import roster from '../data/antigravity-human-champions.json' with {type:'json'};

const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
test('Human champions resolve all 38 v7 skins with the correct sockets, facing and attack cues',()=>{
  const data=currentFactionData('crown');
  const champions=data.defenderAssets.filter(a=>data.towers[a.family].advanced).map(currentDefenderModel);
  assert.equal(new Set(champions.map(a=>a.file)).size,38);
  assert.equal(champions.filter(a=>a.magicGlowMaterials.length).length,28);
  assert.equal(champions.filter(a=>a.fireFlickerMaterials.length).length,7);
  for(const a of champions){
    const art=roster.models['crown__'+a.family];
    assert.equal(a.modelFacing,a.family==='rimewatch'?'+Z':'-Z');
    assert.equal(a.attack.eventSemantics.releasePhase,art.release);
    assert.equal(a.attack.releasePhase,art.release);
    assert.equal(a.packedFile,'assets/factions/'+roster.revision+'/crown/'+a.family+'.glb.gz');
    const packed=readFileSync(new URL('../public/'+a.packedFile,import.meta.url));
    assert.equal(sha(packed),art.packedSha256);
    const raw=gunzipSync(packed);
    assert.equal(sha(raw),a.sha256);
    const gltf=JSON.parse(raw.toString('utf8',20,20+raw.readUInt32LE(12)));
    assert.deepEqual(gltf.animations.map(c=>c.name).sort(),['Attack','Idle']);
    assert.ok(gltf.nodes.some(n=>n.name===a.modelSocket&&n.mesh!=null&&gltf.skins[n.skin]?.joints.length));
    for(const name of [...a.magicGlowMaterials,...a.fireFlickerMaterials])assert.ok(gltf.materials.some(m=>m.name===name));
  }
});

test('Magic is local to the attacking clone, fire continues at rest, and disposal restores the template',()=>{
  const actor=new Group();
  const sources=['Ice','Flame','Nature_Spirit_Glow_1','Metal'].map(name=>new MeshStandardMaterial({name}));
  const mesh=new Mesh(undefined,sources);
  actor.add(mesh);
  assert.equal(bindChampionMaterials(actor,roster.models.crown__thornwarden),null);
  const fx=bindChampionMaterials(actor,{magicGlowMaterials:['Ice','Nature_Spirit_Glow_1'],fireFlickerMaterials:['Flame']});
  fx.sample(0,0,.42);
  const flame=mesh.material[1].emissiveIntensity;
  fx.sample(.16,0,.42);
  assert.notEqual(mesh.material[1].emissiveIntensity,flame);
  assert.equal(mesh.material[0].emissiveIntensity,1);
  fx.sample(.22,.42,.42);
  assert.equal(mesh.material[0].emissiveIntensity,5.5);
  assert.equal(mesh.material[2].emissiveIntensity,2.45);
  assert.equal(mesh.material[3],sources[3]);
  assert.ok(sources.every(m=>m.emissiveIntensity===1));
  fx.dispose();
  assert.equal(mesh.material,sources);
});

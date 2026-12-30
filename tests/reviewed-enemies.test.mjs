import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {ENEMY_ART_VERSION} from '../game/release.js';
import {currentFactionData} from '../game/core/current-data.js';
import {neededEnemyModelKeys} from '../game/render/enemy-model-loader.js';
import {enemyFigure,installEnemyTemplate,disposeEnemyFigure} from '../game/render/enemy-assets.js';
import {animateEnemyMotion} from '../game/render/enemy-motion.js';
import {beginDeath,animateDeath} from '../game/render/battle-animation.js';

const manifest=JSON.parse(fs.readFileSync('public/assets/geometric/reviewed-enemies.json'));
test('all factions request the same reviewed campaign rigs, including the final boss variants',()=>{
  assert.equal(manifest.revision,ENEMY_ART_VERSION);
  const ids=new Set(manifest.entries.map(e=>e.id));
  assert.equal(ids.size,56);
  for(const faction of ['crown','forge','grove']){
    const data=currentFactionData(faction),keys=new Set();
    for(let round=1;round<=50;round++){
      const game={data,round,phase:'building',combat:{enemies:[],spawnQueue:[]}};
      for(const key of neededEnemyModelKeys(game))keys.add(key);
    }
    assert.deepEqual(keys,ids,faction);
  }
});

function pose(root){
  const values=[];
  root.updateMatrixWorld(true);
  root.traverse(node=>values.push(...node.matrixWorld.elements));
  assert.ok(values.every(Number.isFinite));
  return values;
}

test('review hash, private movement, pause, independent deaths and landing for each packed enemy',async t=>{
  // Node has no image decoder. Exercise actual geometry, skins and tracks.
  globalThis.self=globalThis;
  globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
  t.after(()=>{delete globalThis.self;delete globalThis.createImageBitmap;});
  const loader=new GLTFLoader(),data=currentFactionData('crown');
  for(const entry of manifest.entries){
    const {id,packedFile,sha256}=entry;
    const bytes=gunzipSync(fs.readFileSync('public/'+packedFile));
    assert.equal(createHash('sha256').update(bytes).digest('hex'),sha256,id);
    const asset=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
    const game={combat:{enemies:[]}},enemyTemplates=new Map();
    installEnemyTemplate({game,enemyTemplates,updateCampPreview(){}},entry,asset.scene,asset.animations);
    const type=id.split('-')[0],enemy={...data.enemies[type],type,id:1,visualAsset:id};
    const a=enemyFigure(enemy,enemyTemplates),b=enemyFigure(enemy,enemyTemplates);
    assert.equal(a.userData.assetKey,id);
    const other=pose(b);
    animateEnemyMotion(a,enemy,0);
    const first=pose(a);
    animateEnemyMotion(a,enemy,.27);
    const second=pose(a);
    assert.notDeepEqual(first,second,id);
    animateEnemyMotion(a,enemy,.27);
    assert.deepEqual(pose(a),second,id);
    a.position.y=enemy.flying?.8:0;
    beginDeath(a,enemy);
    assert.equal(a.userData.death.kind,'reviewed-enemy');
    animateDeath(a,.3);
    const falling=pose(a);
    animateDeath(a,10);
    assert.ok(a.userData.death.settled,id);
    assert.equal(a.position.y,0);
    assert.notDeepEqual(falling,pose(a),id);
    disposeEnemyFigure(a);
    assert.deepEqual(pose(b),other,id);
    disposeEnemyFigure(b);
  }
});

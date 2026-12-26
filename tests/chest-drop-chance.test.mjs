import test from 'node:test';
import assert from 'node:assert/strict';
import {ARTIFACT_CATALOG as C,ARTIFACTS,rollArtifactChest} from '../game/core/artifacts.js';
import {CommanderVault} from '../ui/commander-vault.js';
import {homeMenuMarkup} from '../ui/home-menu.js';
import {PlayerClient} from '../game/player-client.js';
import {RunStore} from '../game/run-store.js';
import {IDBFactory} from 'fake-indexeddb';

test('chests always grant Dust and use the advertised 50–90 percent base artifact chance',()=>{
 assert.ok(C.chests.every(c=>c.draws===1));
 assert.deepEqual(C.chests.map(c=>c.artifactChance),[50,60,70,80,90]);
 assert.deepEqual(C.chests.map(c=>c.noArtifactDust),[10,20,30,40,50]);
 for(const chest of C.chests){let drops=0,misses=0;for(let seed=0;seed<4000;seed++){
  const r=rollArtifactChest({},chest.tier,seed);assert.ok(r.dustGained>=chest.baseDust);assert.equal(r.dust,r.dustGained);assert.equal(r.baseDust,chest.baseDust);
  if(r.items.length){drops++;assert.equal(r.items.length,chest.draws);assert.ok(r.items.every(i=>chest.weights[ARTIFACTS[i.id].rarity]>0));assert.equal(r.dustGained,chest.baseDust);}else{misses++;assert.deepEqual(r.owned,[]);assert.equal(r.dustGained,chest.noArtifactDust);}
 }assert.ok(misses>0);assert.ok(Math.abs(drops/40-chest.artifactChance)<3,`${chest.name}: observed ${drops/40}%`);}
});

test('the rarity guarantee honors tier-specific opening and successful-drop counters',()=>{
 for(const chest of C.chests)for(let seed=0;seed<30;seed++){
  const r=rollArtifactChest({pity:{_rules:C.pityRulesVersion,[chest.tier]:chest.pityEvery-1}},chest.tier,seed);
  if(chest.tier===5&&!r.items.length){assert.equal(r.pity[5],chest.pityEvery-1);continue;}
  assert.equal(r.items.length,chest.draws);assert.ok(r.items.some(i=>C.rarities.findIndex(v=>v.id===ARTIFACTS[i.id].rarity)>=C.rarities.findIndex(v=>v.id===chest.pityRarity)));assert.equal(r.pity[chest.tier],0);
 }
});

test('Dust-only rewards have their own honest reward card and no artifact equip action',()=>{
 const v=new CommanderVault({player:{online:true,profile:{artifacts:{owned:[],equipment:{},counts:[],pity:{},dust:8}}},render(){},status(){}});
 const html=v.rewards({action:'open',tier:1,baseDust:2,dustGained:10,items:[]});assert.match(html,/vault-dust-reward/);assert.match(html,/\+10 Relic Dust/);assert.match(html,/No artifact this time/);assert.doesNotMatch(html,/data-vault-action="equip"/);
 for(const chest of C.chests){
  v.chestTier=chest.tier;const page=v.chests();
  assert.ok(page.includes(`${chest.artifactChance}% chance for one artifact`));
  assert.doesNotMatch(page,/dust only/i);
  for(const [rarity,weight] of Object.entries(chest.weights))assert.ok(page.includes(`<div class="rarity-${rarity}"><dt>${rarity[0].toUpperCase()+rarity.slice(1)}</dt><dd>${weight}%</dd>`));
 }
});

test('an unverified terminal save shows the result and cannot resume its still-playing cloud snapshot',async()=>{
 const store=new RunStore({indexedDB:new IDBFactory()}),owner='finished-owner',id=crypto.randomUUID();
 try{await store.put(owner,{revision:0,meta:{runId:id,accountId:owner,progressionEpoch:'initial',phase:'lost',round:11},snapshot:{},sync:{sequence:0,nextSequence:1}},[{runId:id,accountId:owner,sequence:0,batchId:crypto.randomUUID(),commands:[]}]);
  const p=new PlayerClient({store,fetcher:async()=>Response.json({run:{id,outcome:'playing',sequence:0}})});p.user={id:owner};
  assert.equal(await p.continuation(),null);assert.ok(await store.batch(id,1));assert.ok(await store.get(owner));
  const markup=homeMenuMarkup({player:p,saved:await store.get(owner)});assert.doesNotMatch(markup,/data-menu="continue"/);assert.match(markup,/Last defense[\s\S]*Defeat · Wave 11[\s\S]*Account rewards are syncing/);
 }finally{store.close();}
});

test('the ended battle identifies pending chest tiers after returning to the menu',()=>{
 const player={online:true,lastBattle:{runId:'saved-defense',bossLoot:[{spawnId:10,bossId:'host_10',wave:10},{spawnId:20,bossId:'host_20',wave:20}]},
  profile:{artifacts:{owned:[],equipment:{},counts:[{tier:1,status:'ready',count:1}],pity:{},dust:0,confirmedBosses:{runId:'saved-defense',ids:[10]}}}};
 const vault=new CommanderVault({player,render(){},status(){}});
 const markup=vault.chests();
 assert.match(markup,/Gatebreaker Chest, 1 ready to open/);
 assert.match(markup,/Bone Patriarch Chest, 0 ready to open, 1 awaiting verification/);
});

test('gem odds identify the next eligible chest by source, including mixed-origin tiers',()=>{
 const player={online:true,profile:{artifacts:{equipment:{},owned:[],counts:[{tier:4,status:'ready',count:2}],chests:[],pity:{},dust:0}}};
 const vault=new CommanderVault({player,render(){},status(){}});vault.chestTier=4;
 const queue=player.profile.artifacts.chests;
 queue.push({tier:4,status:'ready',bossId:'host_40',wave:40},{tier:4,status:'ready',bossId:'host_40',wave:60});
 assert.match(vault.chests(),/Next chest: 0% gem chance/);
 queue.shift();assert.match(vault.chests(),/Next chest: guaranteed gem · 50% Aquamarine, 50% Emerald/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {currentFactionData} from '../game/core/current-data.js';
import {Game} from '../game/core/game.js';
import {towerStats} from '../game/core/math.js';
import {factionPrimaryBonuses} from '../game/core/faction-combat.js';
import {fr002Impact,updateFr002Tower,applyCanonicalControlContact} from '../game/core/fr002-combat.js';
import {skyHuntSlow} from '../game/core/sky-hunt.js';

function setup(faction='forge',balanceVersion=2){
 const data=currentFactionData(faction,{balanceVersion}),game=new Game(data,{seed:7}),c=game.combat;
 game.phase='ready';game.startCombat();
 const enemy=()=>Object.assign(c.spawn('host_1'),{x:10,z:10,hp:1e6,maxHp:1e6,armor:0});
 function tower(family,tier=1){
  const t={family,tier,id:game.nextId++,x:9,z:10,state:'active',cooldown:0,kills:0};
  game.towers.push(t);return t;
 }
 return {game,data,c,enemy,tower};
}
test('FR013 Poison and Burn retain strongest remaining damage and expire independently',()=>{
 const {c,enemy,tower}=setup(),e=enemy(),t=tower('dw_runesmith');
 for(const dps of [10,20,30,40,1])c.applyEffects(e,{poisonDps:dps,burnDps:dps},t);
 assert.deepEqual(e.statuses.poison.applications.map(a=>a.dps),[10,20,30,40]);
 assert.deepEqual(e.statuses.burn.applications.map(a=>a.dps),[20,30,40]);
 e.statuses.poison.applications[3].time=.1;
 c.applyEffects(e,{poisonDps:2},t);
 assert.deepEqual(e.statuses.poison.applications.map(a=>a.dps),[10,20,30,2]);
 e.statuses.burn.applications[0].time=.5;
 c.updatePoison(e,e.statuses.burn,1,'burn');
 assert.equal(e.hp,1e6-80);
 assert.equal(e.statuses.burn.applications.length,2);
});
test('FR013 physical coverage permits scaled Slow, Sky Hunt and 65% boss control',()=>{
 const {c,enemy,tower,data,game}=setup(),e=Object.assign(enemy(),{physicalImmune:true,boss:true,flying:true});
 const t=tower('dw_runesmith',6),s={abilities:[{familyId:'freeze',chancePercent:100,duration:2}]};
 c.applyEffects(e,{slow:.6},t);
 assert.equal(e.statuses.slow.amount,.3);
 applyCanonicalControlContact(c,t,e,s);assert.ok(!e.statuses.freeze);
 const sky=towerStats(tower('dw_highthane'),data);
 assert.equal(skyHuntSlow(sky,t,e,{data,towers:game.towers}),.375);
 tower('dw_tunnelsapper');
 applyCanonicalControlContact(c,t,e,s);assert.equal(e.statuses.freeze.time,.65);
 assert.equal(e.factionControlRecovery,c.elapsed+2.65);
});
test('FR013 magic immunity is applied once to transmitted statuses and remains absolute outside the aura',()=>{
 const {c,enemy,tower}=setup('grove'),t=tower('el_sealweaver',6);
 const e=Object.assign(enemy(),{magicImmune:true,flying:true});
 c.applyEffects(e,{poisonDps:40,burnDps:20,healingBlockDuration:3},t);
 assert.equal(e.statuses.healBlock.time,1.5);
 assert.equal(e.statuses.poison.dps,20);
 c.updatePoison(e,e.statuses.burn,1,'burn');
 assert.equal(e.hp,1e6-10);
 t.x=30;assert.equal(c.statusTransmission(e,'poison'),0);
});
test('FR013 cone and weapon clocks follow haste and dread, including flying targets',()=>{
 for(const rate of [.5,1.5]){
  const {c,enemy,tower,data}=setup(),e=Object.assign(enemy(),{flying:true}),t=tower('dw_steamharpooner');
  const s=towerStats(t,data);
  updateFr002Tower(c,t,s,.1,rate);
  assert.equal(e.hp,1e6-2250*.1*rate);
  const w=tower('dw_musketeer'),p=towerStats(w,data);
  w.weaponCycleState={remaining:0,waitRemaining:2,start:0};
  updateFr002Tower(c,w,p,.2,rate);
  assert.equal(w.weaponCycleState.waitRemaining,2-.2*rate);
 }
});
test('FR013 first projectile splashes other direct targets, with no second splash',()=>{
 const {c,tower,enemy}=setup(),a=enemy(),b=enemy(),source=tower('dw_ironstorm');
 const stats={damage:100,type:'physical',abilities:[{familyId:'splash',damageType:'profile',damagePercent:60,radius:2.5}]};
 for(const target of [a,b])fr002Impact(c,{source,target,stats,firstPrimary:a===target,directTargets:[a,b]});
 assert.equal(a.hp,1e6-100);assert.equal(b.hp,1e6-160);
});
test('FR013 spread and diagonal formation are defined on live profiles',()=>{
 const {tower,game,data}=setup(),t=tower('dw_ironstorm'),s=towerStats(t,data);
 const b=s.abilities.find(a=>a.familyId==='bonded-formation');
 const other=tower(b.partnerIds.find(k=>k!==t.family));other.x++;other.z++;
 assert.equal(factionPrimaryBonuses(s,t,game.towers).damage,s.damage*1.25);
 for(const [family,effect] of [['dw_runesmith','shred'],['el_drow_blade','regenReduction'],['el_drow_cinder','shred']]){
  for(let tier=1;tier<=6;tier++)assert.equal(towerStats({family,tier},family.startsWith('dw')?data:currentFactionData('grove')).spreadEffect,effect);
 }
});

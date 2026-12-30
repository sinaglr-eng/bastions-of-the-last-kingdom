import test from 'node:test';
import assert from 'node:assert/strict';
import {currentFactionData} from '../game/core/current-data.js';
import {towerStats} from '../game/core/math.js';

// Explicit specializations in the signed-off tables take precedence over
// the generic inheritance check. Any additional loss needs a new review.
const approvedDifferences=[
  'stormcitadel/royalarsenal/multishot','kingsrangerguard/elvenking/armor-reduction',
  'stonewarden/emeraldgolem/range','kingsreach/emeraldgolem/range',
  'kingsreach/emeraldgolem/armor-reduction','stonewarden/griffinbomber/range',
  'starfall/archangel/range','starfall/archangel/lightning',
  'dw_grapeshotcart/dw_ironstorm/slow','dw_grapeshotcart/dw_ironstorm/splash'
];
test('FR013 all 114 recipes are unique, acyclic, cover all ranks and retain the approved profiles',()=>{
 const differences=[];
 for(const id of ['crown','forge','grove']){
  const data=currentFactionData(id),profiles=new Map(),outputs=new Map(),recipes=new Map(),keys=new Set();
  for(const [family,t] of Object.entries(data.towers)){
   for(let tier=1;tier<=(t.advanced?1:6);tier++){
    const s=towerStats({family,tier},data),key=family+':'+tier;
    profiles.set(key,s);
    if(!t.advanced)outputs.set(key,0);
    if(s.continuousAttack){
     const cone=s.abilities.find(a=>a.familyId==='flame-cone');
     assert.equal(cone.dps,s.continuousAttack.dps);
     assert.equal(s.continuousAttack.targeting,'ground-and-air');
     assert.ok(!s.groundOnly);
    }
   }
  }
  assert.equal(profiles.size,86);
  for(const r of data.recipes){
   const parts=r.ingredients.map(i=>i.family+':'+i.tier).sort();
   assert.equal(parts.length,3);
   keys.add(parts.join('/'));
   recipes.set(r.id+':1',parts);
   const child=profiles.get(r.id+':1');
   for(const p of parts){
    const parent=profiles.get(p);
    assert.ok(parent,p);
    if(outputs.has(p)){outputs.set(p,outputs.get(p)+1);continue;}
    const edge=p.split(':')[0]+'/'+r.id+'/';
    if(parent.range>child.range)differences.push(edge+'range');
    for(const a of parent.abilities)if(!child.abilities.some(b=>b.familyId===a.familyId&&b.level>=a.level))differences.push(edge+a.familyId);
   }
  }
  assert.equal(keys.size,38);
  assert.equal(recipes.size,38);
  assert.equal(outputs.size,48);
  for(const count of outputs.values())assert.ok(count>0&&count<=3);
  function visit(key,path=[]){
   assert.ok(!path.includes(key),key);
   for(const p of recipes.get(key)||[])visit(p,[...path,key]);
  }
  for(const key of recipes.keys())visit(key);
 }
 assert.deepEqual(differences.sort(),approvedDifferences.sort());
});

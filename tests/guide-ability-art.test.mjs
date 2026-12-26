import test from 'node:test';
import assert from 'node:assert/strict';
import {currentFactionData} from '../game/core/current-data.js';
import {readTowerStats} from '../game/core/math.js';
import {abilityIcon,abilityHue} from '../ui/guide-ability-art.js';

test('every named ability in the three faction catalogs has identifiable artwork across its ranks',()=>{
  const illustrations=new Map(),hues=new Map();
  for(const faction of ['crown','forge','grove']){
    const data=currentFactionData(faction);
    for(const family of Object.keys(data.towers)){
      for(let tier=1;tier<=6;tier++){
        for(const ability of readTowerStats({family,tier},data).abilities||[]){
          const art=abilityIcon(ability);
          assert.doesNotMatch(art,/scroll\.webp/,ability.name);
          if(illustrations.has(ability.name))assert.equal(art,illustrations.get(ability.name),ability.name);
          illustrations.set(ability.name,art);
          if(hues.has(ability.name))assert.equal(abilityHue(ability),hues.get(ability.name),ability.name);
          hues.set(ability.name,abilityHue(ability));
        }
      }
    }
  }
  assert.equal(new Set(illustrations.values()).size,illustrations.size);
  assert.equal(new Set(hues.values()).size,hues.size);
});

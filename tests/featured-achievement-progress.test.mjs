import test from 'node:test';
import assert from 'node:assert/strict';
import {achievementCatalog} from '../game/core/achievements.js';
import {currentFactionData} from '../game/core/current-data.js';
import {achievementsView} from '../ui/war-table-view.js';

test('featured achievement shows attained and missing progress for the selected objective',()=>{
 const profile={seasonalKills:{total:46},progress:{crown:{highestWave:17},forge:{highestWave:45}},grants:[],eligible:[]};
 const view=(id,extra={})=>achievementsView({profile:{...profile,...extra}},{focusId:id,selectedId:id}).split('class="rc-claim-ledger"')[0];
 assert.match(view('kills:global:100'),/46 \/ 100 enemies defeated[\s\S]*54 remaining/);
 assert.match(view('campaign:crown'),/17 \/ 50 waves cleared[\s\S]*33 remaining/);
 assert.match(view('campaign:forge'),/45 \/ 50 waves cleared[\s\S]*5 remaining/);
 const set=achievementCatalog(currentFactionData('crown')).find(a=>a.kind==='set');
 const partial=view(set.id,{artifacts:{owned:[set.requiredPieces[0]]}});
 assert.match(partial,new RegExp('1 / '+set.target+' set pieces collected'));
 assert.equal((partial.match(/>Completed<\/small>/g)||[]).length,1);
 assert.equal((partial.match(/>Still needed<\/small>/g)||[]).length,set.target-1);
 const earned=view(set.id,{eligible:[set],artifacts:{owned:[]}});
 assert.match(earned,/Ready to claim/);
 assert.equal((earned.match(/>Completed<\/small>/g)||[]).length,set.target);
});

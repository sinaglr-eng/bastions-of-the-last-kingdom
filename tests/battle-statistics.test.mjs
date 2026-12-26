import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../game/core/game.js';
import {currentFactionData} from '../game/core/current-data.js';
import {RunStatistics,localReportSnapshot,restoreLocalReport} from '../game/core/run-statistics.js';
import {wavePerformance} from '../ui/battle-statistics.js';
import {serializeRun,restoreRun} from '../game/core/run-state.js';
const data=currentFactionData('crown');

test('local wave reports preserve measured damage, kills and prior waves across a mid-wave save',()=>{
 const game=new Game(data,{seed:7}),tracker=new RunStatistics(game);
 for(let i=0;i<5;i++)game.place(10+i,10);game.keep();game.startCombat();
 const defender=game.selection,enemy=game.combat.spawn(game.wave.groups[0].type);
 const hp=enemy.hp;game.combat.elapsed=4;
 game.combat.damage(enemy,hp*100,'holy',{},defender);
 const saves=structuredClone(localReportSnapshot(game));
 const restored=restoreRun(data,serializeRun(game));restoreLocalReport(restored,saves);
 const continued=new RunStatistics(restored);
 const [row]=wavePerformance(continued.current,4);
 assert.equal(continued.current.kills,1);assert.equal(row.kills,1);assert.equal(row.damage,hp);
 assert.equal(row.perHit,hp);assert.equal(row.dps,hp/4);
 restored.completeWave();assert.equal(continued.waves.length,1);assert.equal(continued.current,null);
 const wave={towers:[{id:1,damage:100,hits:10,kills:0},{id:2,damage:30,hits:1,kills:1},{id:3,damage:0,hits:0,kills:0}]};
 assert.deepEqual(wavePerformance(wave,10,'perHit').map(r=>r.id),[2,1,3]);
 assert.deepEqual(wavePerformance(wave,10,'damage',true).map(r=>r.id),[3,2,1]);
 assert.equal(wavePerformance(wave,0)[0].dps,0);
 tracker.dispose();continued.dispose();
});

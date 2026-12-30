import test from 'node:test';
import assert from 'node:assert/strict';
import {currentFactionData} from '../game/core/current-data.js';
import {Game} from '../game/core/game.js';
import {serializeRun} from '../game/core/run-state.js';
import {replayCommands} from '../game/core/run-journal.js';
import {restoreVerifiedRun} from '../backend/verified-run-state.js';
import {readRunCheckpoint} from '../backend/run-checkpoint.js';

for(const version of [undefined,1,2])test('Replay and checkpoint preserve balance '+version,()=>{
 const current=currentFactionData('forge');
 assert.equal(current.balanceVersion,2);
 const game=new Game(version===2?current:currentFactionData('forge',{balanceVersion:1}),{seed:883,runId:'test',accountId:'user'});
 const snapshot=serializeRun(game);
 if(!version)delete snapshot.balanceVersion;
 const run={id:'test',user_id:'user',seed:883,faction_id:'forge',ruleset:snapshot.ruleset,highest_wave:0,loadout_json:'{}',snapshot_json:JSON.stringify(snapshot)};
 const restored=restoreVerifiedRun(current,run);
 assert.equal(!!restored.data.fr013,version===2);
 assert.equal(restored.data.towers.dw_shieldguard.levels[0].damage,version===2?23.4:27);
 assert.ok(game.place(8,8));
 replayCommands(restored,game.journal);
 assert.equal(restored.towers.length,1);
 const result=serializeRun(restored);
 assert.equal(result.balanceVersion,version??1);
 readRunCheckpoint(run,result);
 assert.throws(()=>readRunCheckpoint(run,{...result,balanceVersion:version===2?1:2}),/does not match/);
});

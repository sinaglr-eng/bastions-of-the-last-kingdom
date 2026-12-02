import {BOSS_TYPES,RunProgress} from '../game/core/achievements.js';
import {currentFactionData} from '../game/core/current-data.js';
import {eligibleChampion} from '../game/core/account-progression.js';

export const CHECKPOINT_PROTOCOL=1;
const stateError=(message,status=400)=>{throw Object.assign(Error(message),{status});};
const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const object=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const equalKeys=(a,b)=>object(a)&&object(b)&&Object.keys(a).length===Object.keys(b).length&&Object.entries(a).every(([k,v])=>Object.hasOwn(b,k)&&b[k]===v);
const phaseSet=new Set(['build','select','ready','combat','reward','lost','won']);
const bossForWave=wave=>wave<=50?('host_'+wave):null;

// Read only the small saved-result projection: never restore a combat engine
// or execute commands on data provided by a client checkpoint.
export function readRunCheckpoint(run,snapshot,{recover=false}={}){
 const trusted=JSON.parse(run.snapshot_json),previous=JSON.parse(run.progress_json||'{}');
 if(!object(snapshot)||snapshot.schema!==1||snapshot.factionId!==run.faction_id||
    snapshot.ruleset!==trusted.ruleset||snapshot.seed!==run.seed||snapshot.mode!==trusted.mode||
    snapshot.artifactVersion!==trusted.artifactVersion||!equalKeys(snapshot.loadout,trusted.loadout)||
    !equalKeys(snapshot.artifactEquipment,trusted.artifactEquipment))
  stateError('Checkpoint does not match the saved defense.');
 const nodes=snapshot.graph?.nodes;
 if(!Array.isArray(nodes)||nodes.length>25000)stateError('Invalid checkpoint graph.');
 const ref=(key,type)=>integer(key?.r,0,nodes.length-1)&&nodes[key.r]?.type===type?nodes[key.r].value:null;
 const root=ref(snapshot.graph.root,'object'),g=ref(root?.game,'object'),p=ref(root?.progress,'object');
 if(!object(g)||!object(p)||g.runId!==run.id||g.accountId!==run.user_id||g.developerMode||
    !phaseSet.has(g.phase)||!integer(g.round,1,10000)||!integer(p.highestWave,run.highest_wave,g.round)||
    p.highestWave<g.round-1||g.completedWaves!==p.highestWave)
  stateError('Checkpoint cannot advance this defense.');
 const outcome=['lost','won'].includes(g.phase)?g.phase:'playing';
 if(recover&&outcome==='playing')stateError('Recovery requires a finished local defense.');
 const terminal=outcome!=='playing';
 if(outcome==='won'&&p.highestWave<50)stateError('Victory requires clearing the campaign.');
 if(typeof g.scoreExact!=='string'||!/^(0|[1-9]\d{0,31})$/.test(g.scoreExact)||
    BigInt(g.scoreExact)<BigInt(run.score_text||'0'))
  stateError('Checkpoint score is invalid.');
 const {highestWave:waves}=p;
 const loot=ref(ref(g.artifactState,'object')?.loot,'object')||{};
 if(!object(loot)||Object.keys(loot).length>Math.floor(g.round/10))stateError('Checkpoint has too many boss rewards.');
 const waveIds=new Set(),bossIds=new Set(),spawnIds=new Set(),kills=[];
 for(const raw of Object.values(loot)){
  const k=ref(raw,'object');
  if(!k||!integer(k.spawnId,1,10000000)||!integer(k.wave,10,g.round)||k.wave%10||
     !BOSS_TYPES.includes(k.bossId)||(bossForWave(k.wave)&&bossForWave(k.wave)!==k.bossId)||
     waveIds.has(k.wave)||spawnIds.has(k.spawnId))stateError('Invalid boss checkpoint.');
  waveIds.add(k.wave);bossIds.add(k.bossId);spawnIds.add(k.spawnId);
  kills.push({spawnId:k.spawnId,bossId:k.bossId,wave:k.wave});
 }
 if(!integer(p.kills,kills.length,g.round*100)||p.bossKills!==kills.length||
    !integer(p.streak,0,waves)||!integer(p.streakBest,p.streak,waves)||
    (waves>=50)!==(p.campaign===true)||p.kills<(previous.kills||0)||
    kills.length<(previous.bossKills||0))
  stateError('Checkpoint progression is inconsistent.');
 const maxScore=BigInt(g.round)*(BigInt(p.kills-kills.length)*10n+BigInt(kills.length)*500n+BigInt(waves)*300n);
 if(BigInt(g.scoreExact)>maxScore)stateError('Checkpoint score exceeds the result bounds.');
 const data=currentFactionData(run.faction_id),champions=ref(p.champions,'set');
 if(!Array.isArray(champions)||new Set(champions).size!==champions.length||
    champions.some(id=>typeof id!=='string'||!Object.hasOwn(data.towers,id)||!eligibleChampion(data.towers[id])))
  stateError('Checkpoint champions are invalid.');
 const game={data,factionId:run.faction_id,phase:g.phase,developerMode:false,completedWaves:waves,on(){}};
 const progress=new RunProgress(game);
 const bossWaves={};
 for(const k of kills)bossWaves[k.bossId]=Math.min(bossWaves[k.bossId]??k.wave,k.wave);
 Object.assign(progress,{champions:new Set(champions),bosses:bossIds,bossWaves,
  highestWave:waves,mythic:p.mythic===true,campaign:p.campaign===true,streak:p.streak,
  streakBest:p.streakBest,kills:p.kills,bossKills:kills.length});
 const summary={confirmationProtocol:CHECKPOINT_PROTOCOL,kills:p.kills,bossKills:kills.length,
  bosses:[...bossIds],bossWaves,campaignBossKills:kills.filter(k=>k.wave<=50).length,startedRound:g.round,
  progressionEpoch:g.progressionEpoch||'initial',highestWave:waves,streak:p.streak,streakBest:p.streakBest,
  campaign:progress.campaign,champions};
 return {snapshot,game,progress,summary,outcome,terminal,waves,score:g.scoreExact,kills};
}

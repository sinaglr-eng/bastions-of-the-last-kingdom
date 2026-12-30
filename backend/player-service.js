import {CHECKPOINT_PROTOCOL,readRunCheckpoint} from './run-checkpoint.js';
import {ARTIFACT_CATALOG,ARTIFACT_VERSION} from '../game/core/artifacts.js';
import {setAchievementById} from '../game/core/set-achievements.js';
import {artifactProfile,artifactMutation,artifactRewardStatements,unlockArtifactChests} from './artifact-store.js';
import {hallRecords,seasonalHall} from './hall.js';
import {authenticatedPlayer,playerAuth} from './auth.js';
import {currentFactionData,FR010_RULESET} from '../game/core/current-data.js';
import {Game} from '../game/core/game.js';
import {serializeRun} from '../game/core/run-state.js';
import {replayCommands} from '../game/core/run-journal.js';
import {restoreVerifiedRun} from './verified-run-state.js';
import {COMMANDER_RULES_VERSION,GENERAL_SKILLS,SKILL_COSTS,generalLoadout} from '../game/core/general.js';
import {validId} from './validation.js';
import {playerName} from './validation.js';
import {authCapabilities} from './social-auth.js';
import {ensureProgressionReset,currentRunEpoch} from './progression-reset.js';
import {activeAchievement,accountProgression,settleRunExperience} from './account-progression.js';
import {eligibleChampion,skillGate,accountRank,newlyAvailableSkills,canonicalAchievementId} from '../game/core/account-progression.js';
import {BOSS_TYPES,commanderMasteryAchievements} from '../game/core/achievements.js';
import {mergeAchievementRows,reconcileAchievementEntitlements} from './achievement-entitlements.js';
import {factionCollectionAchievements} from '../game/core/faction-achievements.js';
import {currentSeason,FIRST_SEASON,seasonWindow} from '../game/core/seasons.js';
import {killMilestone} from '../game/core/kill-milestones.js';
import {advanceAchievementSeason,seasonAlbumProgress,seasonalRunTracker,seasonalRunSummary} from './achievement-seasons.js';
import {replaySlice,sameBalanceVersion} from './replay-work.js';

const json=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const fail=(message,status=400)=>{throw Object.assign(new Error(message),{status});};
const digest=async text=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)))].map(n=>n.toString(16).padStart(2,'0')).join('');
async function readBody(request){
 if(!request.headers.get('Content-Type')?.startsWith('application/json'))fail('Send JSON.');
 const reader=request.body?.getReader();if(!reader)fail('Missing request body.');let size=0,text='';const decoder=new TextDecoder();for(;;){const{done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>500000){await reader.cancel();fail('Request too large.',413);}text+=decoder.decode(value,{stream:true});}try{return JSON.parse(text+decoder.decode());}catch{fail('Invalid JSON.');}
}
async function ensureProfile(db,id){await db.prepare('INSERT OR IGNORE INTO fr010_profiles (user_id) VALUES (?)').bind(id).run();}
async function profile(db,id,attempt=0,{reconcile=false}={}){
 const reset=await ensureProgressionReset(db);
 await ensureProfile(db,id);
 let progression=await accountProgression(db,id);
 const season=await advanceAchievementSeason(db,id),start=Math.max(reset.resetAt,seasonWindow(season).start);
 if(season>FIRST_SEASON)progression=await accountProgression(db,id);
 // Historical reconciliation belongs to explicit account refreshes, never the
 // hot command/claim path, where authoritative replay already records grants.
 if(reconcile&&await reconcileAchievementEntitlements(db,id,{...reset,resetAt:start,achievementSeason:season}))progression=await accountProgression(db,id);
 const row=await db.prepare(`SELECT p.*, l.detail AS season_reset FROM fr010_profiles p
  LEFT JOIN fr010_ledger l ON l.user_id=p.user_id AND l.entry_id=? AND l.kind='season'
  WHERE p.user_id=?`).bind('achievement-season:'+season,id).first();
 const grants=mergeAchievementRows((await db.prepare('SELECT achievement_id AS id, faction_id AS factionId, reward, created_at AS createdAt FROM fr010_grants WHERE user_id = ? ORDER BY created_at, achievement_id').bind(id).all()).results);
 const rawEligible=(await db.prepare('SELECT achievement_id AS id, faction_id AS factionId, reward, verified_at AS verifiedAt, run_id AS runId FROM fr010_eligible WHERE user_id = ? ORDER BY verified_at, achievement_id').bind(id).all()).results;
 const album=await seasonAlbumProgress(db,id,season,start,grants);
 const owned=new Set(grants.map(g=>g.id)),eligible=mergeAchievementRows(rawEligible).flatMap(g=>{
  const definition=owned.has(g.id)?null:activeAchievement(g.id);
  return definition?[{...g,reward:definition.reward,xp:definition.xp}]:[];
 });
 const milestone=killMilestone(album.seasonalKills.nextTarget);
 if(milestone&&album.seasonalKills.total>=milestone.target)eligible.push(milestone);
 const skills=JSON.parse(row.skills_json);
 let seasonalSkillRanks=skills;
 if(season>FIRST_SEASON){
  const purchases=(await db.prepare("SELECT DISTINCT json_extract(detail,'$.skill') AS skill FROM fr010_ledger WHERE user_id=? AND kind='purchase' AND created_at>=?").bind(id,start).all()).results;
  seasonalSkillRanks=Object.fromEntries(purchases.map(({skill})=>[skill,skills[skill]||0]));
 }
 const current=await db.prepare('SELECT revision FROM fr010_profiles WHERE user_id=?').bind(id).first();if(current.revision!==progression.revision||row.revision!==progression.revision){if(attempt>=7)fail('Profile is busy. Please retry.',409);return profile(db,id,attempt+1,{reconcile});}
 return {artifacts:await artifactProfile(db,id),...progression,...album,achievementSeason:season,seasonReset:row.season_reset?JSON.parse(row.season_reset):null,seasonalSkillRanks,progressionEpoch:reset.epoch,progressionResetAt:reset.resetAt,revision:row.revision,balance:row.balance,skills,equipped:JSON.parse(row.equipped_json),grants,eligible};
}
async function ownRun(db,id,user){if(!validId(id))fail('Invalid run.');const run=await db.prepare('SELECT * FROM fr010_runs WHERE id = ? AND user_id = ?').bind(id,user).first();if(!run)fail('Run not found.',404);return run;}
const publicRun=row=>({id:row.id,sequence:row.sequence,lastBatch:row.last_batch,factionId:row.faction_id,ruleset:row.ruleset,outcome:row.outcome,snapshot:JSON.parse(row.snapshot_json),updatedAt:row.updated_at,round:row.highest_wave+1});

async function walletMutation(db,user,b,kind){
 if(!validId(b.requestId)||!Number.isSafeInteger(b.revision))fail('Invalid wallet request.');
 const key='request:'+b.requestId,detail=JSON.stringify({kind,skill:b.skill??null,equipped:b.equipped??null});
 const prior=await db.prepare('SELECT kind, detail FROM fr010_ledger WHERE user_id = ? AND entry_id = ?').bind(user,key).first();
 if(prior){if(prior.kind!==kind||prior.detail!==detail)fail('Request identity cannot change.',409);return profile(db,user);}
 const p=await profile(db,user);if(p.revision!==b.revision)fail('Profile changed. Refresh before trying again.',409);
 let amount=0,skills={...p.skills},equipped=[...p.equipped];
 if(kind==='purchase'){
  if(!Object.hasOwn(GENERAL_SKILLS,b.skill))fail('Unknown skill.');const level=skills[b.skill]||0;if(level>=3)fail('This skill is fully upgraded.');const gate=skillGate(b.skill,level+1,p);if(!gate.allowed)fail(`Requires ${gate.rank.name} · Level ${gate.required}.`);amount=-SKILL_COSTS[level];if(p.balance+amount<0)fail('Not enough medals.');skills[b.skill]=level+1;
 }else if(kind==='reset'){
  const row=await db.prepare("SELECT COALESCE(-SUM(amount),0) AS spent FROM fr010_ledger WHERE user_id = ? AND kind IN ('purchase','reset')").bind(user).first();amount=row.spent;skills={};equipped=[];
 }else if(kind==='equip'){try{generalLoadout(skills,b.equipped);}catch(error){fail(error.message);}for(const id of b.equipped)if(!skillGate(id,skills[id],p).allowed)fail('This skill rank requires a higher account level.');equipped=b.equipped;}else fail('Invalid profile action.');
 await db.batch([
  db.prepare("INSERT INTO fr010_ledger (user_id,entry_id,amount,kind,detail,created_at) SELECT ?,?,?,?,?,? WHERE strftime('%Y-%m','now')=? AND EXISTS (SELECT 1 FROM fr010_profiles WHERE user_id = ? AND revision = ?)").bind(user,key,amount,kind,detail,Date.now(),p.achievementSeason,user,p.revision),
  ...commanderMasteryAchievements(kind==='purchase'?{[b.skill]:skills[b.skill]}:{}).map(row=>db.prepare('INSERT OR IGNORE INTO fr010_eligible(user_id,achievement_id,faction_id,reward,verified_at,run_id) SELECT ?,?,NULL,?,?,NULL WHERE EXISTS(SELECT 1 FROM fr010_profiles WHERE user_id=? AND revision=?) AND EXISTS(SELECT 1 FROM fr010_ledger WHERE user_id=? AND entry_id=?) AND NOT EXISTS(SELECT 1 FROM fr010_grants WHERE user_id=? AND achievement_id=?)').bind(user,row.id,row.reward,Date.now(),user,p.revision,user,key,user,row.id)),
  db.prepare('UPDATE fr010_profiles SET balance = balance + ?, skills_json = ?, equipped_json = ?, revision = revision + 1 WHERE user_id = ? AND revision = ? AND EXISTS (SELECT 1 FROM fr010_ledger WHERE user_id = ? AND entry_id = ?)').bind(amount,JSON.stringify(skills),JSON.stringify(equipped),user,p.revision,user,key),
 ]);
 const committed=await db.prepare('SELECT kind FROM fr010_ledger WHERE user_id = ? AND entry_id = ?').bind(user,key).first();if(!committed)fail('Profile changed. Refresh before trying again.',409);return profile(db,user);
}

function earnedGrants(game,existing,progress=game.progress){
 const rows=progress.grants(),ids=new Set([...existing.map(x=>x.id),...rows.map(x=>x.id)]),f=game.factionId;
 const champions=new Set([...ids].filter(x=>x.startsWith(`champion:${f}:`)&&eligibleChampion(game.data.towers[x.split(':').at(-1)])).map(x=>x.split(':').at(-1))),bosses=new Set([...ids].map(canonicalAchievementId).filter(x=>x.startsWith('boss:global:')).map(x=>x.split(':').at(-1)));
 for(const [target,reward]of [[5,2],[15,4],[30,8]])if(champions.size>=target)rows.push({id:`collection:${f}:${target}`,factionId:f,reward});
 for(const row of factionCollectionAchievements(game.data))if(row.requiredChampions.every(id=>champions.has(id)))rows.push({id:row.id,factionId:f,reward:row.reward});
 if(BOSS_TYPES.every(id=>bosses.has(id)))rows.push({id:'boss-collection:global',factionId:null,reward:5});const owned=new Set(existing.map(x=>canonicalAchievementId(x.id)));return rows.map(row=>({...row,id:canonicalAchievementId(row.id)})).filter(x=>!owned.has(x.id));
}
async function claimAchievement(db,user,b){
 // Positive, unique entitlements do not depend on the client's wallet revision.
 // Replay can advance that revision while the player is choosing a reward.
 for(let attempt=0;attempt<6;attempt++)try{return await tryClaimAchievement(db,user,b);}catch(error){if(error.status!==409||!/Profile changed/.test(error.message)||attempt===5)throw error;}
}
async function tryClaimAchievement(db,user,b){
 if(!validId(b.requestId)||!Number.isSafeInteger(b.revision)||typeof b.achievementId!=='string'||b.achievementId.length>200)fail('Invalid claim request.');
 const key='request:'+b.requestId,requested=b.achievementId,detail=canonicalAchievementId(requested);
 const season=currentSeason();
 if((b.achievementSeason??FIRST_SEASON)!==season)fail('A new achievement season has started. Refresh the album.',409);
 const claimSource=id=>(season===FIRST_SEASON?'':season+':')+id;
 const result=async()=>{let receipt=await db.prepare('SELECT detail FROM fr010_ledger WHERE user_id=? AND entry_id=?').bind(user,'xp-claim:'+claimSource(requested)).first();if(!receipt&&requested!==detail)receipt=await db.prepare('SELECT detail FROM fr010_ledger WHERE user_id=? AND entry_id=?').bind(user,'xp-claim:'+claimSource(detail)).first();return {...await profile(db,user),...(receipt?{claimReceipt:JSON.parse(receipt.detail)}:{})};};
 const prior=await db.prepare('SELECT kind,detail,created_at FROM fr010_ledger WHERE user_id=? AND entry_id=?').bind(user,key).first();
 if(prior){if(prior.kind!=='claim'||prior.detail!==requested||(season!==FIRST_SEASON&&currentSeason(prior.created_at)!==season))fail('Request identity cannot change.',409);return result();}
 const p=await profile(db,user);
 if(p.achievementSeason!==season)fail('A new achievement season has started. Refresh the album.',409);
 if(p.grants.some(g=>g.id===detail))return result();
 const definition=activeAchievement(detail);if(!definition)fail('This achievement is no longer available.');const candidate=p.eligible.find(g=>g.id===detail),earned=candidate?{...candidate,reward:definition.reward}:null;if(!earned)fail('This achievement has not been verified.',409);
 const xp=definition.xp,now=Date.now(),claimReceipt={receiptId:'achievement:'+claimSource(detail),achievementSeason:season,status:'confirmed',xpBefore:p.xpTotal,xpAfter:p.xpTotal+definition.xp,amount:definition.xp,levelBefore:accountRank(p.xpTotal).level,levelAfter:accountRank(p.xpTotal+definition.xp).level,newSkills:newlyAvailableSkills(p.xpTotal,p.xpTotal+definition.xp)},guard='EXISTS (SELECT 1 FROM fr010_profiles WHERE user_id=? AND revision=?)',requestGuard='EXISTS (SELECT 1 FROM fr010_ledger WHERE user_id=? AND entry_id=? AND kind=\'claim\')';
 await db.batch([
  db.prepare(`INSERT INTO fr010_ledger(user_id,entry_id,amount,kind,detail,created_at) SELECT ?,?,0,'claim',?,? WHERE ${guard} AND strftime('%Y-%m','now')=? AND NOT EXISTS(SELECT 1 FROM fr010_grants WHERE user_id=? AND achievement_id=?)`).bind(user,key,requested,now,user,p.revision,season,user,detail),
  db.prepare(`INSERT INTO fr010_grants(user_id,achievement_id,faction_id,reward,created_at) SELECT ?,?,?,?,? WHERE ${guard} AND ${requestGuard}`).bind(user,detail,earned.factionId,earned.reward,now,user,p.revision,user,key),
  db.prepare(`INSERT INTO fr010_ledger(user_id,entry_id,amount,kind,detail,created_at) SELECT ?,?,?,'achievement',?,? WHERE ${guard} AND ${requestGuard}`).bind(user,'achievement:'+claimSource(detail),earned.reward,detail,now,user,p.revision,user,key),
  db.prepare(`INSERT OR IGNORE INTO account_xp_ledger(user_id,source_id,amount,created_at) SELECT ?,?,?,? WHERE ${guard} AND ${requestGuard}`).bind(user,'achievement:'+claimSource(detail),xp,now,user,p.revision,user,key),
  db.prepare(`INSERT INTO fr010_ledger(user_id,entry_id,amount,kind,detail,created_at) SELECT ?,?,0,'xp-claim',?,? WHERE ${guard} AND ${requestGuard}`).bind(user,'xp-claim:'+claimSource(detail),JSON.stringify(claimReceipt),now,user,p.revision,user,key),
  db.prepare(`UPDATE account_progression SET xp_total=xp_total+? WHERE user_id=? AND ${guard} AND ${requestGuard}`).bind(xp,user,user,p.revision,user,key),
  db.prepare(`UPDATE fr010_profiles SET balance=balance+?,revision=revision+1 WHERE user_id=? AND revision=? AND ${requestGuard}`).bind(earned.reward,user,p.revision,user,key),
 ]);
 const committed=await db.prepare('SELECT entry_id FROM fr010_ledger WHERE user_id=? AND entry_id=?').bind(user,key).first();
 if(!committed)fail('Profile changed. Refresh before trying again.',409);
 return result();
}
const progressSummary=g=>({kills:g.progress.kills,bossKills:g.progress.bossKills,bosses:[...g.progress.bosses],bossWaves:g.progress.bossWaves||{},campaignBossKills:g.progress.campaignBossKills,startedRound:g.round,progressionEpoch:g.progressionEpoch,highestWave:g.progress.highestWave,streak:g.progress.streak,streakBest:g.progress.streakBest,campaign:g.progress.campaign,champions:[...g.progress.champions]});

const acceptsCommands=outcome=>outcome==='playing'||outcome==='verifying';
const checkClosedRun=run=>{if(run.outcome==='closed')fail('This defense was closed without additional rewards.',410);};
async function verifyBatch(db,user,id,b,{checkpoint=false,offer=false}={}){
 const settleVerified=async row=>{
  const receipts=[];
  if(row.highest_wave>=50)receipts.push(await settleRunExperience(db,user,id,'campaign',row));
  if(['lost','won','abandoned'].includes(row.outcome))receipts.push(await settleRunExperience(db,user,id,'end',row));
  return receipts;
 };
 if(!validId(b.batchId)||!Number.isSafeInteger(b.sequence)||b.sequence<0)fail('Invalid batch identity.');
 const hash=await digest(JSON.stringify(checkpoint?{snapshot:b.snapshot,recover:b.recover===true}:b.commands));
 const getBatch=()=>db.prepare('SELECT sequence,digest FROM fr010_batches WHERE run_id = ? AND batch_id = ?').bind(id,b.batchId).first();
 let seen=await getBatch();
 const run=await ownRun(db,id,user);
 checkClosedRun(run);
 if(!seen&&run.last_batch===b.batchId)seen=await getBatch();
 if(!await currentRunEpoch(db,run))fail('Account progress reset. Start a new defense.',409);
 if(seen){if(seen.digest!==hash)fail('Batch identity cannot change.',409);if(run.sequence!==seen.sequence)fail('Run advanced on another device. Reload the cloud save.',409);const receipts=await settleVerified(run);return {sequence:seen.sequence,batchId:b.batchId,...(b.deferProfile===true&&acceptsCommands(run.outcome)&&!receipts.length?{}:{profile:await profile(db,user)}),outcome:run.outcome,receipts};}
 const prior=JSON.parse(run.progress_json||'{}');
 if(checkpoint&&prior.confirmationProtocol!==CHECKPOINT_PROTOCOL&&!(offer&&b.recover===true))fail('Checkpoint confirmation is unavailable for this run.',409);
 if(!checkpoint&&prior.confirmationProtocol===CHECKPOINT_PROTOCOL)fail('Reload to use the current game client.',409);
 if(!acceptsCommands(run.outcome)){
  if(checkpoint&&b.recover===true&&['lost','won'].includes(run.outcome)){
   const saved=readRunCheckpoint(run,b.snapshot,{recover:true});
   if(saved.outcome!==run.outcome||saved.waves!==run.highest_wave||saved.score!==run.score_text)
    fail('The finished local result differs from the cloud result.',409);
   const receipts=await settleVerified(run);
   return {sequence:run.sequence,batchId:b.batchId,profile:await profile(db,user),outcome:run.outcome,receipts};
  }
  fail('This run no longer accepts commands.',409);
 }
 if(run.sequence!==b.sequence)fail('Run changed on another device. Reload the cloud save.',409);
 if(run.ruleset!==FR010_RULESET)fail('Unsupported saved rules.');
 const verifiedSeason=currentSeason(),incremental=!checkpoint&&Number.isInteger(b.replayLimit)&&b.replayLimit>=1&&b.replayLimit<=72;
 let game,seasonProgress,artifactKills,snapshot,score,terminal,summary;
 if(checkpoint){
  const result=readRunCheckpoint(run,b.snapshot,{recover:b.recover===true});
  ({game,score}=result);terminal=result.terminal?result.outcome:null;
  const highestWave=result.waves;
  if(!await currentRunEpoch(db,run,result.summary.progressionEpoch))fail('Account progress reset. Start a new defense.',409);
  snapshot=JSON.stringify(result.snapshot);
  game.progress=result.progress;
  seasonProgress=seasonalRunTracker(game,run,verifiedSeason);
  if(seasonProgress!==game.progress){
   // A previous month's checkpoint cannot retroactively award old achievements
   // in the new season. Attribute only progress since the last accepted report.
   const priorChampions=new Set(prior.champions||[]),priorBosses=new Set(prior.bosses||[]);
   for(const id of game.progress.champions)if(!priorChampions.has(id))seasonProgress.champions.add(id);
   for(const id of game.progress.bosses)if(!priorBosses.has(id))seasonProgress.bosses.add(id);
   seasonProgress.kills+=(result.summary.kills-(prior.kills||0));
   if(highestWave>run.highest_wave){
    seasonProgress.highestWave=highestWave;seasonProgress.streakBest=Math.max(seasonProgress.streakBest,Math.min(game.progress.streak,highestWave-run.highest_wave));
    seasonProgress.campaign||=run.highest_wave<50&&highestWave>=50;
   }
  }
  const old=(await db.prepare('SELECT boss_spawn_id AS spawnId,boss_id AS bossId,wave FROM artifact_chests WHERE user_id=? AND run_id=?').bind(user,id).all()).results;
  const newSpawns=new Map(result.kills.map(k=>[k.spawnId,k]));
  for(const k of old){
   const next=newSpawns.get(k.spawnId);
   if(!next||next.wave!==k.wave||next.bossId!==k.bossId)fail('Checkpoint changes an already recorded boss.',409);
   newSpawns.delete(k.spawnId);
  }
  artifactKills=[...newSpawns.values()];
  summary=JSON.stringify({...result.summary,...(seasonProgress!==game.progress?{seasonActivity:seasonalRunSummary(seasonProgress,verifiedSeason)}:{})});
 }else{
 const work=incremental?await db.prepare('SELECT batch_id,digest,cursor,state_json FROM fr010_replay_work WHERE run_id=? AND sequence=?').bind(id,run.sequence).first():null;
 if(work&&(work.batch_id!==b.batchId||work.digest!==hash))fail('A different command batch is already being verified on this run.',409);
 const savedWork=work?JSON.parse(work.state_json):null;
 let cursor=work?.cursor??0,state=savedWork;
 if(state&&state.season!==verifiedSeason){
  // At rollover a replay starts again from the last committed checkpoint so
  // seasonal achievement accounting uses one season for the complete batch.
  cursor=0;state=null;
 }
 let slice;
 try{slice=incremental?replaySlice(b.commands,cursor,b.replayLimit):{slice:b.commands,done:true};}catch{fail('Invalid player command stream.');}
 if(state&&!sameBalanceVersion(state.snapshot,JSON.parse(run.snapshot_json)))fail('Replay balance version mismatch.');
 game=restoreVerifiedRun(currentFactionData(run.faction_id),state?{...run,snapshot_json:state.snapshot}:run);
 seasonProgress=seasonalRunTracker(game,state?{...run,progress_json:JSON.stringify({seasonActivity:state.activity})}:run,verifiedSeason);
 artifactKills=state?.bossKills||[];
 game.on((type,p)=>{if(type==='artifact-chest-earned')artifactKills.push({...p});});
 try{replayCommands(game,slice.slice);}catch{
  if(work)await db.prepare('DELETE FROM fr010_replay_work WHERE run_id=? AND sequence=? AND batch_id=? AND digest=? AND cursor=?').bind(id,run.sequence,b.batchId,hash,work.cursor).run();
  fail('Invalid player command stream.');
 }
 game.journal=[];
 if(!slice.done){
  const checkpoint=JSON.stringify({snapshot:serializeRun(game),bossKills:artifactKills,season:verifiedSeason,...(seasonProgress!==game.progress?{activity:seasonalRunSummary(seasonProgress,verifiedSeason)}:{})});
  await db.prepare(`INSERT INTO fr010_replay_work(run_id,sequence,batch_id,digest,cursor,state_json)
   SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM fr010_runs WHERE id=? AND user_id=? AND sequence=? AND outcome IN ('playing','verifying'))
   ON CONFLICT(run_id) DO UPDATE SET sequence=excluded.sequence,batch_id=excluded.batch_id,digest=excluded.digest,cursor=excluded.cursor,state_json=excluded.state_json
   WHERE fr010_replay_work.sequence<excluded.sequence OR (fr010_replay_work.sequence=excluded.sequence AND fr010_replay_work.batch_id=excluded.batch_id AND fr010_replay_work.digest=excluded.digest AND fr010_replay_work.cursor=?)`).bind(id,run.sequence,b.batchId,hash,slice.cursor,checkpoint,id,user,run.sequence,work?.cursor??-1).run();
  return {batchId:b.batchId,pending:true};
 }
 if(Number.isFinite(b.elapsedSeconds)&&b.elapsedSeconds>=0)game.elapsedSeconds=Math.max(game.elapsedSeconds,Math.min(b.elapsedSeconds,(Date.now()-run.started_at)/1000+60));
 snapshot=JSON.stringify(serializeRun(game));score=game.scoreExact;
  terminal=['lost','won'].includes(game.phase)?game.phase:null;
  summary=JSON.stringify({...progressSummary(game),...(seasonProgress!==game.progress?{seasonActivity:seasonalRunSummary(seasonProgress,verifiedSeason)}:{})});
 }
 const next=run.sequence+1,now=Date.now();
 for(let attempt=0;attempt<5;attempt++){
  if(currentSeason()!==verifiedSeason)fail('Season changed. Retry the command batch.',409);
  await advanceAchievementSeason(db,user);
  const p=await db.prepare(`SELECT revision, (SELECT json_group_array(id) FROM (
   SELECT achievement_id AS id FROM fr010_grants WHERE user_id=?
   UNION SELECT achievement_id FROM fr010_eligible WHERE user_id=?
  )) AS achievement_ids FROM fr010_profiles WHERE user_id=?`).bind(user,user,user).first();
  const grants=earnedGrants(game,JSON.parse(p.achievement_ids).map(id=>({id})),seasonProgress),guard='EXISTS (SELECT 1 FROM fr010_runs WHERE id = ? AND sequence = ? AND last_batch = ?)';
  const statements=[db.prepare(`UPDATE fr010_runs SET sequence = ?, last_batch = ?, snapshot_json = ?, score_text = ?, score_digits = ?, highest_wave = ?, progress_json = ?, outcome = COALESCE(?, outcome), updated_at = ?, finished_at = CASE WHEN ? IS NOT NULL THEN CAST(strftime('%s','now') AS INTEGER)*1000+CAST(substr(strftime('%f','now'),4) AS INTEGER) END WHERE id = ? AND user_id = ? AND sequence = ? AND outcome IN ('playing','verifying') AND strftime('%Y-%m','now')=? AND EXISTS (SELECT 1 FROM fr010_profiles WHERE user_id = ? AND revision = ?)`).bind(next,b.batchId,snapshot,score,score.length,game.progress.highestWave,summary,terminal,now,terminal,id,user,b.sequence,verifiedSeason,user,p.revision)];
  statements.push(db.prepare(`INSERT OR IGNORE INTO fr010_batches (run_id,sequence,batch_id,digest,commands_json,created_at) SELECT ?,?,?,?,?,? WHERE ${guard}`).bind(id,next,b.batchId,hash,checkpoint?'[]':JSON.stringify(b.commands),now,id,next,b.batchId));
  if(incremental||checkpoint)statements.push(db.prepare(`DELETE FROM fr010_replay_work WHERE run_id=? AND sequence<=? AND ${guard}`).bind(id,b.sequence,id,next,b.batchId));
  for(const grant of grants)statements.push(db.prepare(`INSERT OR IGNORE INTO fr010_eligible (user_id,achievement_id,faction_id,reward,verified_at,run_id) SELECT ?,?,?,?,?,? WHERE ${guard}`).bind(user,grant.id,grant.factionId,grant.reward,now,id,id,next,b.batchId));
  statements.push(...artifactRewardStatements(db,user,id,game,artifactKills,guard,[id,next,b.batchId]));
  statements.push(db.prepare(`UPDATE fr010_profiles SET revision = revision + 1 WHERE user_id = ? AND revision = ? AND ${guard}`).bind(user,p.revision,id,next,b.batchId));
  const [updatedRun]=await db.batch(statements);
  const committed=(updatedRun.meta?.changes??updatedRun.changes)>0;
  const saved=committed?null:await db.prepare('SELECT sequence,last_batch,outcome FROM fr010_runs WHERE id=? AND user_id=?').bind(id,user).first();
  if(committed||saved.sequence===next&&saved.last_batch===b.batchId){
   const outcome=terminal??saved?.outcome??run.outcome;
   const receipts=await settleVerified({...run,outcome,highest_wave:game.progress.highestWave,progress_json:summary,snapshot_json:snapshot});
   const includeProfile=b.deferProfile!==true||!acceptsCommands(outcome)||receipts.length||grants.length||artifactKills.length;
   return {sequence:next,batchId:b.batchId,...(includeProfile?{profile:await profile(db,user)}:{}),outcome,score,highestWave:game.progress.highestWave,receipts};
  }
  checkClosedRun(saved);if(saved.outcome==='reset')fail('Account progress reset. Start a new defense.',409);if(saved.sequence!==b.sequence)fail('Run changed on another device. Reload the cloud save.',409);
 }
 fail('Profile is busy. Please retry.',409);
}

export async function handlePlayer(request,env){
 const url=new URL(request.url),path=url.pathname,db=env.DB;
 if(path.startsWith('/api/auth/'))return playerAuth(env).handler(request);
 if(!path.startsWith('/api/player/'))return null;
 const reset=await ensureProgressionReset(db);
 if(path==='/api/player/session'&&request.method==='GET'){
  const achievementSeason=currentSeason();
  if(!env.AUTH_SECRET)return json({achievementSeason,progressionEpoch:reset.epoch,user:null,configured:false,auth:{providers:[],emailPassword:false}});
  const user=await authenticatedPlayer(request,env),auth=authCapabilities(env);
  return json({achievementSeason,checkpointProtocol:env.PLAYER_CHECKPOINTS==='true'?CHECKPOINT_PROTOCOL:null,progressionEpoch:reset.epoch,user:user?{id:user.id,name:user.name,email:user.email}:null,configured:true,auth,mailMode:env.AUTH_MAIL_MODE==='local'?'local':'email',profile:user?await profile(db,user.id,0,{reconcile:true}):null});
 }
 if(path==='/api/player/hall'&&request.method==='GET'){
  const faction=url.searchParams.get('faction')||'all',offset=Number(url.searchParams.get('offset')||0),view=url.searchParams.get('view')||'top';
  if(!['all','crown','forge','grove'].includes(faction)||!Number.isSafeInteger(offset)||offset<0||!['top','own'].includes(view))fail('Invalid standings page.');
  const user=env.AUTH_SECRET?await authenticatedPlayer(request,env):null;
  if(url.searchParams.has('season'))return json(await seasonalHall(db,{season:url.searchParams.get('season'),offset,view,user:user?.id}));
  return json(await hallRecords(db,{faction,offset,view,user:user?.id}));
 }
 const user=await authenticatedPlayer(request,env);if(!user)fail('Sign in to your verified account.',401);
 if(currentSeason()>FIRST_SEASON){
  await ensureProfile(db,user.id);
  await accountProgression(db,user.id);
  await advanceAchievementSeason(db,user.id);
 }
 if(path==='/api/player/artifacts'&&request.method==='GET')return json({artifacts:await artifactProfile(db,user.id)});
 if(path==='/api/player/profile'&&request.method==='GET')return json(await profile(db,user.id,0,{reconcile:true}));
 if(path==='/api/player/statistics'&&request.method==='GET'){
  const rows=(await db.prepare("SELECT faction_id AS factionId,outcome,score_text AS score,highest_wave AS highestWave,progress_json FROM fr010_runs WHERE user_id = ? AND outcome != 'developer' ORDER BY score_digits DESC,score_text DESC,highest_wave DESC LIMIT 1000").bind(user.id).all()).results;
  const totals=await db.prepare("SELECT COUNT(*) AS played,SUM(CASE WHEN outcome='lost' THEN 1 ELSE 0 END) AS finished,MAX(highest_wave) AS highestWave,SUM(COALESCE(json_extract(progress_json,'$.kills'),0)) AS kills,SUM(COALESCE(json_extract(progress_json,'$.bossKills'),0)) AS bossKills,SUM(COALESCE(json_extract(progress_json,'$.campaign'),0)) AS campaignClears FROM fr010_runs WHERE user_id=? AND outcome!='developer'").bind(user.id).first();return json({...totals,bestScore:rows[0]?.score||'0',records:rows.slice(0,25).map(({progress_json,...r})=>r)});
 }
 if(path==='/api/player/active'&&request.method==='GET'){const row=await db.prepare('SELECT r.* FROM fr010_active a JOIN fr010_runs r ON r.id=a.run_id WHERE a.user_id=? AND r.outcome=?').bind(user.id,'playing').first();return json({run:row&&await currentRunEpoch(db,row)?publicRun(row):null});}
 const resultMatch=path.match(/^\/api\/player\/runs\/([a-f\d-]{36})\/results$/i);
 if(resultMatch&&request.method==='GET'){checkClosedRun(await ownRun(db,resultMatch[1],user.id));const rows=(await db.prepare('SELECT receipt_json,acknowledged FROM account_xp_receipts WHERE user_id=? AND run_id=?').bind(user.id,resultMatch[1]).all()).results;return json({receipts:rows.map(r=>({...JSON.parse(r.receipt_json),acknowledged:!!r.acknowledged}))});}
 if(request.method!=='POST')return json({error:'Not found.'},404);
 const b=await readBody(request);
 if(path.startsWith('/api/player/artifacts/')){
  const result=await artifactMutation(db,user.id,path.split('/').at(-1),b);
  if(result.receipt.newSets?.some(id=>setAchievementById.has('set:global:'+id)))result.profile=await profile(db,user.id);
  return json(result);
 }
 if(resultMatch){const run=await ownRun(db,resultMatch[1],user.id);checkClosedRun(run);const kind=b.kind==='campaign'?'campaign':'end',receipt=await settleRunExperience(db,user.id,run.id,kind,run);if(b.acknowledge)await db.prepare('UPDATE account_xp_receipts SET acknowledged=1 WHERE user_id=? AND receipt_id=?').bind(user.id,receipt.receiptId).run();return json({receipt:{...receipt,acknowledged:!!b.acknowledge||receipt.acknowledged},profile:await profile(db,user.id)});}
 if(path==='/api/player/nickname'){
  let name;try{name=playerName(b.name);}catch(error){fail(error.message);}await db.prepare('UPDATE user SET name=?,updatedAt=? WHERE id=?').bind(name,new Date().toISOString(),user.id).run();return json({name});
 }
 if(path==='/api/player/delete-account'){
  if(b.confirmation!=='DELETE')fail('Type DELETE to confirm account removal.');
  const session=await playerAuth(env).api.getSession({headers:request.headers});if(!session||Date.now()-new Date(session.session.createdAt).getTime()>30*60*1000)fail('Sign in again before deleting your account.',401);
  await db.batch([
   db.prepare('DELETE FROM fr010_active WHERE user_id=?').bind(user.id),
   db.prepare('DELETE FROM fr010_batches WHERE run_id IN (SELECT id FROM fr010_runs WHERE user_id=?)').bind(user.id),
   ...['artifact_receipts','artifact_chests','rank_chests','artifact_accounts','account_xp_receipts','account_xp_ledger','account_run_progression','account_progression','fr010_runs','fr010_eligible','fr010_grants','fr010_ledger','fr010_profiles'].map(table=>db.prepare(`DELETE FROM ${table} WHERE user_id=?`).bind(user.id)),
   db.prepare('DELETE FROM account WHERE userId=?').bind(user.id),db.prepare('DELETE FROM session WHERE userId=?').bind(user.id),db.prepare('DELETE FROM user WHERE id=?').bind(user.id),
  ]);return json({deleted:true});
 }
 if(['/api/player/purchase','/api/player/reset','/api/player/equip'].includes(path))return json(await walletMutation(db,user.id,b,path.split('/').at(-1)));
 if(path==='/api/player/achievements/claim')return json(await claimAchievement(db,user.id,b));
 if(path==='/api/player/runs'){
  if(b.balanceVersion!==undefined&&b.balanceVersion!==2)fail('Unsupported balance version.');
  if(b.endlessRulesVersion!==undefined&&![2,3].includes(b.endlessRulesVersion))fail('Unsupported Endless rules.');
  if(Object.hasOwn(b,'elfAirTargeting')&&b.elfAirTargeting!==true)fail('Unsupported Elf targeting capability.');
  if(Object.hasOwn(b,'artifactVersion')&&![1,2,3,4].includes(b.artifactVersion))fail('Unsupported artifact capability.');
  if(Object.hasOwn(b,'commanderRulesVersion')&&![2,COMMANDER_RULES_VERSION].includes(b.commanderRulesVersion))fail('Invalid Commander rules version.');
  if(!['crown','forge','grove'].includes(b.factionId))fail('Choose a faction.');
  if(b.pendingResults!==undefined&&(!Array.isArray(b.pendingResults)||!b.pendingResults.every(validId)))fail('Invalid pending results.');
  const p=await profile(db,user.id),prior=await db.prepare('SELECT r.* FROM fr010_active a JOIN fr010_runs r ON r.id=a.run_id WHERE a.user_id=?').bind(user.id).first();
  const priorCurrent=prior?await currentRunEpoch(db,prior):false;
  // Only the current user's active run may be detached. The commands endpoint
  // continues to verify its complete journal before any end rewards are paid.
  const preservePrior=prior?.outcome==='playing'&&priorCurrent&&b.pendingResults?.includes(prior.id),closePrior=prior?.outcome==='playing'&&!preservePrior;
  if(closePrior&&priorCurrent&&!b.replace)fail('Confirm replacing your active run.',409);
  if(b.artifactVersion===1&&Object.values(p.artifacts.equipment).some(id=>!Object.hasOwn(ARTIFACT_CATALOG.legacyEffects.itemModifiers,id)))fail('Reload the game to use your new Commander equipment.');
  if(b.artifactVersion===2&&Object.values(p.artifacts.equipment).some(id=>!Object.hasOwn(ARTIFACT_CATALOG.compatibilityEffects['fr011-v2'].itemModifiers,id)))fail('Reload the game to use your new Commander equipment.');
  if(b.artifactVersion===3&&Object.values(p.artifacts.equipment).some(id=>!Object.hasOwn(ARTIFACT_CATALOG.compatibilityEffects['fr011-v3'].itemModifiers,id)))fail('Reload the game to use your new Commander equipment.');
  const id=crypto.randomUUID(),seed=crypto.getRandomValues(new Uint32Array(1))[0],loadout=generalLoadout(p.skills,p.equipped),discoveries=[...p.grants,...p.eligible].filter(g=>g.id.startsWith(`champion:${b.factionId}:`)).map(g=>g.id.split(':').at(-1)),game=new Game(currentFactionData(b.factionId,{balanceVersion:b.balanceVersion??1,elfAirTargeting:b.elfAirTargeting===true}),{seed,mode:'endless',endlessRulesVersion:b.endlessRulesVersion??1,loadout,artifactEquipment:b.artifactVersion?p.artifacts.equipment:{},artifactVersion:b.artifactVersion===4?ARTIFACT_VERSION:b.artifactVersion===3?'fr011-v3':b.artifactVersion===2?'fr011-v2':'fr011-v1',discoveries:[...new Set([...discoveries,...(p.discoveries?.[b.factionId]||[])])],runId:id,accountId:user.id}),now=Date.now();
  for(const skill of p.equipped)if(!skillGate(skill,p.skills[skill],p).allowed)fail('Your selected loadout requires a higher account level.');
  // A cached pre-cutover client does not send this capability. Freeze its
  // newly created run to legacy replay until the recorded adoption boundary.
  const useCheckpoint=env.PLAYER_CHECKPOINTS==='true'&&b.checkpointProtocol===CHECKPOINT_PROTOCOL;
  if(useCheckpoint)game.confirmationProtocol=CHECKPOINT_PROTOCOL;
  game.general.commanderRulesVersion=b.commanderRulesVersion??1;game.progressionEpoch=reset.epoch;
  const statements=[];
  if(preservePrior)statements.push(db.prepare("UPDATE fr010_runs SET outcome='verifying' WHERE id=? AND user_id=? AND outcome='playing'").bind(prior.id,user.id));
  if(closePrior)statements.push(db.prepare("UPDATE fr010_runs SET outcome=?,finished_at=?,updated_at=? WHERE id=? AND user_id=? AND outcome='playing'").bind(priorCurrent?'abandoned':'reset',now,now,prior.id,user.id));
  statements.push(db.prepare('INSERT INTO fr010_runs (id,user_id,faction_id,ruleset,seed,snapshot_json,loadout_json,artifact_loadout_json,started_at,updated_at,progress_json) VALUES (?,?,?,?,?,?,?,?,?,?,?)').bind(id,user.id,b.factionId,FR010_RULESET,seed,JSON.stringify(serializeRun(game)),JSON.stringify(loadout),JSON.stringify(game.artifactEquipment),now,now,useCheckpoint?JSON.stringify({confirmationProtocol:CHECKPOINT_PROTOCOL,progressionEpoch:reset.epoch,startedRound:1}):'{}'));
  statements.push(db.prepare('INSERT INTO fr010_active (user_id,run_id) VALUES (?,?) ON CONFLICT(user_id) DO UPDATE SET run_id=excluded.run_id').bind(user.id,id));
  await db.batch(statements);
  if(closePrior&&priorCurrent){await settleRunExperience(db,user.id,prior.id,'end');await unlockArtifactChests(db,user.id,prior.id);}
  return json({run:publicRun(await ownRun(db,id,user.id)),profile:closePrior&&priorCurrent?await profile(db,user.id):p},201);
 }
 const match=path.match(/^\/api\/player\/runs\/([a-f\d-]{36})\/(commands|checkpoint|developer)$/i);
 if(match){if(match[2]==='developer'){await ownRun(db,match[1],user.id);fail('Developer tools require a separate Guest test run.',409);}return json(await verifyBatch(db,user.id,match[1],b,{checkpoint:match[2]==='checkpoint',offer:env.PLAYER_CHECKPOINTS==='true'}));}
 return json({error:'Not found.'},404);
}
export async function playerResponse(request,env){try{return await handlePlayer(request,env);}catch(error){return json({error:error.status?error.message:'Account service unavailable. Please try again.'},error.status||503);}}
